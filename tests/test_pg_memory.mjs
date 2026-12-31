#!/usr/bin/env node
/**
 * CodeModels v4 — Slice S6 Memory-as-Code Reflex Playground QA Suite
 * Standalone Node 24 ESM script (zero external dependencies).
 *
 * Usage:
 *   node tests/test_pg_memory.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const KERNEL_PATH = path.join(REPO_ROOT, 'docs', 'js', 'playground', 'memory-reflex.js');
const CSS_PATH = path.join(REPO_ROOT, 'docs', 'css', 'pg-memory.css');

const EXPECTED_PROFILES = ['corridor_detour', 'hazard_belt', 'corner_switch'];
const VALID_ACTIONS = ['N', 'E', 'S', 'W'];
const FORBIDDEN_HEX = ['#2d6b50', '#090d16', '#0d1117', '#0f172a'];

const REQUIRED_CSS_CLASSES = [
  '.pgm-root',
  '.pgm-profile-bar',
  '.pgm-profile-btn',
  '.pgm-active',
  '.pgm-steps',
  '.pgm-step-card',
  '.pgm-step-active',
  '.pgm-step-head',
  '.pgm-step-num',
  '.pgm-step-title',
  '.pgm-step-badge',
  '.pgm-step-desc',
  '.pgm-btn',
  '.pgm-btn-primary',
  '.pgm-btn-subtle',
  '.pgm-btn-group',
  '.pgm-grid-wrap',
  '.pgm-grid-svg',
  '.pgm-grid-legend',
  '.pgm-legend-item',
  '.pgm-legend-swatch',
  '.pgm-trace-tabs',
  '.pgm-trace-tab',
  '.pgm-trace-layout',
  '.pgm-ledger-box',
  '.pgm-ledger-row',
  '.pgm-ledger-label',
  '.pgm-ledger-value',
  '.pgm-editor-wrap',
  '.pgm-code-editor',
  '.pgm-editor-meta',
  '.pgm-stat-row',
  '.pgm-stat',
  '.pgm-stat-label',
  '.pgm-stat-value',
  '.pgm-compile-alert',
  '.pgm-alert-error',
  '.pgm-alert-ok',
  '.pgm-alert-warn',
  '.pgm-eval-layout',
  '.pgm-seed-grid',
  '.pgm-seed-chip',
  '.pgm-pass',
  '.pgm-fail',
  '.pgm-selected',
  '.pgm-playback-bar',
  '.pgm-scrubber',
  '.pgm-status-note',
  '.pgm-step-log',
  '.pgm-mono',
  '.pgm-muted',
  '.pgm-amber',
  '.pgm-danger',
  '.pgm-tabular',
];

const results = [];
const profileSummary = [];
let specializationMatrix = null;
let mockWorkerTimings = null;

function runTest(section, name, fn) {
  const t0 = performance.now();
  try {
    const detail = fn();
    const ms = performance.now() - t0;
    results.push({ section, name, status: 'PASS', ms, detail: detail || '' });
  } catch (err) {
    const ms = performance.now() - t0;
    const message = err && err.stack ? err.message : String(err);
    results.push({ section, name, status: 'FAIL', ms, detail: message });
  }
}

async function runAsyncTest(section, name, fn) {
  const t0 = performance.now();
  try {
    const detail = await fn();
    const ms = performance.now() - t0;
    results.push({ section, name, status: 'PASS', ms, detail: detail || '' });
  } catch (err) {
    const ms = performance.now() - t0;
    const message = err && err.stack ? err.message : String(err);
    results.push({ section, name, status: 'FAIL', ms, detail: message });
  }
}

function stripCssComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '');
}

function stripJsComments(src) {
  let out = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;
  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];
    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        out += '\n';
      }
      i += 1;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 2;
      } else {
        if (ch === '\n') out += '\n';
        i += 1;
      }
      continue;
    }
    if (inSingle) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i += 1;
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i += 1;
      continue;
    }
    if (inTemplate) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '`') inTemplate = false;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      inLineComment = true;
      i += 2;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i += 2;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inTemplate = true;
    out += ch;
    i += 1;
  }
  return out;
}

function countLines(src) {
  if (!src) return 0;
  const trimmed = src.endsWith('\n') ? src.slice(0, -1) : src;
  return trimmed.split('\n').length;
}

function extractFunctionInfo(src, fnName) {
  const re = new RegExp(`(?:export\\s+)?(?:async\\s+)?function\\s+${fnName}\\s*\\(`);
  const match = re.exec(src);
  assert.ok(match, `Could not find function declaration for ${fnName}`);
  let i = match.index + match[0].length;
  // Skip parameter list parens
  let parenDepth = 1;
  while (i < src.length && parenDepth > 0) {
    if (src[i] === '(') parenDepth += 1;
    else if (src[i] === ')') parenDepth -= 1;
    i += 1;
  }
  const openBrace = src.indexOf('{', i);
  assert.ok(openBrace !== -1, `Could not find opening brace for ${fnName}`);
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;
  let endBrace = -1;
  for (let p = openBrace; p < src.length; p += 1) {
    const ch = src[p];
    const next = src[p + 1];
    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        p += 1;
      }
      continue;
    }
    if (inSingle) {
      if (ch === '\\') p += 1;
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') p += 1;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inTemplate) {
      if (ch === '\\') p += 1;
      else if (ch === '`') inTemplate = false;
      continue;
    }
    if (ch === '/' && next === '/') {
      inLineComment = true;
      p += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      p += 1;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inTemplate = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        endBrace = p;
        break;
      }
    }
  }
  assert.ok(endBrace !== -1, `Could not find closing brace for ${fnName}`);
  const headerAndBody = src.slice(match.index, endBrace + 1);
  const body = src.slice(openBrace, endBrace + 1);
  return {
    headerAndBody,
    body,
    bodyLines: body.split('\n').length,
  };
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
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    default:
      h = (rn - gn) / d + 4;
      break;
  }
  return { h: h * 60, s, l };
}

function parseHexColor(hexBody) {
  const h = hexBody.toLowerCase();
  if (h.length === 3 || h.length === 4) {
    const r = parseInt(h[0] + h[0], 16);
    const g = parseInt(h[1] + h[1], 16);
    const b = parseInt(h[2] + h[2], 16);
    return { r, g, b };
  }
  if (h.length === 6 || h.length === 8) {
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return { r, g, b };
  }
  return null;
}

function scanBannedColors(label, strippedSrc) {
  const violations = [];
  const lower = strippedSrc.toLowerCase();
  for (const hex of FORBIDDEN_HEX) {
    if (lower.includes(hex)) {
      violations.push(`${label}: forbidden hex literal ${hex}`);
    }
  }

  const lines = strippedSrc.split('\n');
  const hexRe = /(?<![A-Za-z0-9_])#([0-9a-fA-F]{3,8})\b/g;
  const rgbRe = /\brgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)(?:\s*[,/]\s*([0-9.]+%?))?\s*\)/gi;
  const hslRe = /\bhsla?\(\s*(-?[0-9.]+)(?:deg)?\s*[,\s]\s*([0-9.]+)%\s*[,\s]\s*([0-9.]+)%(?:\s*[,/]\s*([0-9.]+%?))?\s*\)/gi;

  const isBannedHsl = (h, s, l) => {
    const hn = ((h % 360) + 360) % 360;
    return hn >= 80 && hn <= 170 && s > 0.12 && l > 0.08 && l < 0.92;
  };

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    const ln = idx + 1;
    let m;
    hexRe.lastIndex = 0;
    while ((m = hexRe.exec(line)) !== null) {
      const rgb = parseHexColor(m[1]);
      if (!rgb) continue;
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      if (isBannedHsl(hsl.h, hsl.s, hsl.l)) {
        violations.push(
          `${label}:${ln} green-hue hex ${m[0]} -> HSL(${hsl.h.toFixed(1)}, ${(hsl.s * 100).toFixed(1)}%, ${(hsl.l * 100).toFixed(1)}%)`
        );
      }
    }
    rgbRe.lastIndex = 0;
    while ((m = rgbRe.exec(line)) !== null) {
      const hsl = rgbToHsl(Number(m[1]), Number(m[2]), Number(m[3]));
      if (isBannedHsl(hsl.h, hsl.s, hsl.l)) {
        violations.push(
          `${label}:${ln} green-hue rgb ${m[0]} -> HSL(${hsl.h.toFixed(1)}, ${(hsl.s * 100).toFixed(1)}%, ${(hsl.l * 100).toFixed(1)}%)`
        );
      }
    }
    hslRe.lastIndex = 0;
    while ((m = hslRe.exec(line)) !== null) {
      const h = Number(m[1]);
      const s = Number(m[2]) / 100;
      const l = Number(m[3]) / 100;
      if (isBannedHsl(h, s, l)) {
        violations.push(`${label}:${ln} green-hue hsl ${m[0]}`);
      }
    }
  }
  return violations;
}

function parseCssRules(cssStripped) {
  const rules = [];
  let i = 0;
  function parseBlock(endAtCloseBrace, inAtContext) {
    while (i < cssStripped.length) {
      while (i < cssStripped.length && /\s/.test(cssStripped[i])) i += 1;
      if (i >= cssStripped.length) break;
      if (cssStripped[i] === '}') {
        i += 1;
        if (endAtCloseBrace) return;
        continue;
      }
      const braceIdx = cssStripped.indexOf('{', i);
      if (braceIdx === -1) break;
      const header = cssStripped.slice(i, braceIdx).trim();
      i = braceIdx + 1;
      if (header.startsWith('@media') || header.startsWith('@supports') || header.startsWith('@layer')) {
        parseBlock(true, header);
      } else if (header.startsWith('@keyframes') || header.startsWith('@-webkit-keyframes')) {
        // Skip keyframes body cleanly
        let depth = 1;
        while (i < cssStripped.length && depth > 0) {
          if (cssStripped[i] === '{') depth += 1;
          else if (cssStripped[i] === '}') depth -= 1;
          i += 1;
        }
      } else {
        const bodyStart = i;
        let depth = 1;
        while (i < cssStripped.length && depth > 0) {
          if (cssStripped[i] === '{') depth += 1;
          else if (cssStripped[i] === '}') depth -= 1;
          i += 1;
        }
        const body = cssStripped.slice(bodyStart, i - 1);
        rules.push({ selector: header, body, context: inAtContext || '' });
      }
    }
  }
  parseBlock(false, '');
  return rules;
}

function splitSelectors(selectorText) {
  const out = [];
  let buf = '';
  let depth = 0;
  for (const ch of selectorText) {
    if (ch === '(' || ch === '[') depth += 1;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      if (buf.trim()) out.push(buf.trim());
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

function compileInVmSandbox(code) {
  const sandbox = Object.create(null);
  const ctx = vm.createContext(sandbox, {
    codeGeneration: { strings: false, wasm: false },
  });
  const script = new vm.Script(`${code}\n;reflexPolicy;`, {
    filename: 'reflex-policy-vm.js',
  });
  const fn = script.runInContext(ctx, { timeout: 50 });
  assert.equal(typeof fn, 'function', 'Emitted code must define function reflexPolicy(obs)');
  return fn;
}

function getProfileList(PROFILES) {
  if (Array.isArray(PROFILES)) return PROFILES.map((p) => (typeof p === 'string' ? p : p.id));
  if (PROFILES && typeof PROFILES === 'object') return Object.keys(PROFILES);
  return [];
}

function getSeedsForProfile(seedsExport, profileId) {
  if (Array.isArray(seedsExport)) return seedsExport;
  if (seedsExport && typeof seedsExport === 'object') return seedsExport[profileId];
  return undefined;
}

function extractConditionSignature(code) {
  const matches = [...code.matchAll(/\bif\s*\(([^)]+)\)/g)].map((m) =>
    m[1].replace(/\s+/g, ' ').trim()
  );
  return matches.sort().join(' || ');
}

function posToKey(p) {
  if (Array.isArray(p)) return `${p[0]},${p[1]}`;
  if (p && typeof p === 'object') return `${p.x},${p.y}`;
  return String(p);
}

function buildSyntheticObs(overrides) {
  return {
    x: 2,
    y: 2,
    goalX: 4,
    goalY: 4,
    size: 5,
    walls: [],
    hazards: [],
    switchPos: null,
    hasKey: false,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Load module & raw sources
// ---------------------------------------------------------------------------
const mod = await import(KERNEL_PATH);
const kernelSrc = fs.readFileSync(KERNEL_PATH, 'utf8');
const kernelCode = stripJsComments(kernelSrc);
const cssSrc = fs.readFileSync(CSS_PATH, 'utf8');
const cssCode = stripCssComments(cssSrc);

// ---------------------------------------------------------------------------
// 1. Metadata & Honest Disclosure
// ---------------------------------------------------------------------------
runTest('1.Metadata', 'RUNNER_META contract & frozen object', () => {
  const meta = mod.RUNNER_META;
  assert.ok(meta && typeof meta === 'object', 'RUNNER_META must be exported object');
  assert.equal(Object.isFrozen(meta), true, 'RUNNER_META should be Object.freeze()d');
  assert.equal(meta.modelId, 'worldcoder');
  assert.equal(meta.runnerId, 'memory-reflex');
  assert.equal(meta.goldenCount, 4);
  assert.equal(meta.isVerbatimPort, false);
  assert.equal(typeof meta.titleZh, 'string');
  assert.ok(/[\u4e00-\u9fff]/.test(meta.titleZh), 'titleZh must contain Chinese text');
  assert.equal(typeof meta.titleEn, 'string');
  assert.ok(meta.titleEn.trim().length >= 8, 'titleEn must be non-empty');
  assert.equal(typeof meta.portStatementZh, 'string');
  assert.equal(typeof meta.portStatementEn, 'string');
  const enDisclosure = `${meta.portStatementEn} ${meta.honestNoteEn || ''}`;
  const zhDisclosure = `${meta.portStatementZh} ${meta.honestNoteZh || ''}`;
  assert.match(enDisclosure, /0[- ]?token/i, 'EN honest disclosure must mention 0-token');
  assert.match(
    enDisclosure,
    /(induc|decision[- ]tree|gini|reflex)/i,
    'EN honest disclosure must mention induction/decision-tree/reflex'
  );
  assert.match(zhDisclosure, /0[- ]?token/i, 'ZH honest disclosure must mention 0-Token');
  assert.match(
    zhDisclosure,
    /(归纳|决策树|基尼|条件反射)/,
    'ZH honest disclosure must mention deterministic induction/decision-tree/reflex'
  );
  return `modelId=${meta.modelId} runnerId=${meta.runnerId} golden=${meta.goldenCount}`;
});

// ---------------------------------------------------------------------------
// 2. Module Hygiene, LOC & CSS Scoping Gates
// ---------------------------------------------------------------------------
runTest('2.Hygiene', 'memory-reflex.js LOC < 600 & induceReflexCode body < 150', () => {
  const totalLines = countLines(kernelSrc);
  assert.ok(totalLines < 600, `memory-reflex.js has ${totalLines} lines (must be < 600)`);
  const inductorLines = extractFunctionInfo(kernelSrc, 'induceReflexCode').bodyLines;
  assert.ok(
    inductorLines < 150,
    `induceReflexCode body has ${inductorLines} lines (must be < 150)`
  );
  return `file=${totalLines} LOC, induceReflexCode=${inductorLines} LOC`;
});

runTest('2.Hygiene', 'Zero innerHTML/eval/new Function/CDN/private paths in JS & CSS', () => {
  const jsChecks = [
    ['.innerHTML', /\.\s*innerHTML\b/],
    ['outerHTML', /\.\s*outerHTML\b/],
    ['insertAdjacentHTML', /\binsertAdjacentHTML\b/],
    ['document.write', /\bdocument\s*\.\s*write\b/],
    ['eval(', /\beval\s*\(/],
    ['new Function(', /\bnew\s+Function\s*\(/],
  ];
  for (const [label, re] of jsChecks) {
    assert.ok(!re.test(kernelCode), `memory-reflex.js must not contain ${label}`);
  }
  const kernelNoSvgNs = kernelCode.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
  assert.ok(!/https?:\/\//i.test(kernelNoSvgNs), 'memory-reflex.js must not contain external http(s):// URLs');
  const usersPathRe = new RegExp('/' + 'Users' + '/');
  const volumesPathRe = new RegExp('/' + 'Volumes' + '/');
  assert.ok(!usersPathRe.test(kernelSrc), 'memory-reflex.js must not leak home absolute path');
  assert.ok(!volumesPathRe.test(kernelSrc), 'memory-reflex.js must not leak volume absolute path');

  assert.ok(!/https?:\/\//i.test(cssCode), 'pg-memory.css must not contain external http(s):// URLs');
  assert.ok(!/@import\b/i.test(cssCode), 'pg-memory.css must not contain @import');
  assert.ok(!usersPathRe.test(cssSrc), 'pg-memory.css must not leak home absolute path');
  assert.ok(!volumesPathRe.test(cssSrc), 'pg-memory.css must not leak volume absolute path');
  return `jsBytes=${Buffer.byteLength(kernelSrc, 'utf8')}, cssLines=${countLines(cssSrc)}`;
});

runTest('2.Hygiene', 'pg-memory.css strict .pgm-* scoping & borderless controls & contract classes', () => {
  const rules = parseCssRules(cssCode);
  assert.ok(rules.length > 0, 'pg-memory.css must define CSS rules');
  const leaks = [];
  for (const rule of rules) {
    for (const sel of splitSelectors(rule.selector)) {
      if (!/\.pgm-[a-z0-9-]+/i.test(sel)) {
        leaks.push(sel);
      }
      // Reject unscoped universal or bare body/html/tag resets outside .pgm-
      if (/^(?:html|body|\*|button|input|textarea|select|a|svg)\b/i.test(sel)) {
        leaks.push(sel);
      }
    }
  }
  assert.equal(leaks.length, 0, `Unscoped CSS selectors found: ${leaks.join(', ')}`);

  // Ordinary buttons, tabs, chips must be borderless & shadow-free (outside focus-visible)
  const controlRe = /\.(?:pgm-btn|pgm-btn-primary|pgm-btn-subtle|pgm-profile-btn|pgm-trace-tab|pgm-seed-chip)\b/;
  const borderViolations = [];
  for (const rule of rules) {
    if (rule.selector.includes(':focus')) continue;
    for (const sel of splitSelectors(rule.selector)) {
      if (!controlRe.test(sel)) continue;
      // Ignore child swatch rules if any
      if (/\.pgm-legend-swatch\b/.test(sel)) continue;
      const borderMatch = rule.body.match(/(?:^|;)\s*border\s*:\s*([^;]+)/i);
      if (borderMatch) {
        const val = borderMatch[1].trim().toLowerCase();
        if (val !== '0' && val !== 'none' && val !== '0px' && !/^0\s+/.test(val)) {
          borderViolations.push(`${sel} -> border: ${borderMatch[1].trim()}`);
        }
      }
      const shadowMatch = rule.body.match(/(?:^|;)\s*box-shadow\s*:\s*([^;]+)/i);
      if (shadowMatch) {
        const val = shadowMatch[1].trim().toLowerCase();
        if (val !== 'none') {
          borderViolations.push(`${sel} -> box-shadow: ${shadowMatch[1].trim()}`);
        }
      }
    }
  }
  assert.equal(
    borderViolations.length,
    0,
    `Ordinary controls must not use heavy borders/shadows: ${borderViolations.join('; ')}`
  );

  // Check opacity: 0 pre-hiding
  const opacityZero = rules.filter((r) => /(?:^|;)\s*opacity\s*:\s*0(?:\.0+)?\s*(?:;|$)/i.test(r.body));
  assert.equal(
    opacityZero.length,
    0,
    `pg-memory.css must not pre-hide content with opacity: 0 (${opacityZero.map((r) => r.selector).join(', ')})`
  );

  // Check responsive & reduced motion
  assert.match(cssCode, /@media[^{]*prefers-reduced-motion\s*:\s*reduce/i, 'Missing prefers-reduced-motion media query');
  assert.match(cssCode, /@media[^{]*max-width\s*:\s*720px/i, 'Missing 720px mobile responsive media query');

  // Check all contract classes appear in pg-memory.css
  const missing = REQUIRED_CSS_CLASSES.filter((cls) => {
    const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return !new RegExp(`${escaped}(?![a-z0-9-])`, 'i').test(cssCode);
  });
  assert.equal(missing.length, 0, `pg-memory.css missing contract classes: ${missing.join(', ')}`);

  return `${rules.length} rules, ${REQUIRED_CSS_CLASSES.length}/${REQUIRED_CSS_CLASSES.length} classes present`;
});

// ---------------------------------------------------------------------------
// 3. Three Distinct Profiles & Genuine Induction (NOT Hardcoded)
// ---------------------------------------------------------------------------
const inducedByProfile = new Map();
const tracesByProfile = new Map();

runTest('3.Profiles', 'Exports ACTIONS, 3 profiles, disjoint 4 train / 12 held-out seeds, deterministic 5x5 grids', () => {
  assert.deepEqual([...mod.ACTIONS], VALID_ACTIONS);
  const profileIds = getProfileList(mod.PROFILES);
  assert.deepEqual(profileIds, EXPECTED_PROFILES);

  for (const pid of EXPECTED_PROFILES) {
    const trainSeeds = getSeedsForProfile(mod.TRAINING_SEEDS, pid);
    const heldOutSeeds = getSeedsForProfile(mod.HELD_OUT_SEEDS, pid);
    assert.ok(Array.isArray(trainSeeds) && trainSeeds.length === 4, `${pid}: expected 4 training seeds`);
    assert.ok(Array.isArray(heldOutSeeds) && heldOutSeeds.length === 12, `${pid}: expected 12 held-out seeds`);

    const trainSet = new Set(trainSeeds);
    const heldSet = new Set(heldOutSeeds);
    assert.equal(trainSet.size, 4, `${pid}: training seeds must be unique`);
    assert.equal(heldSet.size, 12, `${pid}: held-out seeds must be unique`);
    for (const s of trainSeeds) {
      assert.ok(!heldSet.has(s), `${pid}: seed ${s} overlaps between training and held-out`);
    }

    for (const s of [...trainSeeds, ...heldOutSeeds]) {
      const g1 = mod.generateGrid(pid, s);
      const g2 = mod.generateGrid(pid, s);
      assert.deepEqual(g1, g2, `${pid} seed ${s}: generateGrid must be idempotent`);
      assert.equal(g1.profileId, pid);
      assert.equal(g1.seed, s);
      assert.equal(g1.size, 5);
      assert.ok(Array.isArray(g1.walls), `${pid}: walls must be array`);
      assert.ok(Array.isArray(g1.hazards), `${pid}: hazards must be array`);
      assert.ok(g1.start != null && g1.goal != null, `${pid}: start/goal required`);
      assert.notEqual(posToKey(g1.start), posToKey(g1.goal), `${pid}: start != goal`);
    }
  }
  return `3 profiles × (4 train + 12 disjoint held-out = 16 deterministic 5x5 grids)`;
});

runTest('3.Induction', 'induceReflexCode compiles 3 genuinely distinct readable JS policies', () => {
  // Source-level anti-cheating check inside induceReflexCode
  const inductorCode = stripJsComments(extractFunctionInfo(kernelSrc, 'induceReflexCode').headerAndBody);
  for (const pid of EXPECTED_PROFILES) {
    assert.ok(!inductorCode.includes(pid), `induceReflexCode must NOT hardcode profileId '${pid}'`);
  }
  assert.ok(!/\bprofileId\b/.test(inductorCode), 'induceReflexCode must NOT branch on profileId');

  for (const pid of EXPECTED_PROFILES) {
    const bundle = mod.getTrainingTraces(pid);
    assert.ok(bundle && Array.isArray(bundle.traces) && bundle.traces.length === 4, `${pid}: expected 4 training traces`);
    assert.ok(typeof bundle.totalTokens === 'number' && bundle.totalTokens > 0, `${pid}: totalTokens must be > 0`);
    for (const tr of bundle.traces) {
      assert.equal(tr.solved, true, `${pid} seed ${tr.seed}: BFS trace must be solved`);
      assert.ok(Array.isArray(tr.steps) && tr.steps.length > 0, `${pid}: trace steps non-empty`);
      for (const st of tr.steps) {
        assert.ok(VALID_ACTIONS.includes(st.action), `${pid}: invalid action ${st.action}`);
      }
    }
    tracesByProfile.set(pid, bundle);

    const t0 = performance.now();
    const ind = mod.induceReflexCode(bundle.traces);
    const wallMs = performance.now() - t0;
    assert.ok(wallMs < 100, `${pid}: induceReflexCode took ${wallMs.toFixed(2)}ms (expected < 100ms)`);
    assert.equal(typeof ind.code, 'string');
    assert.match(ind.code, /\bfunction\s+reflexPolicy\s*\(\s*obs\s*\)/, `${pid}: must emit function reflexPolicy(obs)`);
    const lines = countLines(ind.code);
    assert.ok(lines >= 6 && lines <= 45, `${pid}: expected compact readable policy (~8-35 lines), got ${lines}`);
    const actualBytes = Buffer.byteLength(ind.code, 'utf8');
    assert.equal(typeof ind.byteSize, 'number');
    assert.equal(ind.byteSize, actualBytes, `${pid}: byteSize mismatch (${ind.byteSize} vs ${actualBytes})`);
    assert.ok(ind.ruleCount >= 2, `${pid}: ruleCount must be >= 2, got ${ind.ruleCount}`);
    assert.ok(ind.depth >= 1 && ind.depth <= 4, `${pid}: depth must be in [1, 4], got ${ind.depth}`);
    assert.ok(ind.accuracy >= 0.7 && ind.accuracy <= 1.0, `${pid}: unexpected accuracy ${ind.accuracy}`);
    assert.ok(Array.isArray(ind.featuresUsed) && ind.featuresUsed.length >= 1, `${pid}: featuresUsed non-empty`);
    assert.equal(mod.validateUserCode(ind.code).ok, true, `${pid}: induced code must pass validateUserCode`);

    // Must parse cleanly in isolated node:vm context
    compileInVmSandbox(ind.code);
    inducedByProfile.set(pid, { ...ind, lines, wallMs });
  }

  // Pairwise distinct emitted code AND guard signatures
  for (let i = 0; i < EXPECTED_PROFILES.length; i += 1) {
    for (let j = i + 1; j < EXPECTED_PROFILES.length; j += 1) {
      const a = EXPECTED_PROFILES[i];
      const b = EXPECTED_PROFILES[j];
      const ia = inducedByProfile.get(a);
      const ib = inducedByProfile.get(b);
      assert.notEqual(ia.code.trim(), ib.code.trim(), `Profiles ${a} and ${b} emitted identical code`);
      const sigA = extractConditionSignature(ia.code);
      const sigB = extractConditionSignature(ib.code);
      assert.notEqual(sigA, sigB, `Profiles ${a} and ${b} share identical guard branches: ${sigA}`);
    }
  }
  return EXPECTED_PROFILES.map((p) => {
    const x = inducedByProfile.get(p);
    return `${p}(${x.ruleCount}r/${x.lines}L/${x.byteSize}B)`;
  }).join(', ');
});

runTest('3.Induction', 'Synthetic custom traces induce exact novel rules (proves zero hardcoded templates)', () => {
  // Rule A: blockedE -> 'W', otherwise -> 'S'
  const obsBlockedE = buildSyntheticObs({
    x: 3,
    y: 2,
    goalX: 4,
    goalY: 4,
    walls: [[4, 2]],
    hazards: [],
    switchPos: null,
    hasKey: false,
  });
  const obsOpenE = buildSyntheticObs({
    x: 1,
    y: 2,
    goalX: 4,
    goalY: 4,
    walls: [],
    hazards: [],
    switchPos: null,
    hasKey: false,
  });
  assert.equal(Boolean(mod.extractFeatures(obsBlockedE).blockedE), true, 'synthetic obsBlockedE must set blockedE=true');
  assert.equal(Boolean(mod.extractFeatures(obsOpenE).blockedE), false, 'synthetic obsOpenE must set blockedE=false');

  const tracesA = [
    { steps: Array.from({ length: 6 }, () => ({ obs: obsBlockedE, action: 'W' })) },
    { steps: Array.from({ length: 6 }, () => ({ obs: obsOpenE, action: 'S' })) },
  ];
  const indA = mod.induceReflexCode(tracesA);
  const fnA = compileInVmSandbox(indA.code);
  assert.equal(fnA(obsBlockedE), 'W', `Synthetic rule A expected 'W' when blockedE, got ${fnA(obsBlockedE)}\n${indA.code}`);
  assert.equal(fnA(obsOpenE), 'S', `Synthetic rule A expected 'S' when !blockedE, got ${fnA(obsOpenE)}\n${indA.code}`);

  // Rule B: hasKey -> 'E', !hasKey -> 'N'
  const obsKey = buildSyntheticObs({
    x: 2,
    y: 2,
    goalX: 4,
    goalY: 2,
    walls: [],
    hazards: [],
    switchPos: [0, 0],
    hasKey: true,
  });
  const obsNoKey = buildSyntheticObs({
    x: 2,
    y: 2,
    goalX: 4,
    goalY: 2,
    walls: [],
    hazards: [],
    switchPos: [0, 0],
    hasKey: false,
  });
  const tracesB = [
    { steps: Array.from({ length: 6 }, () => ({ obs: obsKey, action: 'E' })) },
    { steps: Array.from({ length: 6 }, () => ({ obs: obsNoKey, action: 'N' })) },
  ];
  const indB = mod.induceReflexCode(tracesB);
  const fnB = compileInVmSandbox(indB.code);
  assert.equal(fnB(obsKey), 'E', `Synthetic rule B expected 'E' when hasKey, got ${fnB(obsKey)}\n${indB.code}`);
  assert.equal(fnB(obsNoKey), 'N', `Synthetic rule B expected 'N' when !hasKey, got ${fnB(obsNoKey)}\n${indB.code}`);
  assert.notEqual(indA.code.trim(), indB.code.trim(), 'Synthetic rule sets A and B must emit different JS');

  return `ruleA(${indA.ruleCount}r: blockedE->W/S), ruleB(${indB.ruleCount}r: hasKey->E/N)`;
});

// ---------------------------------------------------------------------------
// 4. Held-Out 12-Seed Generalization at 0 Tokens & VM Parity with evalTree
// ---------------------------------------------------------------------------
runTest('4.HeldOut', 'All 3 profiles generalize >= 80% (10/12) on unseen seeds via VM-compiled JS at 0 tokens', () => {
  for (const pid of EXPECTED_PROFILES) {
    const ind = inducedByProfile.get(pid);
    assert.ok(ind, `${pid}: induced policy missing`);
    const heldOutSeeds = getSeedsForProfile(mod.HELD_OUT_SEEDS, pid);
    const vmFn = compileInVmSandbox(ind.code);
    const evalVm = mod.evaluatePolicyOnSeeds(pid, vmFn, heldOutSeeds);

    assert.equal(evalVm.total, 12, `${pid}: total must be 12`);
    assert.equal(evalVm.tokensUsed, 0, `${pid}: tokensUsed must be 0`);
    assert.ok(Array.isArray(evalVm.results) && evalVm.results.length === 12, `${pid}: expected 12 result rows`);
    assert.ok(
      evalVm.passRate >= 0.8 && evalVm.passCount >= 10,
      `${pid}: held-out passRate ${evalVm.passCount}/${evalVm.total} (${(evalVm.passRate * 100).toFixed(1)}%) < 80%`
    );

    let parityStatus = 'evalTree-not-exported';
    if (typeof mod.evalTree === 'function' && ind.tree) {
      const evalAst = mod.evaluatePolicyOnSeeds(pid, (obs) => mod.evalTree(ind.tree, obs), heldOutSeeds);
      assert.equal(evalAst.passCount, evalVm.passCount, `${pid}: VM vs evalTree passCount mismatch`);
      assert.equal(evalAst.passRate, evalVm.passRate, `${pid}: VM vs evalTree passRate mismatch`);
      // Verify step-by-step action parity on all training obs
      const bundle = tracesByProfile.get(pid);
      for (const tr of bundle.traces) {
        for (const st of tr.steps) {
          assert.equal(
            vmFn(st.obs),
            mod.evalTree(ind.tree, st.obs),
            `${pid} seed ${tr.seed}: VM output differs from evalTree`
          );
        }
      }
      parityStatus = 'vm===evalTree';
    }

    profileSummary.push({
      profile: pid,
      rules: ind.ruleCount,
      depth: ind.depth,
      lines: ind.lines,
      bytes: ind.byteSize,
      trainAcc: `${(ind.accuracy * 100).toFixed(1)}%`,
      heldOut: `${evalVm.passCount}/${evalVm.total} (${(evalVm.passRate * 100).toFixed(1)}%)`,
      tokens: evalVm.tokensUsed,
      parity: parityStatus,
      features: ind.featuresUsed.join(','),
    });
  }
  return profileSummary.map((s) => `${s.profile}=${s.heldOut} @0tok`).join(' | ');
});

// ---------------------------------------------------------------------------
// 5. Extreme & Malformed Input Safety
// ---------------------------------------------------------------------------
runTest('5.Safety', 'extractFeatures, VM reflexPolicy, and evalTree survive extreme/malformed inputs', () => {
  const sampleTree = inducedByProfile.get('hazard_belt')?.tree;
  const vmFn = compileInVmSandbox(inducedByProfile.get('hazard_belt').code);
  const badInputs = [
    null,
    undefined,
    {},
    NaN,
    Infinity,
    -Infinity,
    'not-an-object',
    42,
    true,
    [],
    { x: NaN, y: Infinity, goalX: -Infinity, goalY: 'x', walls: 'bad', hazards: null },
    { x: 999, y: -999, goalX: NaN, goalY: 0, walls: [null, undefined], hazards: [{}] },
    { x: 100, y: -100, goalX: -50, goalY: 50, size: 0 },
    { x: -5, y: 500, size: -5, hasKey: 'yes', switchPos: NaN },
  ];

  for (let i = 0; i < badInputs.length; i += 1) {
    const inp = badInputs[i];
    const feat = mod.extractFeatures(inp);
    assert.ok(feat && typeof feat === 'object', `extractFeatures[${i}] must return object`);
    for (const [k, v] of Object.entries(feat)) {
      if (typeof v === 'number') {
        assert.ok(Number.isFinite(v), `extractFeatures[${i}].${k} is non-finite: ${v}`);
      }
    }
    const actVm = vmFn(inp);
    assert.ok(VALID_ACTIONS.includes(actVm), `vmFn[${i}] returned invalid action: ${actVm}`);
    if (typeof mod.evalTree === 'function' && sampleTree) {
      const actTree = mod.evalTree(sampleTree, inp);
      assert.ok(VALID_ACTIONS.includes(actTree), `evalTree[${i}] returned invalid action: ${actTree}`);
    }
  }
  return `${badInputs.length} malformed inputs handled cleanly`;
});

// ---------------------------------------------------------------------------
// 6. User Code Security Guard & Sandbox Structure
// ---------------------------------------------------------------------------
runTest('6.Security', 'validateUserCode blocks forbidden APIs/globals and accepts clean policy', () => {
  const maliciousSnippets = [
    ['fetch', "function reflexPolicy(obs) { fetch('x'); return 'E'; }"],
    ['XMLHttpRequest', 'function reflexPolicy(obs) { new XMLHttpRequest(); return "E"; }'],
    ['WebSocket', 'function reflexPolicy(obs) { new WebSocket("x"); return "E"; }'],
    ['importScripts', 'function reflexPolicy(obs) { importScripts("x"); return "E"; }'],
    ['eval', 'function reflexPolicy(obs) { eval("1+1"); return "E"; }'],
    ['Function', 'function reflexPolicy(obs) { return Function("return 1")(); }'],
    ['document', 'function reflexPolicy(obs) { return document.title; }'],
    ['window', 'function reflexPolicy(obs) { return window.location; }'],
    ['globalThis', 'function reflexPolicy(obs) { return globalThis.x; }'],
    ['self', 'function reflexPolicy(obs) { return self.postMessage("x"); }'],
    ['postMessage', 'function reflexPolicy(obs) { postMessage("hi"); return "E"; }'],
    ['constructor', 'function reflexPolicy(obs) { return obs.constructor; }'],
    ['__proto__', 'function reflexPolicy(obs) { return obs.__proto__; }'],
    ['process', 'function reflexPolicy(obs) { return process.env; }'],
    ['require', 'function reflexPolicy(obs) { return require("fs"); }'],
    ['import(', 'function reflexPolicy(obs) { import("x"); return "E"; }'],
    ['Reflect', 'function reflexPolicy(obs) { return Reflect.ownKeys(obs); }'],
    ['Proxy', 'function reflexPolicy(obs) { return new Proxy({}, {}); }'],
    ['setTimeout', 'function reflexPolicy(obs) { setTimeout(() => {}, 1); return "E"; }'],
    ['setInterval', 'function reflexPolicy(obs) { setInterval(() => {}, 1); return "E"; }'],
    ['navigator', 'function reflexPolicy(obs) { return navigator.userAgent; }'],
    ['indexedDB', 'function reflexPolicy(obs) { return indexedDB; }'],
    ['caches', 'function reflexPolicy(obs) { return caches; }'],
    ['Worker', 'function reflexPolicy(obs) { return new Worker("x"); }'],
    ['SharedArrayBuffer', 'function reflexPolicy(obs) { return new SharedArrayBuffer(4); }'],
    ['Atomics', 'function reflexPolicy(obs) { return Atomics; }'],
    ['location', 'function reflexPolicy(obs) { return location.href; }'],
    ['\\u0066etch escape', 'function reflexPolicy(obs) { return \\u0066etch("x"); }'],
    ['\\u{66}etch escape', 'function reflexPolicy(obs) { return \\u{66}etch("x"); }'],
    ['\\x66etch escape', 'function reflexPolicy(obs) { return "\\x66etch"; }'],
  ];

  for (const [label, snippet] of maliciousSnippets) {
    const res = mod.validateUserCode(snippet);
    assert.equal(res && res.ok, false, `validateUserCode MUST reject ${label}`);
    assert.ok(res.reason || res.blockedToken, `Rejection for ${label} must include reason or blockedToken`);
  }

  // Invalid structural cases
  assert.equal(mod.validateUserCode('').ok, false, 'Empty code must be rejected');
  assert.equal(mod.validateUserCode(null).ok, false, 'null code must be rejected');
  assert.equal(mod.validateUserCode('const x = 1;').ok, false, 'Missing reflexPolicy function must be rejected');

  // Clean valid policies MUST be accepted
  const cleanSimple = "function reflexPolicy(obs) { return obs.goalEast ? 'E' : 'S'; }";
  const cleanRes = mod.validateUserCode(cleanSimple);
  assert.equal(cleanRes.ok, true, `Clean policy rejected unexpectedly: ${JSON.stringify(cleanRes)}`);

  const cleanMulti = [
    'function reflexPolicy(obs) {',
    '  const east = Boolean(obs && obs.goalEast);',
    '  if (east && !obs.blockedE) return "E";',
    '  if (obs && obs.goalSouth) return "S";',
    '  return "N";',
    '}',
  ].join('\n');
  assert.equal(mod.validateUserCode(cleanMulti).ok, true, 'Clean multi-line policy must be accepted');

  return `rejected ${maliciousSnippets.length} forbidden payloads + 3 malformed, accepted 2 clean policies`;
});

runTest('6.Security', 'compilePolicyInSandbox uses Blob Web Worker + terminate() + 50ms hard timeout', () => {
  assert.equal(typeof mod.compilePolicyInSandbox, 'function');
  const compileBody = stripJsComments(extractFunctionInfo(kernelSrc, 'compilePolicyInSandbox').headerAndBody);
  const helperBody = compileBody.includes('runInWorkerSandbox')
    ? stripJsComments(extractFunctionInfo(kernelSrc, 'runInWorkerSandbox').headerAndBody)
    : '';
  const body = `${compileBody}\n${helperBody}`;
  assert.match(body, /\bnew\s+Blob\s*\(/, 'Sandbox must construct Blob Worker script');
  assert.match(body, /\bnew\s+Worker\s*\(/, 'Sandbox must spawn Web Worker');
  assert.match(body, /\bURL\.createObjectURL\s*\(/, 'Sandbox must use URL.createObjectURL');
  assert.match(body, /\bURL\.revokeObjectURL\s*\(/, 'Sandbox must revoke ObjectURL on cleanup');
  assert.match(body, /\.terminate\s*\(\s*\)/, 'Sandbox must call worker.terminate()');
  assert.match(body, /timeoutMs\s*=\s*50\b|\b50\b/, 'Sandbox must enforce 50ms hard timeout default');
  const workerScriptBody = stripJsComments(extractFunctionInfo(kernelSrc, 'buildWorkerScript').headerAndBody);
  const expectedShadowed = [
    'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'navigator',
    'indexedDB', 'caches', 'Worker', 'setTimeout', 'setInterval',
    'globalThis', 'self', 'postMessage', 'location', 'Reflect',
    'Proxy', 'SharedArrayBuffer', 'Atomics', 'onmessage', 'onerror',
  ];
  assert.match(workerScriptBody, /\(function\(\$\{shadow\}\)\{/, 'buildWorkerScript must wrap user code in capability-shadowing IIFE');
  for (const tok of expectedShadowed) {
    assert.match(workerScriptBody, new RegExp(`\\b${tok}\\b`), `buildWorkerScript shadow list missing ${tok}`);
  }
  assert.match(workerScriptBody, /typeof\s+reflexPolicy\s*===\s*"function"/, 'buildWorkerScript must validate reflexPolicy type before returning');
  assert.match(workerScriptBody, /if\s*\(\s*!__policy\s*\)/, 'Worker onmessage must fail closed when __policy is null');
  return 'Blob Worker + createObjectURL/revokeObjectURL + terminate() + 50ms timeout + 20-token shadowing IIFE verified structurally';
});

await runAsyncTest('6.Security', 'Mock-Worker behavioral test: ok, onerror, policy-null, and 50ms kill-switch', async () => {
  const savedWorker = globalThis.Worker;
  const savedBlob = globalThis.Blob;
  const savedCreate = URL.createObjectURL;
  const savedRevoke = URL.revokeObjectURL;
  const cleanCode = "function reflexPolicy(obs) { return obs && obs.goalEast ? 'E' : 'S'; }";
  const obsList = [{ goalEast: 1 }, { goalEast: 0 }];

  const makeMockEnv = (behavior) => {
    const events = { terminated: 0, revoked: 0, createdUrls: [], blobTexts: [] };
    globalThis.Blob = class MockBlob {
      constructor(parts, opts) {
        this.parts = parts;
        this.type = opts?.type || '';
        events.blobTexts.push(parts.join(''));
      }
    };
    URL.createObjectURL = (blob) => {
      const url = `blob:mock-${events.createdUrls.length + 1}`;
      events.createdUrls.push({ url, blob });
      return url;
    };
    URL.revokeObjectURL = (url) => {
      if (url && String(url).startsWith('blob:mock-')) events.revoked += 1;
    };
    globalThis.Worker = class MockWorker {
      constructor() {
        this.onmessage = null;
        this.onerror = null;
      }
      postMessage() {
        behavior(this);
      }
      terminate() {
        events.terminated += 1;
      }
    };
    return events;
  };

  try {
    // (a) Normal success message
    const evOk = makeMockEnv((w) => {
      queueMicrotask(() => w.onmessage && w.onmessage({ data: { ok: true, actions: ['E', 'S'] } }));
    });
    const rOk = await mod.compilePolicyInSandbox(cleanCode, obsList, 50);
    assert.equal(rOk.ok, true, `Expected ok:true, got ${JSON.stringify(rOk)}`);
    assert.equal(rOk.rolledBack, false);
    assert.deepEqual(rOk.actions, ['E', 'S']);
    assert.equal(evOk.revoked, 1, 'ok case must call revokeObjectURL once');
    assert.equal(evOk.terminated, 1, 'ok case must call worker.terminate() on cleanup');
    assert.ok(evOk.blobTexts[0].includes('(function(fetch,XMLHttpRequest,WebSocket'), 'Blob script must contain shadowing IIFE');
    assert.ok(evOk.blobTexts[0].includes('onmessage=function'), 'Blob script must register onmessage after IIFE');

    // (b) Runtime onerror
    const evErr = makeMockEnv((w) => {
      queueMicrotask(() => w.onerror && w.onerror({ message: 'Mock boom' }));
    });
    const rErr = await mod.compilePolicyInSandbox(cleanCode, obsList, 50);
    assert.equal(rErr.ok, false);
    assert.equal(rErr.rolledBack, true);
    assert.equal(rErr.timedOut, false);
    assert.match(rErr.reason, /Mock boom/);
    assert.equal(evErr.terminated, 1, 'onerror must call terminate()');
    assert.equal(evErr.revoked, 1, 'onerror must call revokeObjectURL()');

    // (b2) Worker returns ok:false (e.g. reflexPolicy is not a function)
    const evNull = makeMockEnv((w) => {
      queueMicrotask(() => w.onmessage && w.onmessage({ data: { ok: false, reason: 'reflexPolicy is not a function.' } }));
    });
    const rNull = await mod.compilePolicyInSandbox(cleanCode, obsList, 50);
    assert.equal(rNull.ok, false);
    assert.equal(rNull.rolledBack, true);
    assert.equal(rNull.timedOut, false);
    assert.match(rNull.reason, /not a function/);
    assert.equal(evNull.terminated, 1);
    assert.equal(evNull.revoked, 1);

    // (c) Silent/hanging worker triggers 50ms kill-switch
    const evHang = makeMockEnv(() => { /* intentionally silent */ });
    const tHang = performance.now();
    const rHang = await mod.compilePolicyInSandbox(cleanCode, obsList, 50);
    const hangWallMs = performance.now() - tHang;
    assert.equal(rHang.ok, false);
    assert.equal(rHang.rolledBack, true);
    assert.equal(rHang.timedOut, true);
    assert.equal(evHang.terminated, 1, 'timeout must call worker.terminate()');
    assert.equal(evHang.revoked, 1, 'timeout must call revokeObjectURL()');
    assert.ok(hangWallMs >= 35 && hangWallMs < 350, `Expected ~50ms timeout wall clock, got ${hangWallMs.toFixed(1)}ms`);

    mockWorkerTimings = {
      okMs: Number(rOk.durationMs.toFixed(2)),
      errMs: Number(rErr.durationMs.toFixed(2)),
      nullMs: Number(rNull.durationMs.toFixed(2)),
      timeoutWallMs: Number(hangWallMs.toFixed(2)),
      timeoutReportedMs: Number(rHang.durationMs.toFixed(2)),
    };
    return `ok=${mockWorkerTimings.okMs}ms err=${mockWorkerTimings.errMs}ms nullPolicy=${mockWorkerTimings.nullMs}ms kill50ms=${mockWorkerTimings.timeoutWallMs}ms (terminated=1, revoked=1 each)`;
  } finally {
    globalThis.Worker = savedWorker;
    globalThis.Blob = savedBlob;
    URL.createObjectURL = savedCreate;
    URL.revokeObjectURL = savedRevoke;
  }
});

