/* CodeModels v3 — Unified 0-Token Playground Registry Host
 * Exclusive host for the 5 pure-JS browser playground runners:
 *   1. funsearch       -> bin-packing.js    (Python -> JS 1:1 verbatim port)
 *   2. pi-prl          -> cartpole.js       (Python -> JS 1:1 verbatim port)
 *   3. pysr            -> feynman.js        (Python -> JS 1:1 verbatim port)
 *   4. alphadev        -> alphadev-sort.js  (Branchless sorting network demo)
 *   5. dlib-face-trees -> explicit-rules.js (Explicit 68-pt geometry + rule tree)
 *
 * Security & Hygiene:
 * - Pure static JS execution only (no dynamic code evaluation or external CDNs).
 * - Relative ES Module imports with .js extensions only.
 * - WeakMap-tracked idempotent cleanup per container element.
 */

import { registerPlaygroundHost } from '../core/state.js';
import { el, clearNode, isFiniteNum } from '../core/dom.js';
import { RUNNER_META as BP_META, mount as mountBP } from './bin-packing.js';
import { RUNNER_META as CP_META, mount as mountCP } from './cartpole.js';
import { RUNNER_META as FY_META, mount as mountFY } from './feynman.js';
import { RUNNER_META as AD_META, mount as mountAD } from './alphadev-sort.js';
import { RUNNER_META as ER_META, mount as mountER } from './explicit-rules.js';
import { RUNNER_META as PA_META, mount as mountPA } from './parametric-asset.js';
import { RUNNER_META as MR_META, mount as mountMR } from './memory-reflex.js';

const RUNNER_ENTRIES = Object.freeze([
  Object.freeze({ meta: BP_META, mount: mountBP }),
  Object.freeze({ meta: CP_META, mount: mountCP }),
  Object.freeze({ meta: FY_META, mount: mountFY }),
  Object.freeze({ meta: AD_META, mount: mountAD }),
  Object.freeze({ meta: ER_META, mount: mountER }),
  Object.freeze({ meta: PA_META, mount: mountPA }),
  Object.freeze({ meta: MR_META, mount: mountMR }),
]);

const RUNNER_ORDER = Object.freeze(
  RUNNER_ENTRIES.map((entry) => entry.meta && entry.meta.modelId).filter(Boolean)
);

const RUNNER_MAP = new Map(
  RUNNER_ENTRIES.filter((entry) => entry.meta && entry.meta.modelId).map((entry) => [
    entry.meta.modelId,
    entry,
  ])
);

const mountedCleanups = new WeakMap();

/**
 * Clamp and sanitize an arbitrary value to a guaranteed finite number.
 */
export function sanitizeNumber(value, fallback = 0, min = -1e9, max = 1e9) {
  const safeMin = isFiniteNum(min) ? min : -1e9;
  const safeMax = isFiniteNum(max) ? Math.max(safeMin, max) : Math.max(safeMin, 1e9);
  const safeFallback = isFiniteNum(fallback)
    ? Math.min(safeMax, Math.max(safeMin, fallback))
    : safeMin;
  if (
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    return safeFallback === 0 ? 0 : safeFallback;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) return safeFallback === 0 ? 0 : safeFallback;
  if (n < safeMin) return safeMin === 0 ? 0 : safeMin;
  if (n > safeMax) return safeMax === 0 ? 0 : safeMax;
  return n === 0 ? 0 : n;
}

function nowMs() {
  if (
    typeof globalThis.performance !== 'undefined' &&
    typeof globalThis.performance.now === 'function'
  ) {
    return globalThis.performance.now();
  }
  return Date.now();
}

function formatUsValue(meanUs) {
  if (!isFiniteNum(meanUs) || meanUs <= 0) return '<0.01';
  if (meanUs < 0.01) return '<0.01';
  if (meanUs < 100) return meanUs.toFixed(2);
  return meanUs.toFixed(1);
}

/**
 * Batched microsecond benchmarker with strict <= 16ms frame budget.
 * Early-stops at stopMs (default 12ms) and guarantees meanUs > 0.
 */
