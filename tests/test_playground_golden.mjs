#!/usr/bin/env node
/**
 * CodeModels v3 — Slice S4 Zero-Token Playground Golden Vector & Hygiene QA Suite
 * Standalone Node 24 ESM script (zero external npm dependencies).
 *
 * Usage:
 *   node tests/test_playground_golden.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

import * as binPacking from '../docs/js/playground/bin-packing.js';
import * as cartpole from '../docs/js/playground/cartpole.js';
import * as feynman from '../docs/js/playground/feynman.js';
import * as alphadevSort from '../docs/js/playground/alphadev-sort.js';
import * as explicitRules from '../docs/js/playground/explicit-rules.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const GOLDEN_PATH = path.join(REPO_ROOT, 'contracts', 'golden_vectors.json');
const PG_JS_DIR = path.join(REPO_ROOT, 'docs', 'js', 'playground');
const PG_CSS_PATH = path.join(REPO_ROOT, 'docs', 'css', 'playground.css');

const EXPECTED_JS_FILES = [
  'registry.js',
  'bin-packing.js',
  'cartpole.js',
  'feynman.js',
  'alphadev-sort.js',
  'explicit-rules.js',
  'parametric-asset.js',
  'memory-reflex.js',
];
const CORE_NO_BLOB_JS_FILES = [
  'registry.js',
  'bin-packing.js',
  'cartpole.js',
  'feynman.js',
  'alphadev-sort.js',
  'explicit-rules.js',
];
const EXPECTED_MODEL_IDS = [
  'funsearch',
  'pi-prl',
  'pysr',
  'alphadev',
  'dlib-face-trees',
  'nobody-webgpu',
  'worldcoder',
];
const FORBIDDEN_HEX = ['#2d6b50', '#090d16', '#0d1117', '#0f172a'];
const EXTREME_VALUES = [
  NaN,
  Infinity,
  -Infinity,
  -1e9,
  1e9,
  null,
  undefined,
  'abc',
  -0,
  0,
];
const TOL_1E9 = 1e-9;
const MAX_STRESS_MS = 16.0;

const results = [];

function runTest(section, name, fn) {
  const t0 = performance.now();
  try {
    const detail = fn();
    const ms = performance.now() - t0;
    results.push({ section, name, status: 'PASS', ms, detail: detail || '' });
  } catch (err) {
    const ms = performance.now() - t0;
    const message = err && err.message ? err.message : String(err);
    results.push({ section, name, status: 'FAIL', ms, detail: message });
  }
}

function assertClose(actual, expected, tol, label) {
  assert.equal(typeof actual, 'number', `${label}: expected number, got ${typeof actual}`);
  assert.ok(Number.isFinite(actual), `${label}: expected finite number, got ${actual}`);
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tol,
    `${label}: actual=${actual}, expected=${expected}, |diff|=${diff} > tol=${tol}`
  );
}

function assertAllFiniteNumbers(value, label, seen = new WeakSet()) {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `${label}: non-finite number ${value}`);
    return;
  }
  if (value === null || value === undefined || typeof value === 'string' || typeof value === 'boolean') {
    return;
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i += 1) {
        assertAllFiniteNumbers(value[i], `${label}[${i}]`, seen);
      }
      return;
    }
    for (const [k, v] of Object.entries(value)) {
      assertAllFiniteNumbers(v, `${label}.${k}`, seen);
    }
  }
}

function permutations(arr) {
  if (arr.length <= 1) return [arr.slice()];
  const out = [];
  for (let i = 0; i < arr.length; i += 1) {
    const rest = arr.slice(0, i).concat(arr.slice(i + 1));
    for (const p of permutations(rest)) {
      out.push([arr[i], ...p]);
    }
  }
  return out;
}

/**
 * Strip JS comments while preserving string/template literals and newlines
 * so reported line numbers match the original file.
 */
function stripJsComments(source) {
  let out = '';
  let i = 0;
  const n = source.length;
  while (i < n) {
    const ch = source[i];
    const next = source[i + 1];
    // Single-line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < n && source[i] !== '\n') i += 1;
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n';
        i += 1;
      }
      i += 2;
      continue;
    }
    // Single or double quoted string
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      out += ch;
      i += 1;
      while (i < n) {
        const c = source[i];
        out += c;
        if (c === '\\' && i + 1 < n) {
          out += source[i + 1];
          i += 2;
          continue;
        }
        i += 1;
        if (c === quote) break;
      }
      continue;
    }
    // Template literal
    if (ch === '`') {
      out += ch;
      i += 1;
      while (i < n) {
        const c = source[i];
        out += c;
        if (c === '\\' && i + 1 < n) {
          out += source[i + 1];
          i += 2;
          continue;
        }
        i += 1;
        if (c === '`') break;
      }
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function stripCssComments(source) {
  let out = '';
  let i = 0;
  const n = source.length;
  while (i < n) {
    if (source[i] === '/' && source[i + 1] === '*') {
      i += 2;
      while (i < n && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n';
        i += 1;
      }
      i += 2;
      continue;
    }
    out += source[i];
    i += 1;
  }
  return out;
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i += 1) {
    if (text[i] === '\n') line += 1;
  }
  return line;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '').toLowerCase();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6 || clean.length === 8) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h *= 60;
  return { h, s, l };
}