runTest('4.HeldOut', 'Cross-profile 3x3 specialization matrix (own >= 80% and >= mismatched)', () => {
  const matrix = {};
  for (const srcPid of EXPECTED_PROFILES) {
    const ind = inducedByProfile.get(srcPid);
    assert.ok(ind, `${srcPid}: induced policy missing`);
    const vmFn = compileInVmSandbox(ind.code);
    matrix[srcPid] = {};
    for (const dstPid of EXPECTED_PROFILES) {
      const evalRes = mod.evaluatePolicyOnSeeds(dstPid, vmFn, getSeedsForProfile(mod.HELD_OUT_SEEDS, dstPid));
      matrix[srcPid][dstPid] = {
        passCount: evalRes.passCount,
        total: evalRes.total,
        passRate: evalRes.passRate,
      };
    }
    const own = matrix[srcPid][srcPid];
    assert.ok(own.passRate >= 0.8, `${srcPid}: own-profile passRate ${(own.passRate * 100).toFixed(1)}% < 80%`);
    for (const otherPid of EXPECTED_PROFILES) {
      if (otherPid === srcPid) continue;
      const other = matrix[srcPid][otherPid];
      assert.ok(
        own.passRate >= other.passRate,
        `${srcPid} performed worse on own profile (${own.passCount}/12) than on ${otherPid} (${other.passCount}/12)`
      );
    }
  }
  specializationMatrix = matrix;
  return EXPECTED_PROFILES.map((src) => {
    const row = EXPECTED_PROFILES.map((dst) => `${matrix[src][dst].passCount}/12`).join(', ');
    return `${src}->[${row}]`;
  }).join(' | ');
});