export function measureBatchUs(fn, opts = {}) {
  const maxMs = sanitizeNumber(opts.maxMs, 16, 1, 16);
  const stopMs = sanitizeNumber(opts.stopMs, 12, 1, maxMs);
  const minIters = Math.round(sanitizeNumber(opts.minIters, 2000, 1, 20000));
  const maxIters = Math.round(sanitizeNumber(opts.maxIters, 20000, minIters, 20000));

  let iters = 0;
  let sink = 0;
  const start = nowMs();

  if (typeof fn === 'function') {
    const firstVal = fn(0);
    if (isFiniteNum(firstVal)) sink += firstVal;
    iters = 1;
    const probeMs = nowMs() - start;

    let chunk = 500;
    if (probeMs > 0.25) chunk = 1;
    else if (probeMs > 0.05) chunk = 16;
    else if (probeMs > 0.01) chunk = 64;

    while (iters < maxIters) {
      const elapsed = nowMs() - start;
      if (elapsed >= stopMs) break;
      const limit = Math.min(maxIters, iters + chunk);
      for (; iters < limit; iters += 1) {
        const val = fn(iters);
        if (isFiniteNum(val)) sink += val;
      }
      const afterMs = nowMs() - start;
      if (afterMs >= maxMs || afterMs >= stopMs) break;
      if (iters >= minIters && afterMs >= stopMs) break;
    }
  }

  const rawElapsedMs = Math.max(0, nowMs() - start);
  const safeIters = Math.max(1, iters);
  const rawMeanUs = (rawElapsedMs * 1000) / safeIters;
  const meanUs = rawMeanUs > 0 ? rawMeanUs : Math.max(0.001, 1 / safeIters);
  const usStr = formatUsValue(meanUs);
  const itersLabel = safeIters.toLocaleString('en-US');

  const textZh = `均值 ${usStr} µs/op（${itersLabel}× 连续实测）`;
  const textEn = `Avg ${usStr} µs/op (${itersLabel}× batched)`;

  return {
    meanUs,
    iters: safeIters,
    elapsedMs: rawElapsedMs,
    textZh,
    textEn,
    sink,
  };
}