function splitTopLevelSelectors(selectorText) {
  const parts = [];
  let buf = '';
  let paren = 0;
  let bracket = 0;
  let quote = null;
  for (let i = 0; i < selectorText.length; i += 1) {
    const ch = selectorText[i];
    if (quote) {
      buf += ch;
      if (ch === '\\' && i + 1 < selectorText.length) {
        buf += selectorText[i + 1];
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '\'' || ch === '"') {
      quote = ch;
      buf += ch;
    } else if (ch === '(') {
      paren += 1;
      buf += ch;
    } else if (ch === ')') {
      paren = Math.max(0, paren - 1);
      buf += ch;
    } else if (ch === '[') {
      bracket += 1;
      buf += ch;
    } else if (ch === ']') {
      bracket = Math.max(0, bracket - 1);
      buf += ch;
    } else if (ch === ',' && paren === 0 && bracket === 0) {
      const trimmed = buf.trim();
      if (trimmed) parts.push(trimmed);
      buf = '';
    } else {
      buf += ch;
    }
  }
  const trimmed = buf.trim();
  if (trimmed) parts.push(trimmed);
  return parts;
}

function extractCssSelectors(cssNoComments) {
  const selectors = [];
  const keyframes = [];

  function walk(block, offset) {
    let i = 0;
    const len = block.length;
    while (i < len) {
      while (i < len && /\s/.test(block[i])) i += 1;
      if (i >= len) break;

      let headerStart = i;
      let paren = 0;
      let bracket = 0;
      let quote = null;
      while (i < len) {
        const ch = block[i];
        if (quote) {
          if (ch === '\\') i += 1;
          else if (ch === quote) quote = null;
        } else if (ch === '\'' || ch === '"') {
          quote = ch;
        } else if (ch === '(') {
          paren += 1;
        } else if (ch === ')') {
          paren = Math.max(0, paren - 1);
        } else if (ch === '[') {
          bracket += 1;
        } else if (ch === ']') {
          bracket = Math.max(0, bracket - 1);
        } else if ((ch === '{' || ch === ';') && paren === 0 && bracket === 0) {
          break;
        }
        i += 1;
      }
      if (i >= len) break;
      const delim = block[i];
      const header = block.slice(headerStart, i).trim();
      if (delim === ';') {
        i += 1;
        continue;
      }
      // Find matching '}'
      const bodyStart = i + 1;
      let depth = 1;
      i += 1;
      quote = null;
      while (i < len && depth > 0) {
        const ch = block[i];
        if (quote) {
          if (ch === '\\') i += 1;
          else if (ch === quote) quote = null;
        } else if (ch === '\'' || ch === '"') {
          quote = ch;
        } else if (ch === '{') {
          depth += 1;
        } else if (ch === '}') {
          depth -= 1;
        }
        i += 1;
      }
      const bodyEnd = i - 1;
      const body = block.slice(bodyStart, bodyEnd);

      if (header.startsWith('@')) {
        if (/^@(?:media|supports|container|layer|scope|starting-style)\b/i.test(header)) {
          walk(body, offset + bodyStart);
        } else if (/^@(?:-webkit-)?keyframes\b/i.test(header)) {
          const name = header.replace(/^@(?:-webkit-)?keyframes\s+/i, '').trim();
          keyframes.push({ name, line: lineNumberAt(cssNoComments, offset + headerStart) });
        }
        // @font-face / @property etc. are ignored for selector prefixing
      } else if (header) {
        const line = lineNumberAt(cssNoComments, offset + headerStart);
        for (const sel of splitTopLevelSelectors(header)) {
          selectors.push({ selector: sel, line });
        }
      }
    }
  }

  walk(cssNoComments, 0);
  return { selectors, keyframes };
}

function isPgScopedSelector(selector) {
  // Strip optional leading theme qualifier from tokens.css pattern
  const withoutTheme = selector
    .replace(
      /^(?:(?:html|:root)(?:\[data-theme=["'](?:light|dark)["']\]|:not\(\[data-theme=["'](?:light|dark)["']\]\))+|\[data-theme=["'](?:light|dark)["']\])\s+/,
      ''
    )
    .trim();
  return /^\.pg-[a-zA-Z0-9_-]+/.test(withoutTheme);
}

// =========================================================================
// Load golden vectors
// =========================================================================
const golden = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8'));

// =========================================================================
// 1. Metadata Contracts
// =========================================================================
const kernelModules = [
  ['bin-packing', binPacking, 'funsearch', true, 15],
  ['cartpole', cartpole, 'pi-prl', true, 11],
  ['feynman', feynman, 'pysr', true, 11],
  ['alphadev-sort', alphadevSort, 'alphadev', false, 34],
  ['explicit-rules', explicitRules, 'dlib-face-trees', false, 4],
];

for (const [fileKey, mod, modelId, expectVerbatim, minGolden] of kernelModules) {
  runTest('meta', `${fileKey}: RUNNER_META & mount export`, () => {
    assert.equal(typeof mod.mount, 'function', 'mount must be exported function');
    assert.ok(mod.RUNNER_META && typeof mod.RUNNER_META === 'object', 'RUNNER_META missing');
    assert.equal(mod.RUNNER_META.modelId, modelId);
    assert.equal(mod.RUNNER_META.runnerId, modelId);
    assert.equal(mod.RUNNER_META.isVerbatimPort, expectVerbatim);
    assert.ok(
      typeof mod.RUNNER_META.goldenCount === 'number' && mod.RUNNER_META.goldenCount >= minGolden,
      `goldenCount=${mod.RUNNER_META.goldenCount} < expected ${minGolden}`
    );
    for (const field of ['originLang', 'titleZh', 'titleEn', 'portStatementZh', 'portStatementEn']) {
      assert.ok(
        typeof mod.RUNNER_META[field] === 'string' && mod.RUNNER_META[field].trim().length > 0,
        `RUNNER_META.${field} must be non-empty string`
      );
    }
    return `id=${modelId}, golden=${mod.RUNNER_META.goldenCount}, verbatim=${expectVerbatim}`;
  });
}

// =========================================================================
// 2. Golden Vectors — Bin Packing (FunSearch)
// =========================================================================
runTest('bin-packing', 'constants parity', () => {
  assert.equal(binPacking.CAPACITY, 100.0);
  assert.equal(binPacking.TIGHT_GAP, 1.0);
  assert.equal(binPacking.DEAD_GAP_MAX, 18.0);
  assert.equal(binPacking.TARGET_GAP, 45.0);
  return '4/4 constants exact';
});

runTest('bin-packing', `score_bin_cases (${golden.bin_packing.score_bin_cases.length})`, () => {
  golden.bin_packing.score_bin_cases.forEach((c, idx) => {
    const actual = binPacking.scoreBin(c.item, c.rem);
    assertClose(actual, c.expected, TOL_1E9, `score_bin_cases[${idx}]`);
  });
  return `${golden.bin_packing.score_bin_cases.length}/${golden.bin_packing.score_bin_cases.length} within 1e-9`;
});

runTest('bin-packing', `select_bin_cases (${golden.bin_packing.select_bin_cases.length})`, () => {
  golden.bin_packing.select_bin_cases.forEach((c, idx) => {
    const actual = binPacking.selectBin(c.item, c.bins);
    assert.strictEqual(actual, c.expected, `select_bin_cases[${idx}]`);
  });
  return `${golden.bin_packing.select_bin_cases.length}/${golden.bin_packing.select_bin_cases.length} exact`;
});

runTest('bin-packing', `evaluate_smoke_seeds (${golden.bin_packing.evaluate_smoke_seeds.length})`, () => {
  let maxErr = 0;
  golden.bin_packing.evaluate_smoke_seeds.forEach(({ seed, expected }) => {
    const actual = binPacking.evaluateSmoke(seed);
    assert.strictEqual(actual.bins_used, expected.bins_used, `seed=${seed} bins_used`);
    assert.strictEqual(actual.valid, 1.0, `seed=${seed} valid`);
    assertClose(actual.lower_bound, expected.lower_bound, TOL_1E9, `seed=${seed} lower_bound`);
    assertClose(actual.excess_bins_pct, expected.excess_bins_pct, TOL_1E9, `seed=${seed} excess_bins_pct`);
    maxErr = Math.max(
      maxErr,
      Math.abs(actual.lower_bound - expected.lower_bound),
      Math.abs(actual.excess_bins_pct - expected.excess_bins_pct)
    );
  });
  return `seeds=0,1,2,7,42,99 max|err|=${maxErr.toExponential(2)}`;
});

runTest('bin-packing', 'runComparison & generateItems sanity', () => {
  assert.equal(typeof binPacking.generateItems, 'function', 'generateItems missing');
  assert.equal(typeof binPacking.runComparison, 'function', 'runComparison missing');
  const items = binPacking.generateItems(0, 100);
  assert.equal(items.length, 100);
  for (let i = 0; i < items.length; i += 1) {
    assert.ok(Number.isFinite(items[i]) && items[i] >= 1 && items[i] <= 100, `item[${i}]=${items[i]}`);
  }
  const cmp = binPacking.runComparison(items);
  assertAllFiniteNumbers(cmp, 'runComparison(seed=0)');
  const smoke0 = binPacking.evaluateSmoke(0);
  assertClose(cmp.lowerBound, smoke0.lower_bound, TOL_1E9, 'cmp.lowerBound vs smoke0');
  for (const key of ['pure', 'firstFit', 'bestFit']) {
    const policy = cmp[key];
    assert.ok(policy && typeof policy === 'object', `cmp.${key} missing`);
    assert.ok(Array.isArray(policy.bins), `cmp.${key}.bins must be array`);
    assert.strictEqual(policy.binsUsed, policy.bins.length, `cmp.${key}.binsUsed === bins.length`);
    assert.ok(policy.valid === true || policy.valid === 1, `cmp.${key}.valid expected true/1, got ${policy.valid}`);
    for (let i = 0; i < policy.bins.length; i += 1) {
      assert.ok(policy.bins[i] >= -1e-9 && policy.bins[i] <= 100 + 1e-9, `cmp.${key}.bins[${i}]=${policy.bins[i]}`);
    }
  }
  assert.strictEqual(cmp.pure.binsUsed, smoke0.bins_used, 'cmp.pure.binsUsed === evaluateSmoke(0).bins_used');
  return `pure=${cmp.pure.binsUsed}, ff=${cmp.firstFit.binsUsed}, bf=${cmp.bestFit.binsUsed}, lb=${cmp.lowerBound.toFixed(2)}`;
});

// =========================================================================
// 3. Golden Vectors — CartPole DARE-LQR (pi-PRL)
// =========================================================================
runTest('cartpole', 'constants & controlU parity', () => {
  assert.equal(cartpole.W_X, 0.0391);
  assert.equal(cartpole.W_X_DOT, 0.0851);
  assert.equal(cartpole.W_THETA, 1.0);
  assert.equal(cartpole.W_THETA_DOT, 0.2565);
  assert.equal(typeof cartpole.controlU, 'function');
  const u = cartpole.controlU(1.2, 0.5, -0.04, 0.1);
  assertClose(u, 0.0391 * 1.2 + 0.0851 * 0.5 - 0.04 + 0.2565 * 0.1, 1e-12, 'controlU');
  return '4/4 weights exact';
});

runTest('cartpole', `act_cases (${golden.cartpole.act_cases.length})`, () => {
  golden.cartpole.act_cases.forEach((c, idx) => {
    const actual = cartpole.act(c.x, c.x_dot, c.theta, c.theta_dot);
    assert.strictEqual(actual, c.expected, `act_cases[${idx}]`);
  });
  return `${golden.cartpole.act_cases.length}/${golden.cartpole.act_cases.length} exact`;
});

runTest('cartpole', `evaluate_smoke_seeds (${golden.cartpole.evaluate_smoke_seeds.length})`, () => {
  let maxErr = 0;
  golden.cartpole.evaluate_smoke_seeds.forEach(({ seed, expected }) => {
    const actual = cartpole.evaluateSmoke(seed);
    assert.strictEqual(actual.steps, 500, `seed=${seed} steps`);
    assert.strictEqual(actual.solved, 1, `seed=${seed} solved`);
    assertClose(actual.final_abs_theta, expected.final_abs_theta, TOL_1E9, `seed=${seed} final_abs_theta`);
    maxErr = Math.max(maxErr, Math.abs(actual.final_abs_theta - expected.final_abs_theta));
  });
  return `seeds=0,1,2,7,42,99 max|err|=${maxErr.toExponential(2)}`;
});

runTest('cartpole', 'stepDynamics & simulateTrajectory sanity', () => {
  assert.equal(typeof cartpole.stepDynamics, 'function', 'stepDynamics missing');
  const s0 = { x: 0.0, x_dot: 0.0, theta: 0.05, theta_dot: 0.01 };
  const s1 = cartpole.stepDynamics(s0);
  assertAllFiniteNumbers(s1, 'stepDynamics(s0)');
  assert.strictEqual(s1.action, 1, 'action for positive theta should be 1');
  assert.strictEqual(s1.force, 10.0, 'force for action=1 should be 10.0');
  assert.strictEqual(s1.done, false, 'small initial angle should not be done');
  assertClose(s1.x, 0.0, 1e-12, 's1.x');
  assertClose(s1.theta, 0.05 + 0.02 * 0.01, 1e-12, 's1.theta');

  // Force override check
  const sNeg = cartpole.stepDynamics(s0, -10.0);
  assert.strictEqual(sNeg.force, -10.0, 'forceOverride should set force');
  assert.ok(sNeg.x_dot < s1.x_dot, 'negative force should yield lower x_dot than positive force');

  // Termination boundary check
  const sDone = cartpole.stepDynamics({ x: 3.0, x_dot: 0.0, theta: 0.0, theta_dot: 0.0 });
  assert.strictEqual(sDone.done, true, '|x| > 2.4 should set done=true');
  const sDoneTheta = cartpole.stepDynamics({ x: 0.0, x_dot: 0.0, theta: 0.5, theta_dot: 0.0 });
  assert.strictEqual(sDoneTheta.done, true, '|theta| > 12 deg should set done=true');

  if (typeof cartpole.simulateTrajectory === 'function') {
    const traj = cartpole.simulateTrajectory(0, 500);
    assert.ok(Array.isArray(traj) && traj.length >= 500, `traj.length=${traj.length}`);
    assertAllFiniteNumbers(traj[traj.length - 1], 'simulateTrajectory(0).last');
  }
  return 'Euler step + override + done bounds ok';
});

// =========================================================================
// 4. Golden Vectors — Feynman Eq. I.29.16 (PySR)
// =========================================================================
runTest('feynman', `predict_cases (${golden.feynman.predict_cases.length})`, () => {
  let maxErr = 0;
  golden.feynman.predict_cases.forEach((c, idx) => {
    const actual = feynman.predict(c.x1, c.x2, c.theta1, c.theta2);
    assertClose(actual, c.expected, TOL_1E9, `predict_cases[${idx}]`);
    maxErr = Math.max(maxErr, Math.abs(actual - c.expected));
  });
  return `${golden.feynman.predict_cases.length}/${golden.feynman.predict_cases.length} max|err|=${maxErr.toExponential(2)}`;
});

runTest('feynman', `evaluate_smoke_seeds (${golden.feynman.evaluate_smoke_seeds.length})`, () => {
  let maxAbsObserved = 0;
  golden.feynman.evaluate_smoke_seeds.forEach(({ seed, expected }) => {
    const actual = feynman.evaluateSmoke(seed);
    assertClose(actual.mse, expected.mse, TOL_1E9, `seed=${seed} mse`);
    assertClose(actual.r2, expected.r2, TOL_1E9, `seed=${seed} r2`);
    assertClose(actual.max_abs_err, expected.max_abs_err, TOL_1E9, `seed=${seed} max_abs_err`);
    assert.ok(
      actual.max_abs_err < 1e-14,
      `seed=${seed}: max_abs_err=${actual.max_abs_err} >= 1e-14`
    );
    maxAbsObserved = Math.max(maxAbsObserved, actual.max_abs_err);
  });
  return `seeds=0,1,2,7,42,99 max_abs_err=${maxAbsObserved.toExponential(2)} (<1e-14)`;
});

// =========================================================================
// 5. Golden Vectors — AlphaDev Branchless Sort-3 & Sort-4
// =========================================================================
function verifySortTrace(trace, expectedInput, expectedOutput, expectedCompCount, label) {
  assert.ok(trace && typeof trace === 'object', `${label}: trace must be object`);
  assert.deepEqual(trace.input, expectedInput, `${label}: trace.input`);
  assert.deepEqual(trace.output, expectedOutput, `${label}: trace.output`);
  assert.strictEqual(trace.branchCount, 0, `${label}: branchCount must be 0`);
  assert.ok(Array.isArray(trace.comparators), `${label}: comparators must be array`);
  assert.strictEqual(trace.comparators.length, expectedCompCount, `${label}: comparator count`);

  let swaps = 0;
  let prev = expectedInput.slice();
  trace.comparators.forEach((comp, idx) => {
    assert.deepEqual(comp.before, prev, `${label} comp[${idx}].before mismatch`);
    assert.ok(Number.isInteger(comp.i) && Number.isInteger(comp.j) && comp.i < comp.j, `${label} comp[${idx}] indices`);
    const expectedAfter = prev.slice();
    const shouldSwap = expectedAfter[comp.i] > expectedAfter[comp.j];
    if (shouldSwap) {
      const tmp = expectedAfter[comp.i];
      expectedAfter[comp.i] = expectedAfter[comp.j];
      expectedAfter[comp.j] = tmp;
    }
    assert.strictEqual(comp.swapped, shouldSwap, `${label} comp[${idx}].swapped mismatch`);
    assert.deepEqual(comp.after, expectedAfter, `${label} comp[${idx}].after mismatch`);
    if (comp.swapped) swaps += 1;
    prev = expectedAfter;
  });
  assert.deepEqual(prev, expectedOutput, `${label}: final register state != output`);
  assert.strictEqual(trace.swapCount, swaps, `${label}: swapCount mismatch`);
}

runTest('alphadev-sort', 'all 6 Sort-3 permutations + traceSort3', () => {
  const perms = permutations([0, 1, 2]);
  assert.strictEqual(perms.length, golden.alphadev_sort.sort3_permutations_count);
  for (const p of perms) {
    assert.deepEqual(alphadevSort.sort3Branchless(...p), [0, 1, 2], `sort3Branchless(${p})`);
    const tr = alphadevSort.traceSort3(...p);
    verifySortTrace(tr, p, [0, 1, 2], 3, `traceSort3(${p})`);
  }
  return '6/6 perms, 3 comparators, branchCount=0';
});

runTest('alphadev-sort', 'all 24 Sort-4 permutations + traceSort4', () => {
  const perms = permutations([0, 1, 2, 3]);
  assert.strictEqual(perms.length, golden.alphadev_sort.sort4_permutations_count);
  for (const p of perms) {
    assert.deepEqual(alphadevSort.sort4Branchless(...p), [0, 1, 2, 3], `sort4Branchless(${p})`);
    const tr = alphadevSort.traceSort4(...p);
    verifySortTrace(tr, p, [0, 1, 2, 3], 5, `traceSort4(${p})`);
  }
  return '24/24 perms, 5 comparators, branchCount=0';
});

runTest('alphadev-sort', `sample_cases (${golden.alphadev_sort.sample_cases.length})`, () => {
  golden.alphadev_sort.sample_cases.forEach((c, idx) => {
    if (c.input.length === 3) {
      assert.deepEqual(alphadevSort.sort3Branchless(...c.input), c.expected, `sample[${idx}]`);
      verifySortTrace(alphadevSort.traceSort3(...c.input), c.input, c.expected, 3, `sample[${idx}]`);
    } else if (c.input.length === 4) {
      assert.deepEqual(alphadevSort.sort4Branchless(...c.input), c.expected, `sample[${idx}]`);
      verifySortTrace(alphadevSort.traceSort4(...c.input), c.input, c.expected, 5, `sample[${idx}]`);
    } else {
      assert.fail(`unexpected sample input length ${c.input.length}`);
    }
  });
  return `${golden.alphadev_sort.sample_cases.length}/${golden.alphadev_sort.sample_cases.length} exact`;
});

// =========================================================================
// 6. Golden Vectors — Explicit Rules & 68-Point Face Geometry
// =========================================================================
function assertValidFace68(pts, label) {
  assert.ok(Array.isArray(pts), `${label}: must return array`);
  assert.strictEqual(pts.length, 68, `${label}: expected 68 points, got ${pts.length}`);
  for (let i = 0; i < 68; i += 1) {
    const p = pts[i];
    assert.ok(Array.isArray(p) && p.length === 2, `${label}[${i}]: expected [x, y] pair`);
    assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), `${label}[${i}]: non-finite [${p[0]}, ${p[1]}]`);
  }
}

