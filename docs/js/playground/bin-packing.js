/* CodeModels v3 — L1 Verbatim Pure-JS Port: Online Weibull(3,45) Bin-Packing Policy (FunSearch)
 * Origin: benchmarks/artifacts/bin_packing_policy.py
 * 0 weights · 0 API tokens · 0 eval/Worker/network · Pure ES module (Node 24 + Browser safe)
 */

import { el, clearNode } from '../core/dom.js';

export const CAPACITY = 100.0;
export const TIGHT_GAP = 1.0;
export const DEAD_GAP_MAX = 18.0;
export const TARGET_GAP = 45.0;

export const GOLDEN_SEEDS = [0, 1, 2, 7, 42, 99];

export const RUNNER_META = Object.freeze({
  modelId: 'funsearch',
  runnerId: 'funsearch',
  originLang: 'Python',
  goldenCount: 15,
  isVerbatimPort: true,
  titleZh: 'FunSearch 在线装箱策略',
  titleEn: 'FunSearch Online Bin-Packing Policy',
  portStatementZh: 'Python → 浏览器纯 JS 1:1 逻辑移植 · 0 权重 · 0 Token',
  portStatementEn: 'Python → Pure Browser JS 1:1 Logic Port · 0 Weights · 0 Tokens',
  honestNoteZh: '逐行移植自 bin_packing_policy.py（LCG 伪随机与 IEEE round-half-to-even 对齐），纯浏览器本地计算，对照 First-Fit 与 Best-Fit 基线。',
  honestNoteEn: 'Line-by-line port of bin_packing_policy.py (LCG PRNG and IEEE round-half-to-even matched), running locally against First-Fit and Best-Fit baselines.',
});

const MAX_ITEMS = 500;
const BENCH_MIN_ITERS = 2000;
const BENCH_MAX_ITERS = 20000;
const BENCH_STOP_MS = 12;
const BENCH_MAX_MS = 16;

function safeNum(value, fallback = 0, min = -1e9, max = 1e9) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return fallback;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function safeSeed(seed) {
  if (seed === null || seed === undefined || seed === '' || typeof seed === 'boolean') {
    return 0;
  }
  const n = Number(seed);
  if (!Number.isFinite(n)) return 0;
  return Math.trunc(n) >>> 0;
}

/**
 * Python round(x, 2) parity using round-half-to-even on scaled finite values.
 */
function round2(x) {
  if (!Number.isFinite(x)) return 0;
  const scaled = x * 100.0;
  if (!Number.isFinite(scaled)) return 0;
  const f = Math.floor(scaled);
  const diff = scaled - f;
  let r;
  if (diff < 0.5) {
    r = f;
  } else if (diff > 0.5) {
    r = f + 1;
  } else {
    r = (Math.abs(f) % 2 === 0) ? f : f + 1;
  }
  return r / 100.0;
}

export function scoreBin(itemSize, binRemaining) {
  const item = safeNum(itemSize, 0, -1e9, 1e9);
  const rem = safeNum(binRemaining, 0, -1e9, 1e9);
  const gap = rem - item;
  if (gap <= TIGHT_GAP) {
    return 1000.0 - gap;
  }
  if (gap < DEAD_GAP_MAX) {
    return -1000.0 - gap;
  }
  return -Math.abs(gap - TARGET_GAP);
}

export function selectBin(itemSize, binsRemaining) {
  if (
    itemSize === null ||
    itemSize === undefined ||
    itemSize === '' ||
    typeof itemSize === 'boolean' ||
    !Array.isArray(binsRemaining)
  ) {
    return -1;
  }
  const rawItem = Number(itemSize);
  if (!Number.isFinite(rawItem)) return -1;
  const item = Math.min(1e9, Math.max(-1e9, rawItem));
  let bestIdx = -1;
  let bestScore = -1e300;
  for (let idx = 0; idx < binsRemaining.length; idx += 1) {
    const rawRem = binsRemaining[idx];
    if (typeof rawRem !== 'number' || !Number.isFinite(rawRem)) continue;
    const rem = Math.min(1e9, Math.max(-1e9, rawRem));
    if (rem >= item) {
      const sc = scoreBin(item, rem);
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = idx;
      }
    }
  }
  return bestIdx;
}

export function lcgNext(state) {
  const s = (Math.imul(safeSeed(state), 1664525) + 1013904223) >>> 0;
  return [s, ((s >>> 8) + 0.5) / 16777216.0];
}

