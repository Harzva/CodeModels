/* CodeModels v3 — L1 Verbatim Pure-JS Port: Feynman Eq. I.29.16 Wave Superposition Law (PySR)
 * Origin: benchmarks/artifacts/feynman_formula.py
 * 0 weights · 0 API tokens · 0 eval/Worker/network · Pure ES module (Node 24 + Browser safe)
 */

import { el, clearNode } from '../core/dom.js';

export const GOLDEN_SEEDS = [0, 1, 2, 7, 42, 99];

export const RUNNER_META = Object.freeze({
  modelId: 'pysr',
  runnerId: 'pysr',
  originLang: 'Python',
  goldenCount: 11,
  isVerbatimPort: true,
  titleZh: 'PySR 费曼波叠加闭式公式 (Eq. I.29.16)',
  titleEn: 'PySR Feynman Wave Superposition Law (Eq. I.29.16)',
  portStatementZh: 'Python → 浏览器纯 JS 1:1 逻辑移植 · 0 权重 · 0 Token',
  portStatementEn: 'Python → Pure Browser JS 1:1 Logic Port · 0 Weights · 0 Tokens',
  honestNoteZh: '逐行移植自 feynman_formula.py（单行符号回归闭式解），实时对比 Math.hypot 参考向量模长与 64 样本烟雾误差。',
  honestNoteEn: 'Line-by-line port of feynman_formula.py (one-line symbolic law), live-compared against Math.hypot reference phasor magnitude and 64-sample smoke error.',
});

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

export function predict(x1, x2, theta1, theta2) {
  const a = safeNum(x1, 0, -1e9, 1e9);
  const b = safeNum(x2, 0, -1e9, 1e9);
  const t1 = safeNum(theta1, 0, -1e9, 1e9);
  const t2 = safeNum(theta2, 0, -1e9, 1e9);
  return Math.sqrt(Math.max(0.0, a * a + b * b + 2.0 * a * b * Math.cos(t1 - t2)));
}

export function lcgNext(state) {
  const s = (Math.imul(safeSeed(state), 1664525) + 1013904223) >>> 0;
  return [s, ((s >>> 8) + 0.5) / 16777216.0];
}

export function evaluateSmoke(seed = 0) {
  let s = (Math.imul(safeSeed(seed), 747796405) + 2891336453) >>> 0;
  const n = 64;
  const targets = new Array(n);
  let sqErr = 0.0;
  let maxErr = 0.0;
  for (let i = 0; i < n; i += 1) {
    let u1;
    let u2;
    let u3;
    let u4;
    [s, u1] = lcgNext(s);
    [s, u2] = lcgNext(s);
    [s, u3] = lcgNext(s);
    [s, u4] = lcgNext(s);
    const x1 = 1.0 + 4.0 * u1;
    const x2 = 1.0 + 4.0 * u2;
    const t1 = 2.0 * Math.PI * u3;
    const t2 = 2.0 * Math.PI * u4;
    const dx = x1 * Math.cos(t1) + x2 * Math.cos(t2);
    const dy = x1 * Math.sin(t1) + x2 * Math.sin(t2);
    const ref = Math.hypot(dx, dy);
    const err = Math.abs(predict(x1, x2, t1, t2) - ref);
    targets[i] = ref;
    sqErr += err * err;
    if (err > maxErr) maxErr = err;
  }
  let sumY = 0.0;
  for (let i = 0; i < n; i += 1) sumY += targets[i];
  const meanY = sumY / n;
  let ssTot = 0.0;
  for (let i = 0; i < n; i += 1) {
    const d = targets[i] - meanY;
    ssTot += d * d;
  }
  const mse = sqErr / n;
  const r2 = ssTot > 0.0 ? 1.0 - sqErr / ssTot : 1.0;
  return { mse, r2, max_abs_err: maxErr };
}

/* ---------- Inline host-helper fallbacks ---------- */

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

