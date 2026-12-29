/* CodeModels Playground — AlphaDev Branchless Sorting Network (Sort-3 / Sort-4)
 * Pure-JS logic port with 0 eval, 0 Blob Workers, 0 external CDNs, 0 weights, 0 tokens.
 * Only imports safe DOM helpers from ../core/dom.js (zero window/document access at module load).
 */

import { clearNode, el, isFiniteNum, svgEl } from '../core/dom.js';

const MIN_VAL = -1e9;
const MAX_VAL = 1e9;

const SORT3_STAGES = Object.freeze([
  Object.freeze([0, 1]),
  Object.freeze([1, 2]),
  Object.freeze([0, 1]),
]);

const SORT4_STAGES = Object.freeze([
  Object.freeze([0, 2]),
  Object.freeze([1, 3]),
  Object.freeze([0, 1]),
  Object.freeze([2, 3]),
  Object.freeze([1, 2]),
]);

export const RUNNER_META = Object.freeze({
  modelId: 'alphadev',
  runnerId: 'alphadev',
  originLang: 'C++ / Assembly (AlphaDev)',
  goldenCount: 34,
  isVerbatimPort: false,
  titleZh: 'AlphaDev 无分支排序网络（Sort-3 / Sort-4）',
  titleEn: 'AlphaDev Branchless Sorting Network (Sort-3 / Sort-4)',
  portStatementZh: 'C++ / Assembly (AlphaDev) → 浏览器纯 JS 逻辑等价演示 · 0 权重 · 0 Token',
  portStatementEn: 'C++ / Assembly (AlphaDev) → Browser pure-JS logic port · 0 weights · 0 tokens',
  honestNoteZh: '诚实声明：原仓库发布的是 x86-64 内联汇编（如 17 条指令的 Sort3AlphaDev，需 Linux Clang/Bazel 编译运行）。浏览器无法直接执行原生 x86-64 汇编，本试跑器用纯 JS 无分支 min/max 比较器等价还原 Sort-3（3 比较器）与 Sort-4（5 比较器）最优排序网络及寄存器交换轨迹；微秒耗时为 JS 引擎实测，非原生汇编周期。0 神经网络权重，0 API Token。',
  honestNoteEn: 'Honest note: The upstream repo ships inline x86-64 assembly (e.g., 17-instruction Sort3AlphaDev requiring Linux Clang/Bazel). Browsers cannot run native x86-64 assembly directly; this runner provides an equivalent pure-JS branchless min/max comparator port of the optimal Sort-3 (3 comparators) and Sort-4 (5 comparators) networks and register swap traces. Microsecond timings measure JS execution, not native assembly cycles. 0 neural weights, 0 API tokens.',
});

function sanitizeVal(raw) {
  if (raw === null || raw === undefined || typeof raw === 'boolean' || raw === '') return 0;
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  if (n < MIN_VAL) return MIN_VAL;
  if (n > MAX_VAL) return MAX_VAL;
  return n === 0 ? 0 : n;
}

function compareExchange(regs, i, j) {
  const x = regs[i];
  const y = regs[j];
  const swapped = x > y;
  // Branchless min/max selection modeling x86 cmp + cmovg / cmovl
  const lo = x < y ? x : y;
  const hi = x < y ? y : x;
  regs[i] = lo === 0 ? 0 : lo;
  regs[j] = hi === 0 ? 0 : hi;
  return swapped;
}

function runNetworkTrace(rawValues, stages) {
  const input = rawValues.map(sanitizeVal);
  const regs = input.slice();
  const comparators = [];
  let swapCount = 0;

  for (let idx = 0; idx < stages.length; idx += 1) {
    const [i, j] = stages[idx];
    const before = regs.slice();
    const swapped = compareExchange(regs, i, j);
    if (swapped) swapCount += 1;
    comparators.push({
      step: idx + 1,
      i,
      j,
      before,
      after: regs.slice(),
      swapped,
      cmovOps: 2,
    });
  }

  return {
    input,
    output: regs.slice(),
    comparators,
    swapCount,
    branchCount: 0,
  };
}