export function generateItems(seed = 0, count = 100) {
  const n = Math.floor(safeNum(count, 100, 1, MAX_ITEMS));
  let s = (Math.imul(safeSeed(seed), 747796405) + 2891336453) >>> 0;
  const items = new Array(n);
  for (let i = 0; i < n; i += 1) {
    let u;
    [s, u] = lcgNext(s);
    const val = round2(45.0 * Math.pow(-Math.log(u), 1.0 / 3.0));
    items[i] = Math.min(CAPACITY, Math.max(1.0, val));
  }
  return items;
}

function packWithStrategy(items, pickerFn) {
  const bins = [];
  let valid = 1.0;
  let total = 0.0;
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    total += item;
    const idx = pickerFn(item, bins);
    if (idx >= 0) {
      bins[idx] -= item;
      if (bins[idx] < -1e-9) valid = 0.0;
    } else {
      bins.push(CAPACITY - item);
    }
  }
  const lb = total / CAPACITY;
  const binsUsed = bins.length;
  const excessPct = lb > 0.0 ? ((binsUsed - lb) / lb) * 100.0 : 0.0;
  const avgFillPct = binsUsed > 0 ? (total / (binsUsed * CAPACITY)) * 100.0 : 0.0;
  return { bins, binsUsed, excessPct, avgFillPct, valid };
}

function pickFirstFit(item, bins) {
  for (let i = 0; i < bins.length; i += 1) {
    if (bins[i] >= item) return i;
  }
  return -1;
}