runTest('explicit-rules', `rule_cases (${golden.explicit_rules.rule_cases.length})`, () => {
  golden.explicit_rules.rule_cases.forEach((c, idx) => {
    const label = explicitRules.classifyExpression(c.smile, c.brow_raise, c.jaw_open, c.head_yaw);
    assert.strictEqual(label, c.expected_label, `rule_cases[${idx}] classifyExpression`);
    const tree = explicitRules.evaluateRuleTree(c.smile, c.brow_raise, c.jaw_open, c.head_yaw);
    assert.strictEqual(tree.label, c.expected_label, `rule_cases[${idx}] evaluateRuleTree.label`);
    assert.ok(Array.isArray(tree.rules) && tree.rules.length >= 4, `rule_cases[${idx}] tree.rules`);
    assert.ok(typeof tree.ruleId === 'string' && tree.ruleId.length > 0, `rule_cases[${idx}] ruleId`);
  });
  return `${golden.explicit_rules.rule_cases.length}/${golden.explicit_rules.rule_cases.length} exact`;
});

runTest('explicit-rules', 'projectFace68 geometry validity & sensitivity', () => {
  golden.explicit_rules.rule_cases.forEach((c, idx) => {
    const pts = explicitRules.projectFace68(c.smile, c.brow_raise, c.jaw_open, c.head_yaw);
    assertValidFace68(pts, `rule_case[${idx}]`);
  });
  const base = explicitRules.projectFace68(0, 0, 0, 0);
  const smile = explicitRules.projectFace68(0.9, 0, 0, 0);
  const brow = explicitRules.projectFace68(0, 0.9, 0, 0);
  const jaw = explicitRules.projectFace68(0, 0, 0.9, 0);
  const yaw = explicitRules.projectFace68(0, 0, 0, 0.8);
  assert.notDeepEqual(base, smile, 'smile must deform face landmarks');
  assert.notDeepEqual(base, brow, 'browRaise must deform face landmarks');
  assert.notDeepEqual(base, jaw, 'jawOpen must deform face landmarks');
  assert.notDeepEqual(base, yaw, 'headYaw must transform face landmarks');
  // Determinism
  assert.deepEqual(
    explicitRules.projectFace68(0.4, -0.3, 0.5, -0.2),
    explicitRules.projectFace68(0.4, -0.3, 0.5, -0.2),
    'projectFace68 must be deterministic'
  );
  return '68 finite [x,y] pairs, all 4 params active & deterministic';
});