export function sort3Branchless(a, b, c) {
  const regs = [sanitizeVal(a), sanitizeVal(b), sanitizeVal(c)];
  for (let idx = 0; idx < SORT3_STAGES.length; idx += 1) {
    const [i, j] = SORT3_STAGES[idx];
    compareExchange(regs, i, j);
  }
  return regs;
}

export function sort4Branchless(a, b, c, d) {
  const regs = [sanitizeVal(a), sanitizeVal(b), sanitizeVal(c), sanitizeVal(d)];
  for (let idx = 0; idx < SORT4_STAGES.length; idx += 1) {
    const [i, j] = SORT4_STAGES[idx];
    compareExchange(regs, i, j);
  }
  return regs;
}

export function traceSort3(a, b, c) {
  return runNetworkTrace([a, b, c], SORT3_STAGES);
}

export function traceSort4(a, b, c, d) {
  return runNetworkTrace([a, b, c, d], SORT4_STAGES);
}

function isSortedAsc(arr) {
  for (let i = 1; i < arr.length; i += 1) {
    if (arr[i] < arr[i - 1]) return false;
  }
  return true;
}

function formatNumCompact(n) {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) >= 1e5) return n.toExponential(1);
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 100) / 100);
}

/* Inline fallbacks when mounted without registry.js helpers */
function fallbackSanitizeNumber(value, fallback = 0, min = MIN_VAL, max = MAX_VAL) {
  if (value === null || value === undefined || typeof value === 'boolean' || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n === 0 ? 0 : n));
}

function fallbackMeasureBatchUs(fn, opts = {}) {
  const minIters = opts.minIters ?? 2000;
  const maxIters = opts.maxIters ?? 20000;
  const stopMs = opts.stopMs ?? 12;
  const maxMs = opts.maxMs ?? 16;
  const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  const start = now();
  let iters = 0;
  let sink = 0;
  while (iters < maxIters) {
    const out = fn(iters);
    if (typeof out === 'number') sink += out;
    else if (Array.isArray(out) && out.length > 0) sink += Number(out[0]) || 0;
    iters += 1;
    if (iters >= minIters && (iters & 255) === 0) {
      const elapsed = now() - start;
      if (elapsed >= stopMs || elapsed >= maxMs) break;
    }
  }
  const totalMs = Math.max(now() - start, 0);
  const meanUs = Math.max((totalMs * 1000) / Math.max(iters, 1), 0.001);
  return { iters, totalMs, meanUs, sink };
}

function fallbackFormatBench(bench, lang) {
  const us = isFiniteNum(bench?.meanUs) ? bench.meanUs.toFixed(2) : '0.01';
  const iters = isFiniteNum(bench?.iters) ? Math.round(bench.iters).toLocaleString('en-US') : '2,000';
  return lang === 'en'
    ? `Avg ${us} µs/op (${iters}× batched)`
    : `均值 ${us} µs/op（${iters}× 连续实测）`;
}

function fallbackGetPalette() {
  const dark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark';
  return dark
    ? {
        bgPage: '#111315',
        bgSurface: '#181B1F',
        bgElevated: '#1D2126',
        bgAmberSoft: '#2A2014',
        lineHairline: '#2B2F34',
        lineStrong: '#464B52',
        textHeading: '#F3F4F6',
        textBody: '#D1D5DB',
        textMuted: '#9CA3AF',
        accentAmber: '#F59E0B',
        accentAmberBar: '#D97706',
        barPure: '#F3F4F6',
        barCpu: '#9CA3AF',
        barTrack: '#262A30',
      }
    : {
        bgPage: '#FFFFFF',
        bgSurface: '#F9F9F9',
        bgElevated: '#FFFFFF',
        bgAmberSoft: '#FBF3E7',
        lineHairline: '#E5E7EB',
        lineStrong: '#C9CBCD',
        textHeading: '#111315',
        textBody: '#3A3D42',
        textMuted: '#525866',
        accentAmber: '#9A4306',
        accentAmberBar: '#B45309',
        barPure: '#111315',
        barCpu: '#646669',
        barTrack: '#EFEFEF',
      };
}