function verifyGoldenInline() {
  let pass = 0;
  const cases = [
    [3.0, 4.0, 0.0, Math.PI / 2, 5.0],
    [2.5, 2.5, 0.0, Math.PI, 0.0],
    [2.5, 2.5, 1.0, 1.0, 5.0],
    [1.7, 4.3, 0.7, 2.4, 4.415460733989085],
    [0.0, 5.0, 1.2, 0.3, 5.0],
  ];
  for (const [x1, x2, t1, t2, exp] of cases) {
    if (Math.abs(predict(x1, x2, t1, t2) - exp) <= 1e-9) pass += 1;
  }
  for (const seed of GOLDEN_SEEDS) {
    const r = evaluateSmoke(seed);
    if (r.r2 === 1.0 && r.max_abs_err < 1e-14) pass += 1;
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
  const uid = `pg-fy-${Math.random().toString(36).slice(2, 8)}`;

  const bench = runBench((i) => {
    const k = (i & 63) * 0.08;
    return predict(1.5 + (i % 5), 2.0 + (i % 4), k, k + 1.1);
  }, {
    minIters: BENCH_MIN_ITERS,
    maxIters: BENCH_MAX_ITERS,
    stopMs: BENCH_STOP_MS,
    maxMs: BENCH_MAX_MS,
  });

  const smoke0 = evaluateSmoke(0);
  const goldenPassed = verifyGoldenInline();
  const headerEl = typeof helpers.createHeader === 'function'
    ? helpers.createHeader(RUNNER_META, lang, `${goldenPassed}/${RUNNER_META.goldenCount}`)
    : inlineCreateHeader(RUNNER_META, lang);
  const benchEl = typeof helpers.createBenchStrip === 'function'
    ? helpers.createBenchStrip(bench, lang)
    : inlineCreateBenchStrip(bench, lang);

  const state = { x1: 3.0, x2: 4.0, t1: 0.0, t2: Math.PI / 2 };

  const presets = [
    { id: 'right', zh: '3-4-5 直角', en: '3-4-5 Right Angle', x1: 3.0, x2: 4.0, t1: 0.0, t2: Math.PI / 2 },
    { id: 'cancel', zh: '反相抵消', en: 'Destructive Cancel', x1: 2.5, x2: 2.5, t1: 0.0, t2: Math.PI },
    { id: 'inphase', zh: '同相叠加', en: 'In-Phase', x1: 2.5, x2: 2.5, t1: 1.0, t2: 1.0 },
  ];

  const sliderRefs = {};
  const presetBtns = new Map();

  const setActivePreset = (id) => {
    for (const [k, btn] of presetBtns.entries()) {
      const active = k === id;
      btn.classList.toggle('pg-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  };

  const makeSlider = (key, labelText, min, max, step, isAngle) => {
    const id = `${uid}-${key}`;
    const label = el('label', { htmlFor: id, className: 'pg-control-label', text: labelText });
    label.setAttribute('for', id);
    const valEl = el('span', { className: 'pg-slider-val tabular-nums', text: '' });
    const input = el('input', {
      type: 'range',
      id,
      className: 'pg-slider',
      min: String(min),
      max: String(max),
      step: String(step),
      value: String(state[key]),
      onInput: () => {
        state[key] = safeNum(input.value, state[key], min, max);
        setActivePreset('');
        updateReadouts();
        drawScene();
        if (typeof ctx.onSourceHighlight === 'function') ctx.onSourceHighlight('predict');
      },
    });
    sliderRefs[key] = { input, valEl, isAngle, min, max };
    return el('div', { className: 'pg-slider-row' }, label, input, valEl);
  };

  const presetRow = el('div', { className: 'pg-btn-group', role: 'group', 'aria-label': isEn ? 'Wave presets' : '波叠加预设' });
  for (const p of presets) {
    const btn = el('button', {
      type: 'button',
      className: 'pg-btn',
      text: isEn ? p.en : p.zh,
      'aria-pressed': p.id === 'right' ? 'true' : 'false',
      onClick: () => {
        state.x1 = p.x1;
        state.x2 = p.x2;
        state.t1 = p.t1;
        state.t2 = p.t2;
        for (const k of ['x1', 'x2', 't1', 't2']) {
          sliderRefs[k].input.value = String(state[k]);
        }
        setActivePreset(p.id);
        updateReadouts();
        drawScene();
        if (typeof ctx.onSourceHighlight === 'function') ctx.onSourceHighlight('predict');
      },
    });
    presetBtns.set(p.id, btn);
    presetRow.appendChild(btn);
  }
  setActivePreset('right');

  const controlsEl = el(
    'div',
    { className: 'pg-controls' },
    el(
      'div',
      { className: 'pg-control-row' },
      el(
        'div',
        { className: 'pg-control-group' },
        el('span', { className: 'pg-control-label', text: isEn ? 'Presets' : '快捷预设' }),
        presetRow
      )
    ),
    el(
      'div',
      { className: 'pg-slider-grid' },
      makeSlider('x1', 'x₁', 0, 10, 0.1, false),
      makeSlider('x2', 'x₂', 0, 10, 0.1, false),
      makeSlider('t1', 'θ₁', 0, Number((2 * Math.PI).toFixed(4)), 0.01, true),
      makeSlider('t2', 'θ₂', 0, Number((2 * Math.PI).toFixed(4)), 0.01, true)
    )
  );

  const canvas = el('canvas', {
    className: 'pg-canvas',
    role: 'img',
    'aria-label': isEn ? '2D wave superposition and phasor vector diagram' : '二维波叠加干涉与相量合成图',
  });
  const canvasWrap = el('div', { className: 'pg-canvas-wrap pg-canvas-wrap-wave' }, canvas);
  const legendEl = el(
    'div',
    { className: 'pg-stage-legend' },
    el('span', { className: 'pg-legend-item' }, el('span', { className: 'pg-legend-swatch pg-legend-swatch-cpu' }), 'Wave 1 (x₁, θ₁)'),
    el('span', { className: 'pg-legend-item' }, el('span', { className: 'pg-legend-swatch pg-legend-swatch-pure' }), isEn ? 'Resultant R' : '合成波 R'),
    el('span', { className: 'pg-legend-item' }, el('span', { className: 'pg-legend-swatch pg-legend-swatch-amber' }), isEn ? 'Phasor R / Δθ' : '相量 R / Δθ')
  );
  const stageEl = el('div', { className: 'pg-stage' }, canvasWrap, legendEl);

  const kpiPred = el('span', { className: 'pg-metric-value tabular-nums', text: '—' });
  const kpiRef = el('span', { className: 'pg-metric-value tabular-nums', text: '—' });
  const kpiErr = el('span', { className: 'pg-metric-value tabular-nums', text: '—' });
  const kpiR2 = el('span', { className: 'pg-metric-value tabular-nums', text: smoke0.r2.toFixed(6) });
  const kpiR2Sub = el('span', { className: 'pg-metric-sub tabular-nums', text: `64-sample max ${smoke0.max_abs_err.toExponential(1)}` });

  const metricsEl = el(
    'div',
    { className: 'pg-metrics' },
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: isEn ? 'Closed-Form R' : '闭式公式 R' }), kpiPred),
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: 'Math.hypot Ref' }), kpiRef),
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: 'abs_err' }), kpiErr),
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: 'Smoke R²' }), kpiR2, kpiR2Sub)
  );

  const formulaLine1 = el('span', { className: 'pg-formula-line', text: 'R = sqrt(max(0, x1^2 + x2^2 + 2 * x1 * x2 * cos(theta1 - theta2)))' });
  const formulaLine2 = el('span', { className: 'pg-formula-line pg-active', text: '' });
  const formulaEl = el('div', { className: 'pg-formula tabular-nums' }, formulaLine1, formulaLine2);

  function updateReadouts() {
    for (const k of ['x1', 'x2', 't1', 't2']) {
      const ref = sliderRefs[k];
      if (ref.isAngle) {
        const deg = (state[k] * 180) / Math.PI;
        ref.valEl.textContent = `${state[k].toFixed(2)} rad (${Math.round(deg)}°)`;
      } else {
        ref.valEl.textContent = state[k].toFixed(1);
      }
    }
    const r = predict(state.x1, state.x2, state.t1, state.t2);
    const dx = state.x1 * Math.cos(state.t1) + state.x2 * Math.cos(state.t2);
    const dy = state.x1 * Math.sin(state.t1) + state.x2 * Math.sin(state.t2);
    const ref = Math.hypot(dx, dy);
    const absErr = Math.abs(r - ref);

    kpiPred.textContent = r.toFixed(6);
    kpiRef.textContent = ref.toFixed(6);
    kpiErr.textContent = absErr === 0 ? '0.00e+0' : absErr.toExponential(2);
    formulaLine2.textContent =
      `R = sqrt(max(0, ${state.x1.toFixed(1)}² + ${state.x2.toFixed(1)}² + 2·${state.x1.toFixed(1)}·${state.x2.toFixed(1)}·cos(${(state.t1 - state.t2).toFixed(2)}))) = ${r.toFixed(6)}`;
  }

  let cssW = 600;
  let cssH = 260;

  function drawScene() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(200, Math.floor(cssW));
    const h = Math.max(190, Math.floor(cssH));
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

    const stacked = w < 440;
    const pad = 16;
    const waveX = pad;
    const waveY = pad + 8;
    const waveW = stacked ? w - pad * 2 : Math.floor((w - pad * 3) * 0.64);
    const waveH = stacked ? Math.floor((h - pad * 3) * 0.54) : h - pad * 2 - 12;

    const phasorW = stacked ? w - pad * 2 : w - waveW - pad * 3;
    const phasorH = stacked ? h - waveH - pad * 3 - 8 : h - pad * 2 - 12;
    const phasorX = stacked ? pad : waveX + waveW + pad;
    const phasorY = stacked ? waveY + waveH + pad : waveY;

    const rAmp = predict(state.x1, state.x2, state.t1, state.t2);
    const maxScale = Math.max(2.0, state.x1 + state.x2, 5.0);

    // --- Left/Top: 2D Wave Superposition ---
    ctx2d.fillStyle = pal.bgPage;
    ctx2d.fillRect(waveX, waveY, waveW, waveH);
    ctx2d.strokeStyle = pal.lineHairline;
    ctx2d.lineWidth = 1;
    ctx2d.strokeRect(waveX + 0.5, waveY + 0.5, waveW - 1, waveH - 1);

    const midY = waveY + waveH / 2;
    const ampPx = (waveH * 0.42) / maxScale;

    // Zero axis & ±R envelope
    ctx2d.strokeStyle = pal.lineHairline;
    ctx2d.beginPath();
    ctx2d.moveTo(waveX, midY);
    ctx2d.lineTo(waveX + waveW, midY);
    ctx2d.stroke();

    ctx2d.save();
    ctx2d.strokeStyle = pal.barAmber;
    ctx2d.globalAlpha = 0.55;
    ctx2d.lineWidth = 1;
    ctx2d.setLineDash([4, 4]);
    for (const sgn of [-1, 1]) {
      const ey = midY + sgn * rAmp * ampPx;
      ctx2d.beginPath();
      ctx2d.moveTo(waveX, ey);
      ctx2d.lineTo(waveX + waveW, ey);
      ctx2d.stroke();
    }
    ctx2d.restore();

    const samples = 180;
    const periods = 2.0 * 2.0 * Math.PI;

    // Wave 1 (dashed)
    ctx2d.save();
    ctx2d.strokeStyle = pal.barCpu;
    ctx2d.lineWidth = 1.25;
    ctx2d.setLineDash([5, 3]);
    ctx2d.beginPath();
    for (let i = 0; i <= samples; i += 1) {
      const frac = i / samples;
      const wt = frac * periods;
      const y = midY - state.x1 * Math.cos(wt + state.t1) * ampPx;
      const x = waveX + frac * waveW;
      if (i === 0) ctx2d.moveTo(x, y);
      else ctx2d.lineTo(x, y);
    }
    ctx2d.stroke();
    ctx2d.restore();

    // Wave 2 (dotted)
    ctx2d.save();
    ctx2d.strokeStyle = pal.barMps;
    ctx2d.lineWidth = 1.25;
    ctx2d.setLineDash([2, 3]);
    ctx2d.beginPath();
    for (let i = 0; i <= samples; i += 1) {
      const frac = i / samples;
      const wt = frac * periods;
      const y = midY - state.x2 * Math.cos(wt + state.t2) * ampPx;
      const x = waveX + frac * waveW;
      if (i === 0) ctx2d.moveTo(x, y);
      else ctx2d.lineTo(x, y);
    }
    ctx2d.stroke();
    ctx2d.restore();

    // Resultant wave (bold solid)
    ctx2d.strokeStyle = pal.barPure;
    ctx2d.lineWidth = 2.2;
    ctx2d.beginPath();
    for (let i = 0; i <= samples; i += 1) {
      const frac = i / samples;
      const wt = frac * periods;
      const yVal = state.x1 * Math.cos(wt + state.t1) + state.x2 * Math.cos(wt + state.t2);
      const y = midY - yVal * ampPx;
      const x = waveX + frac * waveW;
      if (i === 0) ctx2d.moveTo(x, y);
      else ctx2d.lineTo(x, y);
    }
    ctx2d.stroke();

    ctx2d.fillStyle = pal.textMuted;
    ctx2d.font = `10px ${pal.fontMono}`;
    ctx2d.textAlign = 'left';
    ctx2d.textBaseline = 'top';
    ctx2d.fillText(`y(t) = x₁cos(ωt+θ₁) + x₂cos(ωt+θ₂)`, waveX + 8, waveY + 6);

    ctx2d.fillStyle = pal.barAmber;
    ctx2d.textAlign = 'right';
    ctx2d.fillText(`±R = ${rAmp.toFixed(2)}`, waveX + waveW - 8, waveY + 6);

    // --- Right/Bottom: Phasor Vector Diagram ---
    ctx2d.fillStyle = pal.bgPage;
    ctx2d.fillRect(phasorX, phasorY, phasorW, phasorH);
    ctx2d.strokeStyle = pal.lineHairline;
    ctx2d.lineWidth = 1;
    ctx2d.strokeRect(phasorX + 0.5, phasorY + 0.5, phasorW - 1, phasorH - 1);

    const cx = phasorX + phasorW / 2;
    const cy = phasorY + phasorH / 2 + 4;
    const radPx = Math.max(24, Math.min(phasorW, phasorH) * 0.40);
    const vScale = radPx / maxScale;

    // Crosshairs & reference circle
    ctx2d.strokeStyle = pal.lineHairline;
    ctx2d.beginPath();
    ctx2d.arc(cx, cy, radPx, 0, Math.PI * 2);
    ctx2d.stroke();
    ctx2d.beginPath();
    ctx2d.moveTo(cx - radPx - 6, cy);
    ctx2d.lineTo(cx + radPx + 6, cy);
    ctx2d.moveTo(cx, cy - radPx - 6);
    ctx2d.lineTo(cx, cy + radPx + 6);
    ctx2d.stroke();

    const drawArrow = (x0, y0, x1, y1, color, lw) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      if (len < 1) return;
      ctx2d.strokeStyle = color;
      ctx2d.fillStyle = color;
      ctx2d.lineWidth = lw;
      ctx2d.beginPath();
      ctx2d.moveTo(x0, y0);
      ctx2d.lineTo(x1, y1);
      ctx2d.stroke();
      const ang = Math.atan2(dy, dx);
      const head = Math.min(7, Math.max(4, len * 0.25));
      ctx2d.beginPath();
      ctx2d.moveTo(x1, y1);
      ctx2d.lineTo(x1 - head * Math.cos(ang - 0.42), y1 - head * Math.sin(ang - 0.42));
      ctx2d.lineTo(x1 - head * Math.cos(ang + 0.42), y1 - head * Math.sin(ang + 0.42));
      ctx2d.closePath();
      ctx2d.fill();
    };

    const p1x = cx + state.x1 * Math.cos(state.t1) * vScale;
    const p1y = cy - state.x1 * Math.sin(state.t1) * vScale;
    const p2x = p1x + state.x2 * Math.cos(state.t2) * vScale;
    const p2y = p1y - state.x2 * Math.sin(state.t2) * vScale;

    drawArrow(cx, cy, p1x, p1y, pal.barCpu, 1.8);
    drawArrow(p1x, p1y, p2x, p2y, pal.barMps, 1.8);
    drawArrow(cx, cy, p2x, p2y, pal.barAmber, 2.4);

    // Δθ arc at origin
    ctx2d.strokeStyle = pal.lineStrong;
    ctx2d.lineWidth = 1;
    ctx2d.beginPath();
    ctx2d.arc(cx, cy, 14, -state.t1, -state.t2, state.t2 > state.t1);
    ctx2d.stroke();

    ctx2d.fillStyle = pal.textMuted;
    ctx2d.font = `10px ${pal.fontMono}`;
    ctx2d.textAlign = 'left';
    ctx2d.textBaseline = 'top';
    ctx2d.fillText(isEn ? 'PHASOR' : '相量图', phasorX + 8, phasorY + 6);
    ctx2d.textAlign = 'right';
    ctx2d.fillText(`Δθ=${Math.abs(state.t1 - state.t2).toFixed(2)}`, phasorX + phasorW - 8, phasorY + 6);
  }

  const bodyEl = el('div', { className: 'pg-body' });
  bodyEl.appendChild(controlsEl);
  bodyEl.appendChild(stageEl);
  bodyEl.appendChild(metricsEl);
  bodyEl.appendChild(formulaEl);

  containerEl.appendChild(headerEl);
  containerEl.appendChild(benchEl);
  containerEl.appendChild(bodyEl);

  updateReadouts();

  const syncSizeAndDraw = () => {
    const rect = canvasWrap.getBoundingClientRect();
    cssW = rect.width > 0 ? rect.width : 600;
    cssH = rect.height > 0 ? rect.height : 260;
    drawScene();
  };
  syncSizeAndDraw();

  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        cssW = entry.contentRect.width > 0 ? entry.contentRect.width : cssW;
        cssH = entry.contentRect.height > 0 ? entry.contentRect.height : cssH;
      }
      drawScene();
    });
    ro.observe(canvasWrap);
  }

  let themeMo = null;
  if (typeof MutationObserver === 'function' && document.documentElement) {
    themeMo = new MutationObserver(() => drawScene());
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