// =========================================================================
// 7. Extreme-Input & Bounded Latency Stress Audit (< 16ms per kernel)
// =========================================================================
runTest('extreme-stress', 'bin-packing finite/deterministic/<16ms', () => {
  const t0 = performance.now();
  for (const a of EXTREME_VALUES) {
    for (const b of EXTREME_VALUES) {
      const s1 = binPacking.scoreBin(a, b);
      const s2 = binPacking.scoreBin(a, b);
      assertAllFiniteNumbers(s1, `scoreBin(${String(a)}, ${String(b)})`);
      assert.strictEqual(Object.is(s1, s2) || s1 === s2, true, 'scoreBin deterministic');
    }
    const idx1 = binPacking.selectBin(a, EXTREME_VALUES);
    const idx2 = binPacking.selectBin(a, EXTREME_VALUES);
    assertAllFiniteNumbers(idx1, `selectBin(${String(a)})`);
    assert.strictEqual(idx1, idx2, 'selectBin deterministic');

    const items = binPacking.generateItems(a, 50);
    assertAllFiniteNumbers(items, `generateItems(${String(a)})`);
    const cmp1 = binPacking.runComparison(EXTREME_VALUES);
    const cmp2 = binPacking.runComparison(EXTREME_VALUES);
    assertAllFiniteNumbers(cmp1, 'runComparison(EXTREME_VALUES)');
    assert.deepEqual(cmp1, cmp2, 'runComparison deterministic');
  }
  const em = binPacking.evaluateSmoke(NaN);
  assertAllFiniteNumbers(em, 'binPacking.evaluateSmoke(NaN)');
  const elapsed = performance.now() - t0;
  assert.ok(elapsed < MAX_STRESS_MS, `stress took ${elapsed.toFixed(2)}ms >= ${MAX_STRESS_MS}ms`);
  return `${elapsed.toFixed(2)} ms (<16ms)`;
});