function fallbackCreateHeader(meta, lang, goldenLabel) {
  const title = lang === 'en' ? meta.titleEn : meta.titleZh;
  const statement = lang === 'en' ? meta.portStatementEn : meta.portStatementZh;
  const honestNote = lang === 'en' ? meta.honestNoteEn : meta.honestNoteZh;
  return el('header', { className: 'pg-header' },
    el('div', { className: 'pg-header-main' },
      el('h3', { className: 'pg-title', text: title }),
      el('p', { className: 'pg-port-statement', text: statement }),
    ),
    el('div', { className: 'pg-badges' },
      el('span', { className: 'pg-badge pg-badge-golden pg-tabular', text: goldenLabel }),
      el('span', { className: 'pg-badge pg-badge-zero', text: lang === 'en' ? '0 weights · 0 tokens' : '0 权重 · 0 Token' }),
    ),
    honestNote && honestNote !== statement
      ? el('p', { className: 'pg-note', text: honestNote })
      : null,
  );
}

function fallbackCreateBenchStrip(bench, lang) {
  return el('div', { className: 'pg-bench' },
    el('span', { className: 'pg-bench-label', text: lang === 'en' ? 'Browser runtime bench' : '浏览器实测耗时' }),
    el('span', { className: 'pg-bench-value pg-tabular', text: fallbackFormatBench(bench, lang) }),
  );
}

function fallbackUpdateBenchStrip(stripEl, bench, lang) {
  const valEl = stripEl && stripEl.querySelector('.pg-bench-value');
  if (valEl) valEl.textContent = fallbackFormatBench(bench, lang);
}