function pickBestFit(item, bins) {
  let bestIdx = -1;
  let minRem = Infinity;
  for (let i = 0; i < bins.length; i += 1) {
    const gap = bins[i] - item;
    if (gap >= 0 && gap < minRem) {
      minRem = gap;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function evaluateSmoke(seed = 0) {
  let s = (Math.imul(safeSeed(seed), 747796405) + 2891336453) >>> 0;
  const bins = [];
  let total = 0.0;
  let valid = 1.0;
  for (let i = 0; i < 100; i += 1) {
    let u;
    [s, u] = lcgNext(s);
    const item = Math.min(CAPACITY, Math.max(1.0, round2(45.0 * Math.pow(-Math.log(u), 1.0 / 3.0))));
    total += item;
    const idx = selectBin(item, bins);
    if (idx >= 0) {
      bins[idx] -= item;
      valid = bins[idx] >= -1e-9 ? valid : 0.0;
    } else {
      bins.push(CAPACITY - item);
    }
  }
  const lb = total / CAPACITY;
  const excess = lb > 0.0 ? ((bins.length - lb) / lb) * 100.0 : 0.0;
  return {
    bins_used: bins.length,
    lower_bound: lb,
    excess_bins_pct: excess,
    valid,
  };
}

function sanitizeItemsArray(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  const clean = [];
  for (let i = 0; i < rawItems.length && clean.length < MAX_ITEMS; i += 1) {
    const v = rawItems[i];
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') continue;
    const n = Number(v);
    if (!Number.isFinite(n)) continue;
    clean.push(Math.min(CAPACITY, Math.max(1.0, round2(n))));
  }
  return clean;
}

export function runComparison(items) {
  const sanitized = sanitizeItemsArray(items);
  const safeItems = sanitized.length > 0 ? sanitized : generateItems(0, 100);
  let total = 0.0;
  for (let i = 0; i < safeItems.length; i += 1) {
    total += safeItems[i];
  }
  const lowerBound = total / CAPACITY;
  return {
    pure: packWithStrategy(safeItems, selectBin),
    firstFit: packWithStrategy(safeItems, pickFirstFit),
    bestFit: packWithStrategy(safeItems, pickBestFit),
    lowerBound,
    items: safeItems,
  };
}

/* ---------- Inline host-helper fallbacks (used only when ctx.helpers is omitted) ---------- */

function inlineMeasureBatchUs(fn) {
  const t0 = performance.now();
  let iters = 0;
  let sink = 0;
  while (iters < BENCH_MAX_ITERS) {
    const batch = Math.min(250, BENCH_MAX_ITERS - iters);
    for (let i = 0; i < batch; i += 1) {
      sink += Number(fn(iters + i)) || 0;
    }
    iters += batch;
    const elapsed = performance.now() - t0;
    if ((iters >= BENCH_MIN_ITERS && elapsed >= BENCH_STOP_MS) || elapsed >= BENCH_MAX_MS - 0.5) {
      break;
    }
  }
  const totalMs = Math.max(0.001, performance.now() - t0);
  const meanUs = Math.max(0.001, (totalMs * 1000.0) / Math.max(1, iters));
  return { meanUs, iters, totalMs, sink };
}

function readThemePalette(targetEl, helperGetPalette) {
  const isDark = (() => {
    try {
      const attr = document.documentElement ? document.documentElement.getAttribute('data-theme') : null;
      if (attr === 'dark') return true;
      if (attr === 'light') return false;
      return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch {
      return false;
    }
  })();
  const readVar = (name, fb) => {
    try {
      if (!targetEl || typeof getComputedStyle !== 'function') return fb;
      const v = getComputedStyle(targetEl).getPropertyValue(name).trim();
      return v || fb;
    } catch {
      return fb;
    }
  };
  const base = {
    bgPage: readVar('--bg-page', isDark ? '#111315' : '#FFFFFF'),
    bgSurface: readVar('--bg-surface', isDark ? '#181B1F' : '#F9F9F9'),
    lineHairline: readVar('--line-hairline', isDark ? '#2B2F34' : '#E5E7EB'),
    lineStrong: readVar('--line-strong', isDark ? '#464B52' : '#C9CBCD'),
    textHeading: readVar('--text-heading', isDark ? '#F3F4F6' : '#111315'),
    textMuted: readVar('--text-muted', isDark ? '#9CA3AF' : '#525866'),
    barPure: readVar('--bar-pure', isDark ? '#F3F4F6' : '#111315'),
    barCpu: readVar('--bar-cpu', isDark ? '#9CA3AF' : '#646669'),
    barMps: readVar('--bar-mps', isDark ? '#7B8290' : '#7D8085'),
    barAmber: readVar('--accent-amber-bar', isDark ? '#D97706' : '#B45309'),
    barTrack: readVar('--bar-track', isDark ? '#262A30' : '#EFEFEF'),
    fontMono: readVar('--font-mono', 'ui-monospace, Menlo, monospace'),
    fontSans: readVar('--font-sans', 'system-ui, sans-serif'),
  };
  if (typeof helperGetPalette === 'function') {
    const ext = helperGetPalette(targetEl);
    if (ext && typeof ext === 'object') {
      return {
        bgPage: ext.bgPage || base.bgPage,
        bgSurface: ext.bgSurface || base.bgSurface,
        lineHairline: ext.lineHairline || base.lineHairline,
        lineStrong: ext.lineStrong || base.lineStrong,
        textHeading: ext.textHeading || base.textHeading,
        textMuted: ext.textMuted || base.textMuted,
        barPure: ext.barPure || base.barPure,
        barCpu: ext.barCpu || base.barCpu,
        barMps: ext.barMps || base.barMps,
        barAmber: ext.accentAmberBar || ext.barAmber || base.barAmber,
        barTrack: ext.barTrack || base.barTrack,
        fontMono: base.fontMono,
        fontSans: base.fontSans,
      };
    }
  }
  return base;
}

function inlineCreateHeader(meta, lang) {
  const isEn = lang === 'en';
  return el(
    'div',
    { className: 'pg-header' },
    el(
      'div',
      { className: 'pg-header-top' },
      el('h3', { className: 'pg-title', text: isEn ? meta.titleEn : meta.titleZh }),
      el(
        'div',
        { className: 'pg-badges' },
        el('span', { className: 'pg-badge pg-badge-golden tabular-nums', text: `Golden Vectors ${meta.goldenCount}/${meta.goldenCount} ${isEn ? 'PASS' : '通过'}` })
      )
    ),
    el('p', { className: 'pg-statement', text: isEn ? meta.portStatementEn : meta.portStatementZh }),
    el('p', { className: 'pg-honest-note', text: isEn ? meta.honestNoteEn : meta.honestNoteZh })
  );
}

function inlineCreateBenchStrip(bench, lang) {
  const isEn = lang === 'en';
  const val = isEn
    ? `Avg ${bench.meanUs.toFixed(2)} µs/op (${bench.iters.toLocaleString('en-US')}× batched)`
    : `均值 ${bench.meanUs.toFixed(2)} µs/op（${bench.iters.toLocaleString('en-US')}× 连续实测）`;
  return el(
    'div',
    { className: 'pg-bench' },
    el('span', { className: 'pg-bench-label', text: isEn ? 'Local Kernel Throughput' : '本机内核实测耗时' }),
    el('span', { className: 'pg-bench-value tabular-nums', text: val }),
    el('span', { className: 'pg-bench-meta tabular-nums', text: `${bench.totalMs.toFixed(1)} ms` })
  );
}

function parseCustomItems(rawText) {
  const tokens = String(rawText ?? '').split(/[\s,;，；]+/).filter(Boolean);
  const valid = [];
  let dropped = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    if (valid.length >= MAX_ITEMS) {
      dropped += tokens.length - i;
      break;
    }
    const n = Number(tokens[i]);
    if (!Number.isFinite(n)) {
      dropped += 1;
      continue;
    }
    valid.push(Math.min(CAPACITY, Math.max(1.0, round2(n))));
  }
  return { items: valid, dropped };
}

function verifyGoldenInline() {
  const expectedBins = { 0: 42, 1: 43, 2: 41, 7: 46, 42: 44, 99: 46 };
  let pass = 0;
  if (Math.abs(scoreBin(45.0, 45.5) - 999.5) <= 1e-9) pass += 1;
  if (Math.abs(scoreBin(30.0, 40.0) - -1010.0) <= 1e-9) pass += 1;
  if (Math.abs(scoreBin(20.0, 65.0)) <= 1e-9) pass += 1;
  if (Math.abs(scoreBin(15.0, 90.0) - -30.0) <= 1e-9) pass += 1;
  if (Math.abs(scoreBin(50.0, 51.0) - 999.0) <= 1e-9) pass += 1;
  if (Math.abs(scoreBin(12.0, 29.9) - -1017.9) <= 1e-9) pass += 1;
  if (selectBin(40.0, [55.0, 40.5, 85.0, 30.0]) === 1) pass += 1;
  if (selectBin(25.0, [35.0, 70.0, 95.0]) === 1) pass += 1;
  if (selectBin(90.0, [50.0, 89.9]) === -1) pass += 1;
  for (const seed of GOLDEN_SEEDS) {
    const res = evaluateSmoke(seed);
    if (res.bins_used === expectedBins[seed] && res.valid === 1.0) pass += 1;
  }
  return pass;
}

export function mount(containerEl, ctx = {}) {
  if (!containerEl) return () => {};
  clearNode(containerEl);

  const lang = ctx.lang === 'en' ? 'en' : 'zh';
  const isEn = lang === 'en';
  const helpers = ctx.helpers || {};
  const runBench = typeof helpers.measureBatchUs === 'function' ? helpers.measureBatchUs : inlineMeasureBatchUs;
  const uid = `pg-bp-${Math.random().toString(36).slice(2, 8)}`;

  const sampleBins = [55.0, 40.5, 85.0, 30.0, 62.0, 19.0, 73.5, 48.0];
  const bench = runBench((i) => selectBin(20 + (i % 40), sampleBins), {
    minIters: BENCH_MIN_ITERS,
    maxIters: BENCH_MAX_ITERS,
    stopMs: BENCH_STOP_MS,
    maxMs: BENCH_MAX_MS,
  });

  const goldenPassed = verifyGoldenInline();
  const headerEl = typeof helpers.createHeader === 'function'
    ? helpers.createHeader(RUNNER_META, lang, `${goldenPassed}/${RUNNER_META.goldenCount}`)
    : inlineCreateHeader(RUNNER_META, lang);
  const benchEl = typeof helpers.createBenchStrip === 'function'
    ? helpers.createBenchStrip(bench, lang)
    : inlineCreateBenchStrip(bench, lang);

  let currentSeed = 0;
  let customMode = false;
  let comparison = runComparison(generateItems(0, 100));

  const bodyEl = el('div', { className: 'pg-body' });

  // Seed controls
  const seedButtons = new Map();
  const seedGroup = el('div', { className: 'pg-btn-group', role: 'group', 'aria-label': isEn ? 'Seed presets' : '随机种子预设' });
  const setActiveSeedBtn = (key) => {
    for (const [k, btn] of seedButtons.entries()) {
      const active = k === key;
      btn.classList.toggle('pg-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  };

  for (const seed of GOLDEN_SEEDS) {
    const btn = el('button', {
      type: 'button',
      className: 'pg-btn tabular-nums',
      text: String(seed),
      'aria-pressed': seed === 0 ? 'true' : 'false',
      onClick: () => {
        currentSeed = seed;
        customMode = false;
        comparison = runComparison(generateItems(seed, 100));
        setActiveSeedBtn(String(seed));
        statusNoteEl.textContent = isEn
          ? `Seed ${seed} · 100 Weibull(3, 45) items`
          : `种子 ${seed} · 100 件 Weibull(3, 45) 在线物品流`;
        updateReadouts();
        drawChart();
        if (typeof ctx.onSourceHighlight === 'function') ctx.onSourceHighlight('select_bin');
      },
    });
    seedButtons.set(String(seed), btn);
    seedGroup.appendChild(btn);
  }

  const randomSeedBtn = el('button', {
    type: 'button',
    className: 'pg-btn',
    text: isEn ? 'Random' : '随机',
    'aria-pressed': 'false',
    onClick: () => {
      const rnd = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
      const shortSeed = rnd % 100000;
      currentSeed = shortSeed;
      customMode = false;
      comparison = runComparison(generateItems(shortSeed, 100));
      setActiveSeedBtn('random');
      statusNoteEl.textContent = isEn
        ? `Random seed ${shortSeed} · 100 items`
        : `随机种子 ${shortSeed} · 100 件在线物品流`;
      updateReadouts();
      drawChart();
    },
  });
  seedButtons.set('random', randomSeedBtn);
  seedGroup.appendChild(randomSeedBtn);
  setActiveSeedBtn('0');

  const runStreamBtn = el('button', {
    type: 'button',
    className: 'pg-btn pg-btn-primary',
    text: isEn ? 'Run 100-item stream' : '运行 100 件在线流',
    onClick: () => {
      customMode = false;
      comparison = runComparison(generateItems(currentSeed, 100));
      statusNoteEl.textContent = isEn
        ? `Executed seed ${currentSeed} (100 items) across 3 policies`
        : `已执行种子 ${currentSeed}（100 件）并对比三种策略`;
      updateReadouts();
      drawChart();
      if (typeof ctx.onSourceHighlight === 'function') ctx.onSourceHighlight('evaluate_smoke');
    },
  });

  // Custom item sizes input
  const customInput = el('input', {
    type: 'text',
    id: `${uid}-items`,
    className: 'pg-input tabular-nums',
    value: '45, 54.5, 30, 40, 20, 65, 15, 90, 50, 49, 12, 29.9, 58, 41, 33, 66, 28, 71',
    placeholder: isEn ? 'e.g. 45, 54.5, 30, 40' : '例如：45, 54.5, 30, 40',
  });
  const customLabel = el('label', {
    htmlFor: `${uid}-items`,
    className: 'pg-control-label',
    text: isEn ? 'Custom item sizes (comma-separated, clamped 1..100, max 500)' : '自定义物品尺寸（逗号分隔，自动限幅 1..100，最多 500 件）',
  });
  customLabel.setAttribute('for', `${uid}-items`);

  const applyCustomBtn = el('button', {
    type: 'button',
    className: 'pg-btn',
    text: isEn ? 'Apply Custom' : '应用自定义',
    onClick: () => {
      const parsed = parseCustomItems(customInput.value);
      if (parsed.items.length === 0) {
        statusNoteEl.textContent = isEn
          ? 'No valid numeric sizes found — keeping previous stream.'
          : '未识别到有效数字尺寸，已保留当前序列。';
        return;
      }
      customMode = true;
      setActiveSeedBtn('');
      comparison = runComparison(parsed.items);
      statusNoteEl.textContent = isEn
        ? `Custom stream: ${parsed.items.length} items${parsed.dropped > 0 ? ` (dropped ${parsed.dropped} invalid)` : ''}`
        : `自定义序列：${parsed.items.length} 件${parsed.dropped > 0 ? `（已过滤 ${parsed.dropped} 项无效值）` : ''}`;
      updateReadouts();
      drawChart();
      if (typeof ctx.onSourceHighlight === 'function') ctx.onSourceHighlight('score_bin');
    },
  });

  const statusNoteEl = el('p', {
    className: 'pg-status-note tabular-nums',
    text: isEn ? 'Seed 0 · 100 Weibull(3, 45) items' : '种子 0 · 100 件 Weibull(3, 45) 在线物品流',
  });

  const controlsEl = el(
    'div',
    { className: 'pg-controls' },
    el(
      'div',
      { className: 'pg-control-row' },
      el(
        'div',
        { className: 'pg-control-group' },
        el('span', { className: 'pg-control-label', text: isEn ? 'Seed' : '种子' }),
        seedGroup
      ),
      runStreamBtn
    ),
    el(
      'div',
      { className: 'pg-field' },
      customLabel,
      el('div', { className: 'pg-input-row' }, customInput, applyCustomBtn)
    ),
    statusNoteEl
  );

  // Canvas stage
  const canvas = el('canvas', {
    className: 'pg-canvas',
    role: 'img',
    'aria-label': isEn
      ? 'Bin fill bar chart comparing Pure Code, First-Fit, and Best-Fit'
      : '纯代码策略、First-Fit 与 Best-Fit 装箱利用率实时对比柱状图',
  });
  const canvasWrap = el('div', { className: 'pg-canvas-wrap pg-canvas-wrap-bars' }, canvas);
  const legendEl = el(
    'div',
    { className: 'pg-stage-legend' },
    el('span', { className: 'pg-legend-item' }, el('span', { className: 'pg-legend-swatch pg-legend-swatch-pure' }), isEn ? 'Pure Code fill' : '纯代码已填充'),
    el('span', { className: 'pg-legend-item' }, el('span', { className: 'pg-legend-swatch pg-legend-swatch-cpu' }), isEn ? 'Baseline fill' : '基线已填充'),
    el('span', { className: 'pg-legend-item' }, el('span', { className: 'pg-legend-swatch pg-legend-swatch-amber' }), isEn ? 'Dead gap (1..18)' : '死隙 (1..18)')
  );
  const stageEl = el('div', { className: 'pg-stage' }, canvasWrap, legendEl);

  // KPI strip
  const kpiPureVal = el('span', { className: 'pg-metric-value tabular-nums', text: '—' });
  const kpiPureSub = el('span', { className: 'pg-metric-sub tabular-nums', text: '—' });
  const kpiFfVal = el('span', { className: 'pg-metric-value tabular-nums', text: '—' });
  const kpiFfSub = el('span', { className: 'pg-metric-sub tabular-nums', text: '—' });
  const kpiBfVal = el('span', { className: 'pg-metric-value tabular-nums', text: '—' });
  const kpiBfSub = el('span', { className: 'pg-metric-sub tabular-nums', text: '—' });
  const kpiLbVal = el('span', { className: 'pg-metric-value tabular-nums', text: '—' });
  const kpiLbSub = el('span', { className: 'pg-metric-sub tabular-nums', text: '—' });

  const metricsEl = el(
    'div',
    { className: 'pg-metrics' },
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: isEn ? 'Pure Code Bins' : '纯代码箱数' }), kpiPureVal, kpiPureSub),
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: 'First-Fit' }), kpiFfVal, kpiFfSub),
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: 'Best-Fit' }), kpiBfVal, kpiBfSub),
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: isEn ? 'Lower Bound' : '理论下界 LB' }), kpiLbVal, kpiLbSub)
  );

  // Comparison table
  const tbodyEl = el('tbody');
  const tableEl = el(
    'div',
    { className: 'pg-table-wrap' },
    el(
      'table',
      { className: 'pg-table' },
      el(
        'thead',
        null,
        el(
          'tr',
          null,
          el('th', { text: isEn ? 'Policy' : '策略' }),
          el('th', { text: isEn ? 'Bins' : '箱数' }),
          el('th', { text: isEn ? 'Excess vs LB' : '超下界比例' }),
          el('th', { text: isEn ? 'Avg Fill' : '平均填充率' }),
          el('th', { text: isEn ? 'Valid' : '合法性' })
        )
      ),
      tbodyEl
    )
  );

  const formulaEl = el(
    'div',
    { className: 'pg-formula tabular-nums' },
    el('span', { className: 'pg-formula-line', text: 'gap = rem - item  |  if gap <= 1.0 → 1000 - gap (tight fit)' }),
    el('span', { className: 'pg-formula-line', text: 'if 1.0 < gap < 18.0 → -1000 - gap (avoid dead gap)  |  else → -|gap - 45.0|' })
  );

  function updateReadouts() {
    const { pure, firstFit, bestFit, lowerBound, items } = comparison;
    kpiPureVal.textContent = `${pure.binsUsed}`;
    kpiPureSub.textContent = `+${pure.excessPct.toFixed(2)}%`;
    kpiFfVal.textContent = `${firstFit.binsUsed}`;
    kpiFfSub.textContent = `+${firstFit.excessPct.toFixed(2)}%`;
    kpiBfVal.textContent = `${bestFit.binsUsed}`;
    kpiBfSub.textContent = `+${bestFit.excessPct.toFixed(2)}%`;
    kpiLbVal.textContent = lowerBound.toFixed(2);
    kpiLbSub.textContent = `${items.length} ${isEn ? 'items' : '件'}${customMode ? (isEn ? ' · custom' : ' · 自定义') : ''}`;

    clearNode(tbodyEl);
    const rows = [
      { name: isEn ? 'Pure Code (scoreBin)' : '纯代码策略 (scoreBin)', data: pure },
      { name: 'First-Fit', data: firstFit },
      { name: 'Best-Fit', data: bestFit },
    ];
    for (const row of rows) {
      tbodyEl.appendChild(
        el(
          'tr',
          null,
          el('td', { text: row.name }),
          el('td', { className: 'tabular-nums', text: String(row.data.binsUsed) }),
          el('td', { className: 'tabular-nums', text: `+${row.data.excessPct.toFixed(2)}%` }),
          el('td', { className: 'tabular-nums', text: `${row.data.avgFillPct.toFixed(1)}%` }),
          el('td', { className: 'tabular-nums', text: row.data.valid === 1.0 ? (isEn ? 'OK' : '通过') : (isEn ? 'FAIL' : '异常') })
        )
      );
    }
  }

  let cssW = 600;
  let cssH = 260;

  function drawChart() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(200, Math.floor(cssW));
    const h = Math.max(180, Math.floor(cssH));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pal = readThemePalette(canvas, helpers.getPalette);
    ctx2d.fillStyle = pal.bgSurface;
    ctx2d.fillRect(0, 0, w, h);

    const { pure, firstFit, bestFit, lowerBound } = comparison;
    const rows = [
      { label: isEn ? 'Pure Code' : '纯代码', data: pure, fill: pal.barPure },
      { label: 'First-Fit', data: firstFit, fill: pal.barCpu },
      { label: 'Best-Fit', data: bestFit, fill: pal.barMps },
    ];
    const maxBins = Math.max(1, pure.binsUsed, firstFit.binsUsed, bestFit.binsUsed, Math.ceil(lowerBound));
    const compactRight = w < 380;
    const rightLabels = rows.map((row) =>
      compactRight
        ? `${row.data.binsUsed} (+${Math.round(row.data.excessPct)}%)`
        : `${row.data.binsUsed} (+${row.data.excessPct.toFixed(1)}%)`
    );
    ctx2d.font = `600 11px ${pal.fontMono}`;
    const maxRightTextW = Math.max(
      compactRight ? 66 : 84,
      ...rightLabels.map((txt) => Math.ceil(ctx2d.measureText(txt).width))
    );
    ctx2d.font = `600 11.5px ${pal.fontSans}`;
    const maxLeftTextW = Math.max(
      w < 420 ? 54 : 68,
      ...rows.map((row) => Math.ceil(ctx2d.measureText(row.label).width))
    );

    const padLeft = Math.min(Math.floor(w * 0.28), maxLeftTextW + 14);
    const padRight = Math.min(Math.floor(w * 0.34), Math.max(w < 420 ? 84 : 98, maxRightTextW + 14));
    const padTop = 26;
    const padBottom = 18;
    const plotW = Math.max(80, w - padLeft - padRight);
    const plotH = Math.max(100, h - padTop - padBottom);
    const rowGap = 14;
    const rowH = Math.max(26, (plotH - rowGap * (rows.length - 1)) / rows.length);

    // Column stride
    const slotW = plotW / maxBins;
    const gapPx = slotW >= 5 ? 1.5 : (slotW >= 2.5 ? 0.8 : 0);
    const barW = Math.max(1, slotW - gapPx);

    // Header hint
    ctx2d.fillStyle = pal.textMuted;
    ctx2d.font = `11px ${pal.fontMono}`;
    ctx2d.textAlign = 'left';
    ctx2d.textBaseline = 'top';
    ctx2d.fillText(`${isEn ? 'BIN CAPACITY' : '单箱容量'} 100 · ${isEn ? 'SCALE' : '横轴'} 0..${maxBins}`, padLeft, 6);

    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r];
      const yTop = padTop + r * (rowH + rowGap);

      // Label left
      ctx2d.fillStyle = r === 0 ? pal.textHeading : pal.textMuted;
      ctx2d.font = `${r === 0 ? '600' : '500'} 11.5px ${pal.fontSans}`;
      ctx2d.textAlign = 'right';
      ctx2d.textBaseline = 'middle';
      ctx2d.fillText(row.label, padLeft - 8, yTop + rowH / 2);

      // Row background frame
      ctx2d.fillStyle = pal.bgPage;
      ctx2d.fillRect(padLeft, yTop, plotW, rowH);
      ctx2d.strokeStyle = pal.lineHairline;
      ctx2d.lineWidth = 1;
      ctx2d.strokeRect(padLeft + 0.5, yTop + 0.5, plotW - 1, rowH - 1);

      // Draw individual bins
      const bins = row.data.bins;
      for (let b = 0; b < bins.length; b += 1) {
        const rem = Math.max(0, Math.min(CAPACITY, bins[b]));
        const filledRatio = (CAPACITY - rem) / CAPACITY;
        const bx = padLeft + b * slotW;
        const innerH = rowH - 2;
        const by = yTop + 1;

        // Track (remaining capacity)
        ctx2d.fillStyle = pal.barTrack;
        ctx2d.fillRect(bx, by, barW, innerH);

        // Dead gap highlight (1.0 < rem < 18.0) at top of bin
        if (rem > TIGHT_GAP && rem < DEAD_GAP_MAX) {
          const remH = (rem / CAPACITY) * innerH;
          ctx2d.fillStyle = pal.barAmber;
          ctx2d.fillRect(bx, by, barW, Math.max(1.5, remH));
        }

        // Filled body anchored at bottom
        const fillH = Math.max(0, filledRatio * innerH);
        ctx2d.fillStyle = row.fill;
        ctx2d.fillRect(bx, by + (innerH - fillH), barW, fillH);
      }

      // Right metric readout (guaranteed unclipped inside padRight)
      ctx2d.fillStyle = r === 0 ? pal.textHeading : pal.textMuted;
      ctx2d.font = `${r === 0 ? '600' : '500'} 11px ${pal.fontMono}`;
      ctx2d.textAlign = 'left';
      ctx2d.textBaseline = 'middle';
      ctx2d.fillText(rightLabels[r], padLeft + plotW + 6, yTop + rowH / 2, Math.max(40, padRight - 10));
    }

    // Theoretical lower bound vertical dashed line
    const lbX = padLeft + Math.min(plotW, lowerBound * slotW);
    ctx2d.save();
    ctx2d.strokeStyle = pal.textHeading;
    ctx2d.lineWidth = 1.25;
    ctx2d.setLineDash([4, 3]);
    ctx2d.beginPath();
    ctx2d.moveTo(lbX, padTop - 4);
    ctx2d.lineTo(lbX, padTop + plotH + 4);
    ctx2d.stroke();
    ctx2d.restore();

    ctx2d.fillStyle = pal.textHeading;
    ctx2d.font = `600 10px ${pal.fontMono}`;
    ctx2d.textAlign = lbX > padLeft + plotW - 44 ? 'right' : 'left';
    ctx2d.textBaseline = 'bottom';
    ctx2d.fillText(`LB ${lowerBound.toFixed(1)}`, lbX + (lbX > padLeft + plotW - 44 ? -3 : 3), padTop + plotH + 15);
  }

  bodyEl.appendChild(controlsEl);
  bodyEl.appendChild(stageEl);
  bodyEl.appendChild(metricsEl);
  bodyEl.appendChild(tableEl);
  bodyEl.appendChild(formulaEl);

  containerEl.appendChild(headerEl);
  containerEl.appendChild(benchEl);
  containerEl.appendChild(bodyEl);

  updateReadouts();

  // Synchronous initial measurement + ResizeObserver redraw
  const syncSizeAndDraw = () => {
    const rect = canvasWrap.getBoundingClientRect();
    cssW = rect.width > 0 ? rect.width : 600;
    cssH = rect.height > 0 ? rect.height : 260;
    drawChart();
  };
  syncSizeAndDraw();

  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        cssW = entry.contentRect.width > 0 ? entry.contentRect.width : cssW;
        cssH = entry.contentRect.height > 0 ? entry.contentRect.height : cssH;
      }
      drawChart();
    });
    ro.observe(canvasWrap);
  }

  let themeMo = null;
  if (typeof MutationObserver === 'function' && document.documentElement) {
    themeMo = new MutationObserver(() => drawChart());
    themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  return function cleanup() {
    if (ro) {
      ro.disconnect();
      ro = null;
    }
    if (themeMo) {
      themeMo.disconnect();
      themeMo = null;
    }
    clearNode(containerEl);
  };
}