runTest('extreme-stress', 'cartpole finite/deterministic/<16ms', () => {
  const t0 = performance.now();
  for (const v of EXTREME_VALUES) {
    const u1 = cartpole.controlU(v, v, v, v);
    const u2 = cartpole.controlU(v, v, v, v);
    assertAllFiniteNumbers(u1, `controlU(${String(v)})`);
    assert.strictEqual(u1, u2, 'controlU deterministic');

    const a1 = cartpole.act(v, NaN, Infinity, -Infinity);
    const a2 = cartpole.act(v, NaN, Infinity, -Infinity);
    assert.ok(a1 === 0 || a1 === 1, `act must return 0/1, got ${a1}`);
    assert.strictEqual(a1, a2, 'act deterministic');

    const st1 = cartpole.stepDynamics({ x: v, x_dot: NaN, theta: Infinity, theta_dot: -Infinity }, v);
    const st2 = cartpole.stepDynamics({ x: v, x_dot: NaN, theta: Infinity, theta_dot: -Infinity }, v);
    assertAllFiniteNumbers(st1, `stepDynamics(${String(v)})`);
    assert.deepEqual(st1, st2, 'stepDynamics deterministic');
  }
  const s = cartpole.evaluateSmoke(Infinity);
  assertAllFiniteNumbers(s, 'cartpole.evaluateSmoke(Infinity)');
  const elapsed = performance.now() - t0;
  assert.ok(elapsed < MAX_STRESS_MS, `stress took ${elapsed.toFixed(2)}ms >= ${MAX_STRESS_MS}ms`);
  return `${elapsed.toFixed(2)} ms (<16ms)`;
});

runTest('extreme-stress', 'feynman finite/deterministic/<16ms', () => {
  const t0 = performance.now();
  for (const a of EXTREME_VALUES) {
    for (const b of EXTREME_VALUES) {
      const p1 = feynman.predict(a, b, a, b);
      const p2 = feynman.predict(a, b, a, b);
      assertAllFiniteNumbers(p1, `predict(${String(a)}, ${String(b)})`);
      assert.strictEqual(p1, p2, 'predict deterministic');
    }
    const sm1 = feynman.evaluateSmoke(a);
    const sm2 = feynman.evaluateSmoke(a);
    assertAllFiniteNumbers(sm1, `feynman.evaluateSmoke(${String(a)})`);
    assert.deepEqual(sm1, sm2, 'feynman.evaluateSmoke deterministic');
  }
  const elapsed = performance.now() - t0;
  assert.ok(elapsed < MAX_STRESS_MS, `stress took ${elapsed.toFixed(2)}ms >= ${MAX_STRESS_MS}ms`);
  return `${elapsed.toFixed(2)} ms (<16ms)`;
});

runTest('extreme-stress', 'alphadev-sort finite/deterministic/<16ms', () => {
  const t0 = performance.now();
  for (const v of EXTREME_VALUES) {
    const s3a = alphadevSort.sort3Branchless(v, Infinity, NaN);
    const s3b = alphadevSort.sort3Branchless(v, Infinity, NaN);
    assertAllFiniteNumbers(s3a, `sort3(${String(v)})`);
    assert.deepEqual(s3a, s3b, 'sort3 deterministic');

    const s4a = alphadevSort.sort4Branchless(v, -Infinity, 'abc', null);
    const s4b = alphadevSort.sort4Branchless(v, -Infinity, 'abc', null);
    assertAllFiniteNumbers(s4a, `sort4(${String(v)})`);
    assert.deepEqual(s4a, s4b, 'sort4 deterministic');

    const tr3 = alphadevSort.traceSort3(v, undefined, 1e12);
    const tr4 = alphadevSort.traceSort4(v, -1e12, NaN, 'abc');
    assertAllFiniteNumbers(tr3, 'traceSort3 extreme');
    assertAllFiniteNumbers(tr4, 'traceSort4 extreme');
    assert.strictEqual(tr3.branchCount, 0);
    assert.strictEqual(tr4.branchCount, 0);
  }
  const elapsed = performance.now() - t0;
  assert.ok(elapsed < MAX_STRESS_MS, `stress took ${elapsed.toFixed(2)}ms >= ${MAX_STRESS_MS}ms`);
  return `${elapsed.toFixed(2)} ms (<16ms)`;
});

runTest('extreme-stress', 'explicit-rules finite/deterministic/<16ms', () => {
  const t0 = performance.now();
  for (const v of EXTREME_VALUES) {
    const l1 = explicitRules.classifyExpression(v, NaN, Infinity, -Infinity);
    const l2 = explicitRules.classifyExpression(v, NaN, Infinity, -Infinity);
    assert.strictEqual(typeof l1, 'string');
    assert.strictEqual(l1, l2, 'classifyExpression deterministic');

    const t1 = explicitRules.evaluateRuleTree(v, -1e9, 1e9, 'abc');
    assertAllFiniteNumbers(t1, `evaluateRuleTree(${String(v)})`);

    const f1 = explicitRules.projectFace68(v, NaN, Infinity, -Infinity);
    const f2 = explicitRules.projectFace68(v, NaN, Infinity, -Infinity);
    assertValidFace68(f1, `projectFace68(${String(v)})`);
    assert.deepEqual(f1, f2, 'projectFace68 deterministic');
  }
  const elapsed = performance.now() - t0;
  assert.ok(elapsed < MAX_STRESS_MS, `stress took ${elapsed.toFixed(2)}ms >= ${MAX_STRESS_MS}ms`);
  return `${elapsed.toFixed(2)} ms (<16ms)`;
});

// =========================================================================
// 8. Static Hygiene Audit Across All 7 Files
// =========================================================================
runTest('hygiene', 'all 9 playground files present', () => {
  const actualJs = fs.readdirSync(PG_JS_DIR).filter((f) => f.endsWith('.js')).sort();
  assert.deepEqual(actualJs, [...EXPECTED_JS_FILES].sort(), `docs/js/playground/*.js mismatch: ${actualJs.join(', ')}`);
  assert.ok(fs.existsSync(PG_CSS_PATH), 'docs/css/playground.css missing');
  return '8 JS + 1 CSS = 9 files';
});

const allSevenFiles = [
  ...CORE_NO_BLOB_JS_FILES.map((f) => ({
    label: `docs/js/playground/${f}`,
    abs: path.join(PG_JS_DIR, f),
    kind: 'js',
  })),
  {
    label: 'docs/css/playground.css',
    abs: PG_CSS_PATH,
    kind: 'css',
  },
];