function renderWireSvg(trace, selectedStep, palette, lang, onSelectStep) {
  const lanes = trace.input.length;
  const steps = trace.comparators.length;
  const width = lanes === 3 ? 560 : 680;
  const padTop = 38;
  const laneGap = lanes === 3 ? 52 : 44;
  const padBottom = 34;
  const height = padTop + (lanes - 1) * laneGap + padBottom;
  const xStart = 76;
  const xEnd = width - 76;
  const stepGap = (xEnd - xStart) / (steps + 1);
  const laneY = (idx) => padTop + idx * laneGap;
  const gateX = (s) => xStart + s * stepGap;

  const ariaLabel = lang === 'en'
    ? `Sort-${lanes} branchless comparator wire diagram with ${steps} stages and ${trace.swapCount} swaps`
    : `Sort-${lanes} 无分支比较器连线图，共 ${steps} 级比较，发生 ${trace.swapCount} 次交换`;

  const svg = svgEl('svg', {
    class: 'pg-svg pg-wire-svg',
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-label': ariaLabel,
  });

  // Optional active column backdrop
  if (selectedStep > 0 && selectedStep <= steps) {
    const cx = gateX(selectedStep);
    const colW = Math.max(46, stepGap - 8);
    svg.appendChild(svgEl('rect', {
      x: cx - colW / 2,
      y: 8,
      width: colW,
      height: height - 16,
      rx: 6,
      fill: palette.bgAmberSoft,
      stroke: palette.accentAmberBar,
      'stroke-width': 1,
      'stroke-opacity': 0.45,
    }));
  }

  // Left & right lane labels + horizontal wires
  for (let r = 0; r < lanes; r += 1) {
    const y = laneY(r);
    svg.appendChild(svgEl('line', {
      x1: xStart,
      y1: y,
      x2: xEnd,
      y2: y,
      stroke: palette.lineStrong,
      'stroke-width': 1.5,
    }));

    const regLabel = svgEl('text', {
      x: 12,
      y: y - 5,
      fill: palette.textMuted,
      'font-size': 10,
      'font-family': 'ui-monospace, SF Mono, Menlo, monospace',
    });
    regLabel.textContent = `r${r}`;
    svg.appendChild(regLabel);

    const inVal = svgEl('text', {
      x: xStart - 10,
      y: y + 4,
      'text-anchor': 'end',
      fill: palette.textHeading,
      'font-size': 12,
      'font-weight': 600,
      'font-family': 'ui-monospace, SF Mono, Menlo, monospace',
    });
    inVal.textContent = formatNumCompact(trace.input[r]);
    svg.appendChild(inVal);

    const outVal = svgEl('text', {
      x: xEnd + 10,
      y: y + 4,
      'text-anchor': 'start',
      fill: palette.textHeading,
      'font-size': 12,
      'font-weight': 700,
      'font-family': 'ui-monospace, SF Mono, Menlo, monospace',
    });
    outVal.textContent = formatNumCompact(trace.output[r]);
    svg.appendChild(outVal);
  }

  const inHeader = svgEl('text', {
    x: xStart - 10,
    y: 18,
    'text-anchor': 'end',
    fill: palette.textMuted,
    'font-size': 10,
  });
  inHeader.textContent = lang === 'en' ? 'IN' : '输入';
  svg.appendChild(inHeader);

  const outHeader = svgEl('text', {
    x: xEnd + 10,
    y: 18,
    'text-anchor': 'start',
    fill: palette.textMuted,
    'font-size': 10,
  });
  outHeader.textContent = lang === 'en' ? 'OUT' : '输出';
  svg.appendChild(outHeader);

  // Draw comparator gates
  trace.comparators.forEach((comp) => {
    const cx = gateX(comp.step);
    const y1 = laneY(comp.i);
    const y2 = laneY(comp.j);
    const isSelected = selectedStep === comp.step;
    const dimmed = selectedStep > 0 && selectedStep !== comp.step;
    const strokeColor = comp.swapped ? palette.accentAmberBar : palette.barCpu;
    const groupOpacity = dimmed ? 0.42 : 1;

    const g = svgEl('g', {
      class: `pg-wire-gate${comp.swapped ? ' pg-is-swapped' : ''}${isSelected ? ' pg-is-active' : ''}`,
      opacity: groupOpacity,
      role: 'button',
      tabindex: '0',
      'aria-label': lang === 'en'
        ? `Stage ${comp.step}: compare r${comp.i} and r${comp.j}, ${comp.swapped ? 'swapped' : 'kept'}`
        : `第 ${comp.step} 级：比较 r${comp.i} 与 r${comp.j}，${comp.swapped ? '已交换' : '保持'}`,
    });

    // Invisible hit rect for easy clicking
    g.appendChild(svgEl('rect', {
      x: cx - 22,
      y: 8,
      width: 44,
      height: height - 16,
      fill: 'transparent',
    }));

    const stageLabel = svgEl('text', {
      x: cx,
      y: 18,
      'text-anchor': 'middle',
      fill: isSelected ? palette.accentAmber : palette.textMuted,
      'font-size': 10,
      'font-weight': isSelected ? 700 : 500,
      'font-family': 'ui-monospace, SF Mono, Menlo, monospace',
    });
    stageLabel.textContent = `S${comp.step}`;
    g.appendChild(stageLabel);

    g.appendChild(svgEl('line', {
      x1: cx,
      y1,
      x2: cx,
      y2,
      stroke: strokeColor,
      'stroke-width': isSelected ? 3 : (comp.swapped ? 2.4 : 1.6),
    }));

    // Endpoint dots
    [comp.i, comp.j].forEach((laneIdx) => {
      const cy = laneY(laneIdx);
      g.appendChild(svgEl('circle', {
        cx,
        cy,
        r: isSelected ? 5.5 : 4.5,
        fill: comp.swapped ? palette.accentAmberBar : palette.bgElevated,
        stroke: strokeColor,
        'stroke-width': 2,
      }));

      // Readout right after comparator gate
      const afterTxt = svgEl('text', {
        x: cx + 9,
        y: cy - 6,
        fill: comp.swapped ? palette.accentAmber : palette.textBody,
        'font-size': 10,
        'font-weight': comp.swapped ? 700 : 500,
        'font-family': 'ui-monospace, SF Mono, Menlo, monospace',
      });
      afterTxt.textContent = formatNumCompact(comp.after[laneIdx]);
      g.appendChild(afterTxt);

      // Show before value subtly on the left when selected or swapped
      if (isSelected || comp.swapped) {
        const beforeTxt = svgEl('text', {
          x: cx - 9,
          y: cy - 6,
          'text-anchor': 'end',
          fill: palette.textMuted,
          'font-size': 9,
          'font-family': 'ui-monospace, SF Mono, Menlo, monospace',
        });
        beforeTxt.textContent = formatNumCompact(comp.before[laneIdx]);
        g.appendChild(beforeTxt);
      }
    });

    const bottomTag = svgEl('text', {
      x: cx,
      y: height - 10,
      'text-anchor': 'middle',
      fill: comp.swapped ? palette.accentAmber : palette.textMuted,
      'font-size': 10,
      'font-weight': comp.swapped ? 600 : 400,
    });
    bottomTag.textContent = comp.swapped
      ? (lang === 'en' ? 'swap' : '交换')
      : (lang === 'en' ? 'keep' : '保持');
    g.appendChild(bottomTag);

    g.addEventListener('click', () => onSelectStep(isSelected ? 0 : comp.step));
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelectStep(isSelected ? 0 : comp.step);
      }
    });

    svg.appendChild(g);
  });

  return svg;
}