// ---------------------------------------------------------------------------
// 7. Banned Color Gate
// ---------------------------------------------------------------------------
runTest('7.Colors', 'Zero forbidden hex colors & zero green hues (HSL 80..170) in JS & CSS', () => {
  const violations = [
    ...scanBannedColors('memory-reflex.js', kernelCode),
    ...scanBannedColors('pg-memory.css', cssCode),
  ];
  assert.equal(violations.length, 0, `Banned colors detected:\n  - ${violations.join('\n  - ')}`);
  return 'memory-reflex.js & pg-memory.css clean (0 forbidden hex, 0 green HSL)';
});

// ---------------------------------------------------------------------------
// 8. Exported mount() Smoke Check
// ---------------------------------------------------------------------------
runTest('8.Mount', 'mount() exported cleanly and Node ESM import needed zero browser globals', () => {
  assert.equal(typeof mod.mount, 'function', 'mount must be exported as a function');
  return 'mount() exported; browser DOM/Worker visual & kill-switch checks pending live browser QA';
});

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;

console.log('=== CodeModels v4 · S6 Memory-as-Code QA Report ===');
for (const r of results) {
  const tag = r.status === 'PASS' ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${r.section} :: ${r.name} (${r.ms.toFixed(1)}ms)`);
  if (r.detail) {
    console.log(`       ${r.detail.replace(/\n/g, '\n       ')}`);
  }
}

if (profileSummary.length > 0) {
  console.log('\n--- Induced Profile Summary ---');
  for (const s of profileSummary) {
    console.log(
      `  ${s.profile.padEnd(16)} rules=${s.rules} depth=${s.depth} lines=${s.lines} bytes=${s.bytes}B ` +
      `train=${s.trainAcc} heldOut=${s.heldOut} tokens=${s.tokens} parity=${s.parity} features=[${s.features}]`
    );
  }
}

if (specializationMatrix) {
  console.log('\n--- Cross-Profile 3x3 Specialization Matrix (policy row -> held-out env col) ---');
  console.log(`  ${'policy \\ env'.padEnd(17)} ${EXPECTED_PROFILES.map((p) => p.padEnd(16)).join(' ')}`);
  for (const src of EXPECTED_PROFILES) {
    const cols = EXPECTED_PROFILES.map((dst) => {
      const cell = specializationMatrix[src][dst];
      return `${cell.passCount}/${cell.total} (${Math.round(cell.passRate * 100)}%)`.padEnd(16);
    }).join(' ');
    console.log(`  ${src.padEnd(17)} ${cols}`);
  }
}

if (mockWorkerTimings) {
  console.log(
    `\n--- Mock-Worker Kill-Switch Timings ---\n` +
    `  ok=${mockWorkerTimings.okMs}ms  onerror=${mockWorkerTimings.errMs}ms  nullPolicy=${mockWorkerTimings.nullMs}ms  ` +
    `timeout50ms=${mockWorkerTimings.timeoutWallMs}ms (reported ${mockWorkerTimings.timeoutReportedMs}ms)`
  );
}

console.log(
  `\nNote: Live browser visual inspection, interactive scrubber/playback, and real Blob Web Worker 50ms infinite-loop termination are NOT covered by this Node ESM suite.`
);
console.log(`TOTAL: ${passed}/${results.length} PASS, ${failed} FAIL`);

process.exit(failed === 0 ? 0 : 1);