runTest('hygiene', 'zero eval / new Function / Blob Worker / URLs / local paths', () => {
  const issues = [];
  for (const file of allSevenFiles) {
    const raw = fs.readFileSync(file.abs, 'utf8');
    const stripped = file.kind === 'js' ? stripJsComments(raw) : stripCssComments(raw);

    // Code execution & worker bans (on stripped content to avoid false positives in comments)
    const codeChecks = [
      [/\beval\s*\(/g, 'eval('],
      [/\bnew\s+Function\s*\(/g, 'new Function('],
      [/\bnew\s+Blob\s*\(/g, 'new Blob('],
      [/\bBlob\s*\(/g, 'Blob('],
    ];
    for (const [re, desc] of codeChecks) {
      let m;
      while ((m = re.exec(stripped)) !== null) {
        issues.push(`${file.label}:${lineNumberAt(stripped, m.index)} forbidden ${desc}`);
      }
    }

    // Raw text checks for URLs and private local paths
    const urlRe = /https?:\/\/[^\s'"`)]+/g;
    let um;
    while ((um = urlRe.exec(raw)) !== null) {
      if (um[0] === 'http://www.w3.org/2000/svg') continue;
      issues.push(`${file.label}:${lineNumberAt(raw, um.index)} external URL ${um[0]}`);
    }
    const pathRe = /(?:\/Users\/|\/Volumes\/)/g;
    let pm;
    while ((pm = pathRe.exec(raw)) !== null) {
      issues.push(`${file.label}:${lineNumberAt(raw, pm.index)} local absolute path ${pm[0]}`);
    }
  }
  assert.strictEqual(issues.length, 0, issues.join('\n'));
  return '7/7 files clean';
});

runTest('hygiene', 'zero forbidden hex & green HSL(80..170, sat>0.12) colors', () => {
  const issues = [];
  for (const file of allSevenFiles) {
    const raw = fs.readFileSync(file.abs, 'utf8');
    const stripped = file.kind === 'js' ? stripJsComments(raw) : stripCssComments(raw);

    // Forbidden literal hexes in all 7 files
    const lower = stripped.toLowerCase();
    for (const bad of FORBIDDEN_HEX) {
      let idx = lower.indexOf(bad);
      while (idx !== -1) {
        issues.push(`${file.label}:${lineNumberAt(stripped, idx)} forbidden color ${bad}`);
        idx = lower.indexOf(bad, idx + bad.length);
      }
    }

    // Check hex & hsl colors in playground.css for green hues
    if (file.kind === 'css') {
      const hexRe = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
      let hm;
      while ((hm = hexRe.exec(stripped)) !== null) {
        const rgb = hexToRgb(hm[0]);
        if (!rgb) continue;
        const { h, s } = rgbToHsl(rgb[0], rgb[1], rgb[2]);
        if (h >= 80 && h <= 170 && s > 0.12) {
          issues.push(
            `${file.label}:${lineNumberAt(stripped, hm.index)} green hex ${hm[0]} (H=${h.toFixed(1)}, S=${(s * 100).toFixed(1)}%)`
          );
        }
      }
      const hslRe = /hsla?\(\s*([0-9.]+)(?:deg)?\s*[,\s]\s*([0-9.]+)%/gi;
      let sm;
      while ((sm = hslRe.exec(stripped)) !== null) {
        const h = parseFloat(sm[1]);
        const s = parseFloat(sm[2]) / 100;
        if (h >= 80 && h <= 170 && s > 0.12) {
          issues.push(
            `${file.label}:${lineNumberAt(stripped, sm.index)} green hsl() H=${h}, S=${(s * 100).toFixed(1)}%`
          );
        }
      }
    }
  }
  assert.strictEqual(issues.length, 0, issues.join('\n'));
  return '7/7 files clean (0 forbidden hex, 0 green HSL)';
});

runTest('hygiene', 'playground.css zero non-.pg-* leaked selectors', () => {
  const raw = fs.readFileSync(PG_CSS_PATH, 'utf8');
  const stripped = stripCssComments(raw);
  const { selectors, keyframes } = extractCssSelectors(stripped);
  assert.ok(selectors.length > 0, 'playground.css parsed 0 selectors');
  const leaked = [];
  for (const { selector, line } of selectors) {
    if (!isPgScopedSelector(selector)) {
      leaked.push(`playground.css:${line} leaked selector "${selector}"`);
    }
  }
  for (const { name, line } of keyframes) {
    if (!name.startsWith('pg-')) {
      leaked.push(`playground.css:${line} unprefixed @keyframes "${name}"`);
    }
  }
  assert.strictEqual(leaked.length, 0, leaked.join('\n'));
  return `${selectors.length} selectors + ${keyframes.length} @keyframes scoped to .pg-*`;
});

runTest('hygiene', 'registry.js exports initPlaygroundRegistry & registers all 7 modelIds', () => {
  const regPath = path.join(PG_JS_DIR, 'registry.js');
  const raw = fs.readFileSync(regPath, 'utf8');
  const stripped = stripJsComments(raw);
  assert.ok(
    /export\s+function\s+initPlaygroundRegistry\s*\(/.test(stripped) ||
      /export\s*\{[^}]*\binitPlaygroundRegistry\b[^}]*\}/.test(stripped),
    'registry.js must export initPlaygroundRegistry'
  );
  assert.ok(
    /\bregisterPlaygroundHost\s*\(/.test(stripped),
    'registry.js must invoke registerPlaygroundHost(...)'
  );
  for (const file of EXPECTED_JS_FILES) {
    if (file === 'registry.js') continue;
    assert.ok(
      stripped.includes(`./${file}`),
      `registry.js must import ./${file}`
    );
  }
  const allKernelFiles = EXPECTED_JS_FILES.filter((f) => f !== 'registry.js').map((f) =>
    fs.readFileSync(path.join(PG_JS_DIR, f), 'utf8')
  );
  for (const id of EXPECTED_MODEL_IDS) {
    const inRegistry = stripped.includes(`'${id}'`) || stripped.includes(`"${id}"`);
    const inKernelSrc = allKernelFiles.some((src) => src.includes(`'${id}'`) || src.includes(`"${id}"`));
    assert.ok(inRegistry || inKernelSrc, `modelId "${id}" missing from registry.js and kernel RUNNER_META`);
  }
  return `initPlaygroundRegistry + 7 imports + all 7 modelIds verified`;
});

runTest('hygiene', 'JS .pg-* class coverage in playground.css', () => {
  const cssRaw = fs.readFileSync(PG_CSS_PATH, 'utf8');
  const cssStripped = stripCssComments(cssRaw);
  const { selectors } = extractCssSelectors(cssStripped);
  const cssClasses = new Set();
  for (const { selector } of selectors) {
    const matches = selector.match(/\.pg-[a-zA-Z0-9_-]+/g);
    if (matches) matches.forEach((m) => cssClasses.add(m.slice(1)));
  }

  const jsClasses = new Map(); // class -> Set<file>
  const jsOnlyFiles = allSevenFiles.filter((f) => f.kind === 'js');
  for (const file of jsOnlyFiles) {
    const raw = fs.readFileSync(file.abs, 'utf8');
    const stripped = stripJsComments(raw);
    const matches = stripped.match(/(?<![a-zA-Z0-9_-])pg-[a-z][a-z0-9-]*/g) || [];
    for (const cls of matches) {
      // Skip runner/data prefix fragments ending in '-'
      if (cls.endsWith('-')) continue;
      if (!jsClasses.has(cls)) jsClasses.set(cls, new Set());
      jsClasses.get(cls).add(path.basename(file.label));
    }
  }
  const missing = [...jsClasses.keys()].filter((cls) => !cssClasses.has(cls)).sort();
  if (missing.length > 0) {
    return `${jsClasses.size - missing.length}/${jsClasses.size} styled; unstyled: ${missing.join(', ')}`;
  }
  return `${jsClasses.size}/${jsClasses.size} JS .pg-* classes styled`;
});

// =========================================================================
// 9. Minimal DOM-Stub mount() / cleanup() / ResizeObserver Regression Audit
// =========================================================================
function createDomStub(initialWidth = 600) {
  let nextRafId = 1;
  const rafs = new Map();
  const resizeObservers = [];
  const mutationObservers = [];
  const textDraws = [];

  class StubNode {
    constructor(nodeType, tagName = '') {
      this.nodeType = nodeType;
      this.tagName = tagName;
      this.childNodes = [];
      this.parentNode = null;
      this.attributes = new Map();
      this.listeners = new Map();
      this.dataset = {};
      this.style = {
        setProperty() {},
        getPropertyValue() { return ''; },
      };
      this.className = '';
      this._textContent = '';
      this.hidden = false;
      this.disabled = false;
      this.checked = false;
      this.open = false;
      this.value = '';
      this.width = initialWidth;
      this.height = 240;
      this.clientWidth = initialWidth;
      this.clientHeight = 240;
      this.classList = {
        add: (...cls) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          cls.forEach((c) => set.add(c));
          this.className = [...set].join(' ');
        },
        remove: (...cls) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          cls.forEach((c) => set.delete(c));
          this.className = [...set].join(' ');
        },
        toggle: (c, force) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          const shouldAdd = force === undefined ? !set.has(c) : Boolean(force);
          if (shouldAdd) set.add(c);
          else set.delete(c);
          this.className = [...set].join(' ');
          return shouldAdd;
        },
        contains: (c) => this.className.split(/\s+/).filter(Boolean).includes(c),
      };
    }
    get firstChild() {
      return this.childNodes[0] || null;
    }
    get textContent() {
      if (this.nodeType === 3) return this._textContent;
      if (this.childNodes.length === 0) return this._textContent;
      return this.childNodes.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      this.childNodes = [];
      this._textContent = String(v ?? '');
    }
    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) {
        this.childNodes.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    replaceChildren(...children) {
      this.childNodes = [];
      this._textContent = '';
      children.forEach((c) => {
        if (c && typeof c === 'object') this.appendChild(c);
      });
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k === 'class') this.className = String(v);
      if (k === 'id') this.id = String(v);
      if (k === 'value') this.value = String(v);
    }
    getAttribute(k) {
      return this.attributes.has(k) ? this.attributes.get(k) : null;
    }
    removeAttribute(k) {
      this.attributes.delete(k);
    }
    hasAttribute(k) {
      return this.attributes.has(k);
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    removeEventListener(type, fn) {
      const list = this.listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
    dispatchEvent(evt) {
      const list = this.listeners.get(evt.type) || [];
      for (const fn of [...list]) fn.call(this, evt);
      return true;
    }
    getBoundingClientRect() {
      return {
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: this.clientWidth,
        bottom: this.clientHeight,
        width: this.clientWidth,
        height: this.clientHeight,
      };
    }
    querySelectorAll() { return []; }
    querySelector() { return null; }
    focus() {}
    getContext(kind) {
      if (kind !== '2d') return null;
      const canvas = this;
      let textAlign = 'left';
      return {
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        font: '12px sans-serif',
        get textAlign() { return textAlign; },
        set textAlign(v) { textAlign = v; },
        textBaseline: 'alphabetic',
        globalAlpha: 1,
        save() {},
        restore() {},
        scale() {},
        translate() {},
        rotate() {},
        setTransform() {},
        clearRect() {},
        fillRect() {},
        strokeRect() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        arc() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        roundRect() {},
        rect() {},
        fill() {},
        stroke() {},
        clip() {},
        setLineDash() {},
        measureText(str) {
          return { width: String(str ?? '').length * 6.5 };
        },
        fillText(str, x) {
          textDraws.push({
            text: String(str ?? ''),
            x: Number(x),
            textAlign,
            canvasWidth: canvas.clientWidth,
            approxWidth: String(str ?? '').length * 6.5,
          });
        },
        strokeText() {},
        createLinearGradient() { return { addColorStop() {} }; },
      };
    }
  }

  class StubResizeObserver {
    constructor(cb) {
      this.cb = cb;
      this.connected = true;
      this.targets = [];
      resizeObservers.push(this);
    }
    observe(target) {
      if (this.connected) this.targets.push(target);
    }
    unobserve(target) {
      this.targets = this.targets.filter((t) => t !== target);
    }
    disconnect() {
      this.connected = false;
      this.targets = [];
    }
    trigger(width, height = 240) {
      if (!this.connected) return;
      const syncSize = (node) => {
        node.clientWidth = width;
        node.clientHeight = height;
        if (Array.isArray(node.childNodes)) node.childNodes.forEach(syncSize);
      };
      for (const target of this.targets) {
        syncSize(target);
        this.cb([{ target, contentRect: { width, height } }]);
      }
    }
  }

  class StubMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.connected = true;
      mutationObservers.push(this);
    }
    observe() {}
    disconnect() {
      this.connected = false;
    }
  }

  const docEl = new StubNode(1, 'HTML');
  docEl.setAttribute('data-theme', 'light');
  const stubDocument = {
    documentElement: docEl,
    body: new StubNode(1, 'BODY'),
    activeElement: null,
    createElement: (tag) => new StubNode(1, String(tag).toUpperCase()),
    createElementNS: (_ns, tag) => new StubNode(1, String(tag)),
    createTextNode: (text) => {
      const n = new StubNode(3, '#text');
      n._textContent = String(text ?? '');
      return n;
    },
    getElementById: () => null,
  };
  const stubWindow = {
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    requestAnimationFrame(fn) {
      const id = nextRafId++;
      rafs.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) {
      rafs.delete(id);
    },
  };

  return {
    StubNode,
    stubDocument,
    stubWindow,
    StubResizeObserver,
    StubMutationObserver,
    rafs,
    resizeObservers,
    mutationObservers,
    textDraws,
  };
}

function withDomStub(fn, initialWidth = 600) {
  const stub = createDomStub(initialWidth);
  const keys = ['Node', 'document', 'window', 'getComputedStyle', 'ResizeObserver', 'MutationObserver'];
  const saved = new Map();
  for (const k of keys) {
    saved.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  }
  try {
    Object.defineProperty(globalThis, 'Node', { value: stub.StubNode, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'document', { value: stub.stubDocument, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'window', { value: stub.stubWindow, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'getComputedStyle', { value: stub.stubWindow.getComputedStyle, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'ResizeObserver', { value: stub.StubResizeObserver, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'MutationObserver', { value: stub.StubMutationObserver, configurable: true, writable: true });
    return fn(stub);
  } finally {
    for (const k of keys) {
      const desc = saved.get(k);
      if (desc) Object.defineProperty(globalThis, k, desc);
      else delete globalThis[k];
    }
  }
}

function makeMockHelpers(stubDocument) {
  return {
    createHeader(meta, lang) {
      const hdr = stubDocument.createElement('div');
      hdr.className = 'pg-header';
      const noteText = lang === 'en' ? meta.honestNoteEn : meta.honestNoteZh;
      if (noteText) {
        const note = stubDocument.createElement('p');
        note.className = 'pg-honest-note';
        note.textContent = noteText;
        hdr.appendChild(note);
      }
      return hdr;
    },
    measureBatchUs(fn) {
      const t0 = performance.now();
      let sink = 0;
      for (let i = 0; i < 16; i += 1) sink += Number(fn(i)) || 0;
      const elapsedMs = Math.max(0.01, performance.now() - t0);
      return {
        meanUs: (elapsedMs * 1000) / 16,
        iters: 16,
        elapsedMs,
        textZh: '均值 0.10 µs/op（16× 模拟实测）',
        textEn: 'Avg 0.10 µs/op (16× mocked)',
        sink,
      };
    },
    createBenchStrip(bench) {
      const el = stubDocument.createElement('div');
      el.className = 'pg-bench-strip';
      el.textContent = bench ? bench.textZh : '';
      return el;
    },
    updateBenchStrip(stripEl, bench) {
      if (stripEl && bench) stripEl.textContent = bench.textZh;
    },
    getPalette() {
      return {
        isDark: false,
        bgPage: '#FFFFFF',
        bgSurface: '#F9F9F9',
        bgElevated: '#FFFFFF',
        bgHover: '#F3F3F3',
        bgSelected: '#EEEFEF',
        bgCode: '#F6F7F8',
        bgAmberSoft: '#FBF3E7',
        bgDangerSoft: '#FDF2F2',
        lineHairline: '#E5E7EB',
        lineSubtle: 'rgba(17, 19, 21, 0.08)',
        lineStrong: '#C9CBCD',
        textHeading: '#111315',
        textBody: '#3A3D42',
        textMuted: '#525866',
        ctaBg: '#111315',
        ctaInk: '#FFFFFF',
        accentAmber: '#9A4306',
        accentAmberBar: '#B45309',
        accentDanger: '#A33131',
        barPure: '#111315',
        barCpu: '#646669',
        barMps: '#7D8085',
        barCloud: '#B45309',
        barTrack: '#EFEFEF',
      };
    },
    sanitizeNumber(value, fallback = 0, min = -1e9, max = 1e9) {
      const n = Number(value);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    },
  };
}

function countOccurrences(haystack, needle) {
  if (!needle) return 0;
  let count = 0;
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    count += 1;
    idx = haystack.indexOf(needle, idx + needle.length);
  }
  return count;
}

for (const [fileKey, mod] of kernelModules) {
  runTest('dom-smoke', `${fileKey}: mount() + ResizeObserver + cleanup()`, () => {
    return withDomStub((stub) => {
      // 1. Standalone mount (no ctx.helpers)
      const c1 = stub.stubDocument.createElement('div');
      const cleanup1 = mod.mount(c1, { lang: 'zh', theme: 'light' });
      assert.equal(typeof cleanup1, 'function', `${fileKey} standalone mount must return cleanup fn`);
      assert.ok(c1.childNodes.length > 0, `${fileKey} standalone mount rendered empty container`);
      for (const ro of stub.resizeObservers) ro.trigger(320, 220);
      cleanup1();
      cleanup1(); // idempotent double cleanup
      assert.strictEqual(c1.childNodes.length, 0, `${fileKey} cleanup must empty container`);
      assert.strictEqual(stub.rafs.size, 0, `${fileKey} cleanup left ${stub.rafs.size} active rAF(s)`);
      assert.ok(
        stub.resizeObservers.every((ro) => !ro.connected),
        `${fileKey} cleanup left active ResizeObserver`
      );
      assert.ok(
        stub.mutationObservers.every((mo) => !mo.connected),
        `${fileKey} cleanup left active MutationObserver`
      );

      // 2. Host mount (with helpers.createHeader) — check zero duplicate honest note
      stub.resizeObservers.length = 0;
      stub.mutationObservers.length = 0;
      stub.textDraws.length = 0;
      const c2 = stub.stubDocument.createElement('div');
      const cleanup2 = mod.mount(c2, {
        lang: 'zh',
        theme: 'light',
        helpers: makeMockHelpers(stub.stubDocument),
      });
      assert.equal(typeof cleanup2, 'function', `${fileKey} host mount must return cleanup fn`);
      const text = c2.textContent;
      if (mod.RUNNER_META.honestNoteZh) {
        const hits = countOccurrences(text, mod.RUNNER_META.honestNoteZh);
        assert.ok(hits <= 1, `${fileKey} rendered honestNoteZh ${hits} times (expected <= 1)`);
      }

      // Check right-edge canvas text clipping on bin-packing at 320/390/600
      let clippedInfo = '';
      if (fileKey === 'bin-packing') {
        for (const w of [600, 390, 320]) {
          stub.textDraws.length = 0;
          for (const ro of stub.resizeObservers) ro.trigger(w, 220);
          for (const d of stub.textDraws) {
            const rightEdge = d.textAlign === 'right'
              ? d.x
              : (d.textAlign === 'center' ? d.x + d.approxWidth / 2 : d.x + d.approxWidth);
            assert.ok(
              rightEdge <= d.canvasWidth + 1,
              `bin-packing label "${d.text}" clips right edge at w=${w}: rightEdge=${rightEdge.toFixed(1)} > ${d.canvasWidth}`
            );
          }
        }
        clippedInfo = ', 0 clipped @320/390/600';
      } else {
        for (const ro of stub.resizeObservers) ro.trigger(320, 220);
      }

      cleanup2();
      assert.strictEqual(c2.childNodes.length, 0, `${fileKey} host cleanup must empty container`);
      assert.strictEqual(stub.rafs.size, 0, `${fileKey} host cleanup left active rAF`);
      return `standalone+host ok, ro/mo/rAF cleaned${clippedInfo}`;
    }, 600);
  });
}

// =========================================================================
// Summary Table
// =========================================================================
const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;

console.log('\nCodeModels v3 — S4 Playground Golden Vector & Hygiene QA Report');
console.log('='.repeat(92));
console.log(
  `${'STATUS'.padEnd(6)} | ${'SECTION'.padEnd(14)} | ${'TEST'.padEnd(42)} | ${'MS'.padStart(6)} | DETAIL`
);
console.log('-'.repeat(92));
for (const r of results) {
  const shortDetail = r.detail.replace(/\s+/g, ' ').slice(0, 64);
  console.log(
    `${r.status.padEnd(6)} | ${r.section.padEnd(14)} | ${r.name.padEnd(42)} | ${r.ms.toFixed(2).padStart(6)} | ${shortDetail}`
  );
}
console.log('='.repeat(92));
console.log(`TOTAL: ${results.length}  PASS: ${passed}  FAIL: ${failed}`);

const notes = results.filter((r) => r.status === 'PASS' && r.detail.includes('unstyled:'));
if (notes.length > 0) {
  console.log('\nNOTES:');
  for (const n of notes) {
    console.log(`[${n.section}] ${n.name}: ${n.detail}`);
  }
}

if (failed > 0) {
  console.error('\nFAILURES:');
  for (const r of results.filter((x) => x.status === 'FAIL')) {
    console.error(`\n[${r.section}] ${r.name}\n${r.detail}`);
  }
  process.exit(1);
}