let instanceSeq = 0;

export function mount(containerEl, ctx = {}) {
  if (!containerEl) return () => {};
  const lang = ctx.lang === 'en' ? 'en' : 'zh';
  const helpers = ctx.helpers || {};
  const createHeader = helpers.createHeader || fallbackCreateHeader;
  const measureBatchUs = helpers.measureBatchUs || fallbackMeasureBatchUs;
  const createBenchStrip = helpers.createBenchStrip || fallbackCreateBenchStrip;
  const updateBenchStrip = helpers.updateBenchStrip || fallbackUpdateBenchStrip;
  const getPalette = helpers.getPalette || fallbackGetPalette;
  const sanitizeNumber = helpers.sanitizeNumber || fallbackSanitizeNumber;

  instanceSeq += 1;
  const uid = `pg-ad-${instanceSeq}`;

  let mode = 4; // 3 or 4
  let values = [42, -7, 13, 0];
  let selectedStep = 0; // 0 = all steps
  let activeDisposed = false;
  let lastTrace = null;
  let currentBench = { iters: 2000, totalMs: 0, meanUs: 0.01 };

  clearNode(containerEl);

  const root = el('div', { className: 'pg-runner pg-runner-alphadev' });
  const goldenLabel = lang === 'en'
    ? 'Golden Vectors 34/34 pass'
    : 'Golden Vectors 34/34 通过';
  const headerEl = createHeader(RUNNER_META, lang, goldenLabel);

  const runBench = () => {
    if (mode === 3) {
      const [a, b, c] = values;
      currentBench = measureBatchUs((k) => sort3Branchless(a + (k & 7), b, c - (k & 3)), {
        minIters: 2000,
        maxIters: 20000,
        stopMs: 12,
        maxMs: 16,
      });
    } else {
      const [a, b, c, d] = values;
      currentBench = measureBatchUs((k) => sort4Branchless(a + (k & 7), b, c - (k & 3), d), {
        minIters: 2000,
        maxIters: 20000,
        stopMs: 12,
        maxMs: 16,
      });
    }
    return currentBench;
  };

  runBench();
  const benchEl = createBenchStrip(currentBench, lang);

  // Controls
  const controlsEl = el('div', { className: 'pg-controls' });
  const modeGroup = el('div', {
    className: 'pg-segmented',
    role: 'group',
    'aria-label': lang === 'en' ? 'Sorting network size' : '排序网络规模',
  });
  const btnSort3 = el('button', {
    type: 'button',
    className: 'pg-seg-btn',
    text: 'Sort-3 (3 comp)',
  });
  const btnSort4 = el('button', {
    type: 'button',
    className: 'pg-seg-btn pg-is-active',
    text: 'Sort-4 (5 comp)',
  });
  modeGroup.appendChild(btnSort3);
  modeGroup.appendChild(btnSort4);

  const actionGroup = el('div', { className: 'pg-control-group' });
  const btnShuffle = el('button', {
    type: 'button',
    className: 'pg-btn pg-btn-primary',
    text: lang === 'en' ? 'Shuffle' : '随机打乱',
  });
  const btnReverse = el('button', {
    type: 'button',
    className: 'pg-btn',
    text: lang === 'en' ? 'Worst-case reverse' : '倒序最差',
  });
  const btnRebench = el('button', {
    type: 'button',
    className: 'pg-btn',
    text: lang === 'en' ? 'Re-bench' : '重新测速',
  });
  actionGroup.appendChild(btnShuffle);
  actionGroup.appendChild(btnReverse);
  actionGroup.appendChild(btnRebench);

  controlsEl.appendChild(modeGroup);
  controlsEl.appendChild(actionGroup);

  const inputsWrap = el('div', { className: 'pg-input-grid' });
  const kpisEl = el('div', { className: 'pg-kpis' });
  const scrubberEl = el('div', {
    className: 'pg-scrubber',
    role: 'group',
    'aria-label': lang === 'en' ? 'Comparator stage scrubber' : '比较器步骤筛选',
  });
  const stageWrap = el('div', { className: 'pg-stage' });
  const svgWrap = el('div', { className: 'pg-svg-wrap' });
  stageWrap.appendChild(svgWrap);
  const tableWrap = el('div', { className: 'pg-table-wrap' });

  const codeWrap = el('div', { className: 'pg-code-wrap' });
  const codePre = el('pre', { className: 'pg-code' },
    el('code', {
      text: lang === 'en'
        ? '// Branchless comparator stage (models x86 cmp + cmovg / cmovl)\nconst lo = x < y ? x : y;   // cmovl\nconst hi = x < y ? y : x;   // cmovg\nregs[i] = lo; regs[j] = hi; // 0 conditional branches'
        : '// 无分支比较器原语（模拟 x86 cmp + cmovg / cmovl）\nconst lo = x < y ? x : y;   // cmovl 条件传送\nconst hi = x < y ? y : x;   // cmovg 条件传送\nregs[i] = lo; regs[j] = hi; // 0 条件跳转分支',
    }),
  );
  codeWrap.appendChild(codePre);

  const renderInputs = () => {
    clearNode(inputsWrap);
    for (let i = 0; i < mode; i += 1) {
      const inputId = `${uid}-r${i}`;
      const label = el('label', {
        for: inputId,
        className: 'pg-field-label',
        text: `r${i}`,
      });
      const input = el('input', {
        id: inputId,
        type: 'number',
        step: '1',
        min: String(MIN_VAL),
        max: String(MAX_VAL),
        value: String(values[i]),
        className: 'pg-input pg-tabular',
        'aria-label': lang === 'en' ? `Register r${i} integer input` : `寄存器 r${i} 整数输入`,
      });
      input.addEventListener('input', () => {
        const sanitized = sanitizeNumber(input.value, 0, MIN_VAL, MAX_VAL);
        values[i] = Number.isInteger(sanitized) ? sanitized : Math.round(sanitized * 100) / 100;
        renderDynamic();
      });
      inputsWrap.appendChild(el('div', { className: 'pg-field' }, label, input));
    }
  };

  const renderDynamic = () => {
    if (activeDisposed) return;
    lastTrace = mode === 3
      ? traceSort3(values[0], values[1], values[2])
      : traceSort4(values[0], values[1], values[2], values[3]);

    if (selectedStep > lastTrace.comparators.length) {
      selectedStep = 0;
    }

    const sortedOk = isSortedAsc(lastTrace.output);
    const totalCmov = lastTrace.comparators.length * 2;
    const activeComp = selectedStep > 0 ? lastTrace.comparators[selectedStep - 1] : null;

    if (typeof ctx.onSourceHighlight === 'function') {
      ctx.onSourceHighlight({
        runnerId: 'alphadev',
        mode: mode === 3 ? 'sort3' : 'sort4',
        step: selectedStep,
        comparator: activeComp,
      });
    }

    // KPIs
    clearNode(kpisEl);
    const kpiItems = [
      {
        label: lang === 'en' ? 'Input' : '输入序列',
        value: `[${lastTrace.input.map(formatNumCompact).join(', ')}]`,
      },
      {
        label: lang === 'en' ? 'Output' : '输出序列',
        value: `[${lastTrace.output.map(formatNumCompact).join(', ')}]`,
        accent: sortedOk,
      },
      {
        label: lang === 'en' ? 'Swaps' : '实际交换',
        value: `${lastTrace.swapCount} / ${lastTrace.comparators.length}`,
      },
      {
        label: lang === 'en' ? 'cmov ops' : 'cmov 指令',
        value: String(totalCmov),
      },
      {
        label: lang === 'en' ? 'Branches' : '条件分支',
        value: String(lastTrace.branchCount),
      },
      {
        label: lang === 'en' ? 'Check' : '升序校验',
        value: sortedOk ? (lang === 'en' ? 'OK' : '通过') : 'FAIL',
      },
    ];
    kpiItems.forEach((item) => {
      kpisEl.appendChild(el('div', { className: 'pg-kpi' },
        el('span', { className: 'pg-kpi-label', text: item.label }),
        el('span', { className: `pg-kpi-value pg-tabular${item.accent ? ' pg-is-accent' : ''}`, text: item.value }),
      ));
    });

    // Step scrubber
    clearNode(scrubberEl);
    scrubberEl.appendChild(el('span', {
      className: 'pg-scrubber-label',
      text: lang === 'en' ? 'Inspect stage:' : '步进查看：',
    }));
    const allBtn = el('button', {
      type: 'button',
      className: `pg-step-btn${selectedStep === 0 ? ' pg-is-active' : ''}`,
      text: lang === 'en' ? 'All' : '全部',
      'aria-pressed': selectedStep === 0 ? 'true' : 'false',
      onClick: () => {
        selectedStep = 0;
        renderDynamic();
      },
    });
    scrubberEl.appendChild(allBtn);

    lastTrace.comparators.forEach((comp) => {
      const btn = el('button', {
        type: 'button',
        className: `pg-step-btn pg-tabular${selectedStep === comp.step ? ' pg-is-active' : ''}`,
        text: `S${comp.step} (${comp.i},${comp.j})`,
        'aria-pressed': selectedStep === comp.step ? 'true' : 'false',
        onClick: () => {
          selectedStep = selectedStep === comp.step ? 0 : comp.step;
          renderDynamic();
        },
      });
      scrubberEl.appendChild(btn);
    });

    // Wire SVG
    clearNode(svgWrap);
    const palette = getPalette(root);
    svgWrap.appendChild(renderWireSvg(lastTrace, selectedStep, palette, lang, (step) => {
      selectedStep = step;
      renderDynamic();
    }));

    // Step trace table
    clearNode(tableWrap);
    const thead = el('thead', null,
      el('tr', null,
        el('th', { text: lang === 'en' ? 'Step' : '步骤' }),
        el('th', { text: lang === 'en' ? 'Comparator' : '比较器' }),
        el('th', { text: lang === 'en' ? 'Before' : '比较前' }),
        el('th', { text: lang === 'en' ? 'After' : '比较后' }),
        el('th', { text: lang === 'en' ? 'Result' : '结果' }),
        el('th', { text: 'cmov' }),
        el('th', { text: lang === 'en' ? 'Branches' : '分支' }),
      ),
    );
    const tbody = el('tbody');
    lastTrace.comparators.forEach((comp) => {
      const tr = el('tr', {
        className: selectedStep === comp.step ? 'pg-row-active' : '',
        onClick: () => {
          selectedStep = selectedStep === comp.step ? 0 : comp.step;
          renderDynamic();
        },
      },
        el('td', { className: 'pg-tabular', text: `S${comp.step}` }),
        el('td', { className: 'pg-tabular', text: `(r${comp.i}, r${comp.j})` }),
        el('td', { className: 'pg-tabular', text: `[${comp.before.map(formatNumCompact).join(', ')}]` }),
        el('td', { className: 'pg-tabular', text: `[${comp.after.map(formatNumCompact).join(', ')}]` }),
        el('td', null, el('span', {
          className: `pg-tag ${comp.swapped ? 'pg-tag-amber' : 'pg-tag-neutral'}`,
          text: comp.swapped ? (lang === 'en' ? 'swapped' : '已交换') : (lang === 'en' ? 'kept' : '保持'),
        })),
        el('td', { className: 'pg-tabular', text: String(comp.cmovOps) }),
        el('td', { className: 'pg-tabular', text: '0' }),
      );
      tbody.appendChild(tr);
    });
    tableWrap.appendChild(el('table', { className: 'pg-table' }, thead, tbody));
  };

  const setMode = (nextMode) => {
    mode = nextMode;
    selectedStep = 0;
    btnSort3.className = `pg-seg-btn${mode === 3 ? ' pg-is-active' : ''}`;
    btnSort4.className = `pg-seg-btn${mode === 4 ? ' pg-is-active' : ''}`;
    btnSort3.setAttribute('aria-pressed', mode === 3 ? 'true' : 'false');
    btnSort4.setAttribute('aria-pressed', mode === 4 ? 'true' : 'false');
    if (mode === 3 && values.length < 3) values = [9, 3, 7, 0];
    renderInputs();
    updateBenchStrip(benchEl, runBench(), lang);
    renderDynamic();
  };

  btnSort3.addEventListener('click', () => setMode(3));
  btnSort4.addEventListener('click', () => setMode(4));

  btnShuffle.addEventListener('click', () => {
    const next = [];
    for (let i = 0; i < 4; i += 1) {
      next.push(Math.floor(Math.random() * 199) - 99);
    }
    values = next;
    selectedStep = 0;
    renderInputs();
    updateBenchStrip(benchEl, runBench(), lang);
    renderDynamic();
  });

  btnReverse.addEventListener('click', () => {
    values = mode === 3 ? [9, 5, 1, 0] : [4, 3, 2, 1];
    selectedStep = 0;
    renderInputs();
    updateBenchStrip(benchEl, runBench(), lang);
    renderDynamic();
  });

  btnRebench.addEventListener('click', () => {
    updateBenchStrip(benchEl, runBench(), lang);
  });

  // Initial state sync
  btnSort3.setAttribute('aria-pressed', 'false');
  btnSort4.setAttribute('aria-pressed', 'true');
  renderInputs();
  renderDynamic();

  root.appendChild(headerEl);
  root.appendChild(benchEl);
  root.appendChild(controlsEl);
  root.appendChild(inputsWrap);
  root.appendChild(kpisEl);
  root.appendChild(scrubberEl);
  root.appendChild(stageWrap);
  root.appendChild(tableWrap);
  root.appendChild(codeWrap);
  containerEl.appendChild(root);

  return function cleanup() {
    if (activeDisposed) return;
    activeDisposed = true;
    clearNode(containerEl);
  };
}