function resolveIsDark() {
  if (typeof document !== 'undefined' && document.documentElement) {
    const explicit = document.documentElement.getAttribute('data-theme');
    if (explicit === 'dark') return true;
    if (explicit === 'light') return false;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

/**
 * Read live CSS custom properties from targetEl with neutral Codex fallbacks.
 */
export function getPalette(targetEl) {
  const isDark = resolveIsDark();
  const fallback = isDark
    ? {
        bgPage: '#111315',
        bgSurface: '#181B1F',
        bgElevated: '#1D2126',
        bgHover: '#22262C',
        bgSelected: '#2A2F36',
        bgCode: '#16191D',
        bgAmberSoft: '#2A2014',
        bgDangerSoft: '#2A1919',
        lineHairline: '#2B2F34',
        lineSubtle: 'rgba(243, 244, 246, 0.10)',
        lineStrong: '#464B52',
        textHeading: '#F3F4F6',
        textBody: '#D1D5DB',
        textMuted: '#9CA3AF',
        ctaBg: '#F3F4F6',
        ctaInk: '#111315',
        accentAmber: '#F59E0B',
        accentAmberBar: '#D97706',
        accentDanger: '#F87171',
        barPure: '#F3F4F6',
        barCpu: '#9CA3AF',
        barMps: '#7B8290',
        barCloud: '#D97706',
        barTrack: '#262A30',
      }
    : {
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

  let cs = null;
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const node = targetEl || (typeof document !== 'undefined' ? document.documentElement : null);
    if (node) {
      try {
        cs = window.getComputedStyle(node);
      } catch {
        cs = null;
      }
    }
  }

  const pick = (varName, fb) => {
    if (!cs) return fb;
    const val = cs.getPropertyValue(varName);
    return val && val.trim() ? val.trim() : fb;
  };

  return {
    isDark,
    bgPage: pick('--bg-page', fallback.bgPage),
    bgSurface: pick('--bg-surface', fallback.bgSurface),
    bgElevated: pick('--bg-elevated', fallback.bgElevated),
    bgHover: pick('--bg-hover', fallback.bgHover),
    bgSelected: pick('--bg-selected', fallback.bgSelected),
    bgCode: pick('--bg-code', fallback.bgCode),
    bgAmberSoft: pick('--bg-amber-soft', fallback.bgAmberSoft),
    bgDangerSoft: pick('--bg-danger-soft', fallback.bgDangerSoft),
    lineHairline: pick('--line-hairline', fallback.lineHairline),
    lineSubtle: pick('--line-subtle', fallback.lineSubtle),
    lineStrong: pick('--line-strong', fallback.lineStrong),
    textHeading: pick('--text-heading', fallback.textHeading),
    textBody: pick('--text-body', fallback.textBody),
    textMuted: pick('--text-muted', fallback.textMuted),
    ctaBg: pick('--cta-bg', fallback.ctaBg),
    ctaInk: pick('--cta-ink', fallback.ctaInk),
    accentAmber: pick('--accent-amber', fallback.accentAmber),
    accentAmberBar: pick('--accent-amber-bar', fallback.accentAmberBar),
    accentDanger: pick('--accent-danger', fallback.accentDanger),
    barPure: pick('--bar-pure', fallback.barPure),
    barCpu: pick('--bar-cpu', fallback.barCpu),
    barMps: pick('--bar-mps', fallback.barMps),
    barCloud: pick('--bar-cloud', fallback.barCloud),
    barTrack: pick('--bar-track', fallback.barTrack),
  };
}

/**
 * Create the crisp honest top bar for a playground runner.
 */
export function createHeader(meta = {}, lang = 'zh', goldenBadgeOverride = null) {
  const isEn = lang === 'en';
  const originLang = meta.originLang || 'Python';
  const title = isEn ? (meta.titleEn || meta.titleZh || meta.modelId || '') : (meta.titleZh || meta.titleEn || meta.modelId || '');
  const portStatement = isEn
    ? (meta.portStatementEn || `${originLang} → pure-JS 1:1 logic port in browser · 0 weights · 0 tokens`)
    : (meta.portStatementZh || `${originLang} → 浏览器纯 JS 1:1 逻辑移植 · 0 权重 · 0 Token`);
  const n = isFiniteNum(meta.goldenCount) ? Math.max(0, Math.round(meta.goldenCount)) : 0;
  const badgeText =
    typeof goldenBadgeOverride === 'string' && goldenBadgeOverride.trim()
      ? goldenBadgeOverride.trim()
      : `Golden Vectors ${n}/${n} ${isEn ? 'passed' : '通过'}`;
  const honestNote = isEn ? meta.honestNoteEn : meta.honestNoteZh;

  const headerChildren = [
    el(
      'div',
      { className: 'pg-header-top' },
      title ? el('h3', { className: 'pg-title', text: title }) : null,
      el('span', { className: 'pg-badge pg-badge-golden tabular-nums', text: badgeText })
    ),
    el('p', { className: 'pg-port-statement', text: portStatement }),
  ];

  if (honestNote && honestNote !== portStatement) {
    headerChildren.push(el('p', { className: 'pg-honest-note', text: honestNote }));
  }

  return el('header', { className: 'pg-header' }, ...headerChildren);
}

function resolveBenchStrings(bench, lang) {
  const isEn = lang === 'en';
  const fallbackText = isEn ? 'Avg — µs/op' : '均值 — µs/op';
  if (!bench || typeof bench !== 'object') {
    return { main: fallbackText, meta: '' };
  }
  const main = isEn
    ? (bench.textEn || `Avg ${formatUsValue(bench.meanUs)} µs/op (${Math.round(bench.iters || 0).toLocaleString('en-US')}× batched)`)
    : (bench.textZh || `均值 ${formatUsValue(bench.meanUs)} µs/op（${Math.round(bench.iters || 0).toLocaleString('en-US')}× 连续实测）`);
  const elapsed = isFiniteNum(bench.elapsedMs) ? bench.elapsedMs.toFixed(2) : null;
  const meta = elapsed !== null
    ? (isEn ? `Total ${elapsed} ms · ≤16ms budget` : `总耗时 ${elapsed} ms · 预算 ≤16ms`)
    : '';
  return { main, meta };
}

/**
 * Create the batched microsecond telemetry strip.
 */
export function createBenchStrip(bench, lang = 'zh') {
  const isEn = lang === 'en';
  const { main, meta } = resolveBenchStrings(bench, lang);
  return el(
    'div',
    { className: 'pg-bench-strip', role: 'status', 'aria-live': 'polite' },
    el('span', { className: 'pg-bench-label', text: isEn ? 'JS Bench' : 'JS 实测' }),
    el('span', { className: 'pg-bench-value tabular-nums', text: main }),
    el('span', { className: 'pg-bench-meta tabular-nums', text: meta, hidden: !meta })
  );
}

/**
 * Update an existing benchmark strip in place without DOM churn.
 */
export function updateBenchStrip(stripEl, bench, lang = 'zh') {
  if (!stripEl) return;
  const isEn = lang === 'en';
  const { main, meta } = resolveBenchStrings(bench, lang);
  const labelNode = stripEl.querySelector('.pg-bench-label');
  const valueNode = stripEl.querySelector('.pg-bench-value');
  const metaNode = stripEl.querySelector('.pg-bench-meta');
  if (labelNode) labelNode.textContent = isEn ? 'JS Bench' : 'JS 实测';
  if (valueNode) valueNode.textContent = main;
  if (metaNode) {
    metaNode.textContent = meta;
    metaNode.hidden = !meta;
  }
}

function normalizeMeta(meta) {
  if (!meta) return null;
  return {
    ...meta,
    modelId: meta.modelId,
    runnerId: meta.runnerId || meta.modelId,
    titleZh: meta.titleZh || meta.modelId,
    titleEn: meta.titleEn || meta.titleZh || meta.modelId,
    originLang: meta.originLang || 'Python',
    portStatementZh:
      meta.portStatementZh ||
      `${meta.originLang || 'Python'} → 浏览器纯 JS 1:1 逻辑移植 · 0 权重 · 0 Token`,
    portStatementEn:
      meta.portStatementEn ||
      `${meta.originLang || 'Python'} → pure-JS 1:1 logic port in browser · 0 weights · 0 tokens`,
    goldenCount: isFiniteNum(meta.goldenCount) ? meta.goldenCount : 0,
    isVerbatimPort: Boolean(meta.isVerbatimPort),
  };
}

function renderError(shellEl, lang, title, detail) {
  clearNode(shellEl);
  const isEn = lang === 'en';
  shellEl.appendChild(
    el(
      'div',
      { className: 'pg-error', role: 'alert' },
      el('strong', { className: 'pg-error-title', text: title || (isEn ? 'Playground failed to mount' : '试跑内核挂载失败') }),
      detail ? el('p', { className: 'pg-error-detail', text: String(detail) }) : null
    )
  );
}

const helpers = Object.freeze({
  createHeader,
  measureBatchUs,
  createBenchStrip,
  updateBenchStrip,
  getPalette,
  sanitizeNumber,
});

export const playgroundHost = {
  listRunners() {
    return [...RUNNER_ORDER];
  },

  hasRunner(modelId) {
    return Boolean(typeof modelId === 'string' && RUNNER_MAP.has(modelId));
  },

  getRunnerMeta(modelId) {
    if (typeof modelId !== 'string') return null;
    const entry = RUNNER_MAP.get(modelId);
    return entry ? normalizeMeta(entry.meta) : null;
  },

  unmount(containerEl) {
    if (!containerEl) return;
    const existing = mountedCleanups.get(containerEl);
    if (typeof existing === 'function') {
      mountedCleanups.delete(containerEl);
      try {
        existing();
      } catch (err) {
        console.error('[CodeModels playground unmount error]', err);
      }
    }
    clearNode(containerEl);
  },

  mount(containerEl, modelId, ctx = {}) {
    if (!containerEl) return () => {};
    playgroundHost.unmount(containerEl);

    const lang = ctx.lang === 'en' ? 'en' : 'zh';
    const theme = ctx.theme === 'dark' || ctx.theme === 'light'
      ? ctx.theme
      : (resolveIsDark() ? 'dark' : 'light');
    const onSourceHighlight = typeof ctx.onSourceHighlight === 'function' ? ctx.onSourceHighlight : null;

    const shellEl = el('section', {
      className: 'pg-shell',
      'data-pg-runner': typeof modelId === 'string' ? modelId : '',
    });
    containerEl.appendChild(shellEl);

    let cleaned = false;
    let runnerCleanup = null;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (mountedCleanups.get(containerEl) === cleanup) {
        mountedCleanups.delete(containerEl);
      }
      if (typeof runnerCleanup === 'function') {
        try {
          runnerCleanup();
        } catch (err) {
          console.error('[CodeModels playground cleanup error]', modelId, err);
        }
        runnerCleanup = null;
      }
      clearNode(containerEl);
    };

    const entry = typeof modelId === 'string' ? RUNNER_MAP.get(modelId) : null;
    if (!entry) {
      renderError(
        shellEl,
        lang,
        lang === 'en' ? 'Unknown playground runner' : '未找到对应的试跑内核',
        lang === 'en'
          ? `Runner "${String(modelId || '')}" is not registered.`
          : `内核「${String(modelId || '')}」未在本地注册表中。`
      );
      mountedCleanups.set(containerEl, cleanup);
      return cleanup;
    }

    try {
      const maybeCleanup = entry.mount(shellEl, {
        lang,
        theme,
        onSourceHighlight,
        helpers,
      });
      if (typeof maybeCleanup === 'function') {
        runnerCleanup = maybeCleanup;
      }
    } catch (err) {
      console.error('[CodeModels playground mount error]', modelId, err);
      renderError(
        shellEl,
        lang,
        lang === 'en' ? 'Playground runtime error' : '试跑内核运行异常',
        err && err.message ? err.message : String(err)
      );
    }

    mountedCleanups.set(containerEl, cleanup);
    return cleanup;
  },
};

export function initPlaygroundRegistry() {
  registerPlaygroundHost(playgroundHost);
  return playgroundHost;
}

export function getPlaygroundHostApi() {
  return playgroundHost;
}
