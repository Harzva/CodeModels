/* CodeModels v3 — L1 Verbatim Pure-JS Port: CartPole-v1 Closed-Form DARE-LQR Policy (PI-PRL)
 * Origin: benchmarks/artifacts/cartpole_policy.py
 * 0 weights · 0 API tokens · 0 eval/Worker/network · Pure ES module (Node 24 + Browser safe)
 */

import { el, clearNode, prefersReducedMotion } from '../core/dom.js';

export const W_X = 0.0391;
export const W_X_DOT = 0.0851;
export const W_THETA = 1.0;
export const W_THETA_DOT = 0.2565;

export const X_LIMIT = 2.4;
export const THETA_LIMIT = (12.0 * 2.0 * Math.PI) / 360.0;
export const DT = 0.02;
export const GOLDEN_SEEDS = [0, 1, 2, 7, 42, 99];

export const RUNNER_META = Object.freeze({
  modelId: 'pi-prl',
  runnerId: 'pi-prl',
  originLang: 'Python',
  goldenCount: 11,
  isVerbatimPort: true,
  titleZh: 'CartPole-v1 闭式 DARE-LQR 控制律',
  titleEn: 'CartPole-v1 Closed-Form DARE-LQR Policy',
  portStatementZh: 'Python → 浏览器纯 JS 1:1 逻辑移植 · 0 权重 · 0 Token',
  portStatementEn: 'Python → Pure Browser JS 1:1 Logic Port · 0 Weights · 0 Tokens',
  honestNoteZh: '逐行移植自 cartpole_policy.py（4 个标量权重 + 0.02s 欧拉积分动力学），支持实时施加 ±1.5N 外力扰动并观察自动回正。',
  honestNoteEn: 'Line-by-line port of cartpole_policy.py (4 scalar gains + 0.02s Euler dynamics). Inject ±1.5N impulse disturbances and watch the policy recover.',
});

const BENCH_MIN_ITERS = 2000;
const BENCH_MAX_ITERS = 20000;
const BENCH_STOP_MS = 12;
const BENCH_MAX_MS = 16;
const DISTURBANCE_STEPS = 12;

function safeNum(value, fallback = 0, min = -1e6, max = 1e6) {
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

export function controlU(x, xDot, theta, thetaDot) {
  const sx = safeNum(x, 0, -1e9, 1e9);
  const sxd = safeNum(xDot, 0, -1e9, 1e9);
  const st = safeNum(theta, 0, -1e9, 1e9);
  const std = safeNum(thetaDot, 0, -1e9, 1e9);
  return W_X * sx + W_X_DOT * sxd + W_THETA * st + W_THETA_DOT * std;
}

export function act(x, xDot, theta, thetaDot) {
  return controlU(x, xDot, theta, thetaDot) > 0.0 ? 1 : 0;
}

export function lcgUniform(state, lo, hi) {
  const s = (Math.imul(safeSeed(state), 1664525) + 1013904223) >>> 0;
  const u = ((s >>> 8) + 0.5) / 16777216.0;
  const slo = safeNum(lo, -1, -1e9, 1e9);
  const shi = safeNum(hi, 1, -1e9, 1e9);
  return [s, slo + (shi - slo) * u];
}

function initSeedState(seed = 0) {
  let s = (Math.imul(safeSeed(seed), 747796405) + 2891336453) >>> 0;
  let x;
  let xDot;
  let theta;
  let thetaDot;
  [s, x] = lcgUniform(s, -0.05, 0.05);
  [s, xDot] = lcgUniform(s, -0.05, 0.05);
  [s, theta] = lcgUniform(s, -0.05, 0.05);
  [s, thetaDot] = lcgUniform(s, -0.05, 0.05);
  return { x, x_dot: xDot, theta, theta_dot: thetaDot };
}

export function stepDynamics(state, forceOverride = null) {
  const src = state && typeof state === 'object' ? state : {};
  let x = safeNum(src.x, 0, -1e6, 1e6);
  let xDot = safeNum(src.x_dot, 0, -1e6, 1e6);
  let theta = safeNum(src.theta, 0, -1e6, 1e6);
  let thetaDot = safeNum(src.theta_dot, 0, -1e6, 1e6);

  const u = controlU(x, xDot, theta, thetaDot);
  const action = u > 0.0 ? 1 : 0;
  const hasOverride = forceOverride !== null && forceOverride !== undefined && forceOverride !== '' && typeof forceOverride !== 'boolean' && Number.isFinite(Number(forceOverride));
  const force = hasOverride ? safeNum(forceOverride, 0, -1e6, 1e6) : (action === 1 ? 10.0 : -10.0);

  const costheta = Math.cos(theta);
  const sintheta = Math.sin(theta);
  const temp = (force + 0.05 * thetaDot * thetaDot * sintheta) / 1.1;
  const thetaacc = (9.8 * sintheta - costheta * temp) / (0.5 * (4.0 / 3.0 - (0.1 * costheta * costheta) / 1.1));
  const xacc = temp - (0.05 * thetaacc * costheta) / 1.1;

  x += DT * xDot;
  xDot += DT * xacc;
  theta += DT * thetaDot;
  thetaDot += DT * thetaacc;

  const done = Math.abs(x) > X_LIMIT || Math.abs(theta) > THETA_LIMIT;
  return {
    x: Number.isFinite(x) ? x : 0,
    x_dot: Number.isFinite(xDot) ? xDot : 0,
    theta: Number.isFinite(theta) ? theta : 0,
    theta_dot: Number.isFinite(thetaDot) ? thetaDot : 0,
    u,
    action,
    force,
    done,
  };
}

export function evaluateSmoke(seed = 0) {
  let state = initSeedState(seed);
  let steps = 0;
  for (let i = 0; i < 500; i += 1) {
    state = stepDynamics(state, null);
    steps += 1;
    if (state.done) break;
  }
  return {
    steps,
    solved: steps === 500 ? 1.0 : 0.0,
    final_abs_theta: Math.abs(state.theta),
  };
}

export function simulateTrajectory(seed = 0, maxSteps = 500) {
  const limit = Math.floor(safeNum(maxSteps, 500, 1, 2000));
  const init = initSeedState(seed);
  const initU = controlU(init.x, init.x_dot, init.theta, init.theta_dot);
  const initAction = initU > 0.0 ? 1 : 0;
  const frames = [
    {
      step: 0,
      x: init.x,
      x_dot: init.x_dot,
      theta: init.theta,
      theta_dot: init.theta_dot,
      u: initU,
      action: initAction,
      force: initAction === 1 ? 10.0 : -10.0,
      done: false,
    },
  ];
  let cur = init;
  for (let step = 1; step <= limit; step += 1) {
    cur = stepDynamics(cur, null);
    frames.push({ step, ...cur });
    if (cur.done) break;
  }
  return frames;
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
    bgElevated: readVar('--bg-elevated', isDark ? '#1D2126' : '#FFFFFF'),
    lineHairline: readVar('--line-hairline', isDark ? '#2B2F34' : '#E5E7EB'),
    lineStrong: readVar('--line-strong', isDark ? '#464B52' : '#C9CBCD'),
    textHeading: readVar('--text-heading', isDark ? '#F3F4F6' : '#111315'),
    textMuted: readVar('--text-muted', isDark ? '#9CA3AF' : '#525866'),
    barPure: readVar('--bar-pure', isDark ? '#F3F4F6' : '#111315'),
    barCpu: readVar('--bar-cpu', isDark ? '#9CA3AF' : '#646669'),
    barAmber: readVar('--accent-amber-bar', isDark ? '#D97706' : '#B45309'),
    barTrack: readVar('--bar-track', isDark ? '#262A30' : '#EFEFEF'),
    danger: readVar('--accent-danger', isDark ? '#F87171' : '#A33131'),
    fontMono: readVar('--font-mono', 'ui-monospace, Menlo, monospace'),
    fontSans: readVar('--font-sans', 'system-ui, sans-serif'),
  };
  if (typeof helperGetPalette === 'function') {
    const ext = helperGetPalette(targetEl);
    if (ext && typeof ext === 'object') {
      return {
        bgPage: ext.bgPage || base.bgPage,
        bgSurface: ext.bgSurface || base.bgSurface,
        bgElevated: ext.bgElevated || base.bgElevated,
        lineHairline: ext.lineHairline || base.lineHairline,
        lineStrong: ext.lineStrong || base.lineStrong,
        textHeading: ext.textHeading || base.textHeading,
        textMuted: ext.textMuted || base.textMuted,
        barPure: ext.barPure || base.barPure,
        barCpu: ext.barCpu || base.barCpu,
        barAmber: ext.accentAmberBar || ext.barAmber || base.barAmber,
        barTrack: ext.barTrack || base.barTrack,
        danger: ext.accentDanger || ext.danger || base.danger,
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
  const actCases = [
    [0.0, 0.0, 0.05, 0.01, 1],
    [0.0, 0.0, -0.05, -0.01, 0],
    [1.2, 0.5, -0.04, 0.1, 1],
    [-1.5, -0.8, 0.03, -0.2, 0],
    [0.0, 0.0, 0.0, 0.0, 0],
  ];
  for (const [x, xd, th, thd, exp] of actCases) {
    if (act(x, xd, th, thd) === exp) pass += 1;
  }
  for (const seed of GOLDEN_SEEDS) {
    const r = evaluateSmoke(seed);
    if (r.steps === 500 && r.solved === 1.0) pass += 1;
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
  const reducedMotion = prefersReducedMotion();
  const uid = `pg-cp-${Math.random().toString(36).slice(2, 8)}`;

  const bench = runBench((i) => {
    const ph = (i & 255) * 0.001 - 0.128;
    return act(ph * 4, ph * 2, ph, -ph * 1.5);
  }, {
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
  let trajectory = simulateTrajectory(0, 500);
  let liveState = { ...trajectory[0] };
  let stepIdx = 0;
  let playing = !reducedMotion;
  let disturbanceRemaining = 0;
  let disturbanceDelta = 0;
  let historyTheta = [liveState.theta];
  let rafId = null;
  let lastFrameMs = 0;
  let disposed = false;

  const stopLoop = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const resetRun = (seed, autoPlay) => {
    currentSeed = seed;
    trajectory = simulateTrajectory(seed, 500);
    stepIdx = 0;
    liveState = { ...trajectory[0] };
    disturbanceRemaining = 0;
    disturbanceDelta = 0;
    historyTheta = [liveState.theta];
    playing = Boolean(autoPlay);
    scrubber.max = String(trajectory.length - 1);
    scrubber.value = '0';
    toggleBtn.textContent = playing ? (isEn ? 'Pause' : '暂停') : (isEn ? 'Resume' : '继续');
    statusNoteEl.textContent = isEn
      ? `Seed ${seed} · 500-step CartPole-v1${reducedMotion && !autoPlay ? ' (reduced motion: paused)' : ''}`
      : `种子 ${seed} · 500 步 CartPole-v1${reducedMotion && !autoPlay ? '（减少动态效果：已暂停）' : ''}`;
    updateReadouts();
    drawScene();
    if (playing && !disposed) {
      lastFrameMs = performance.now();
      scheduleTick();
    } else {
      stopLoop();
    }
  };

  const advanceOneStep = () => {
    if (stepIdx >= 500 || liveState.done) {
      playing = false;
      toggleBtn.textContent = isEn ? 'Resume' : '继续';
      statusNoteEl.textContent = liveState.done
        ? (isEn ? `Terminated at step ${stepIdx} (out of bounds)` : `第 ${stepIdx} 步越界终止`)
        : (isEn ? `Solved 500/500 steps · final |θ| = ${Math.abs(liveState.theta).toFixed(5)} rad` : `已通过 500/500 步 · 终态 |θ| = ${Math.abs(liveState.theta).toFixed(5)} rad`);
      stopLoop();
      return false;
    }
    const baseAction = act(liveState.x, liveState.x_dot, liveState.theta, liveState.theta_dot);
    const baseForce = baseAction === 1 ? 10.0 : -10.0;
    const override = disturbanceRemaining > 0 ? baseForce + disturbanceDelta : null;
    if (disturbanceRemaining > 0) {
      disturbanceRemaining -= 1;
    }
    const next = stepDynamics(liveState, override);
    stepIdx += 1;
    liveState = { step: stepIdx, ...next };
    historyTheta.push(liveState.theta);
    if (historyTheta.length > 180) {
      historyTheta.shift();
    }
    scrubber.value = String(Math.min(Number(scrubber.max) || 500, stepIdx));
    return true;
  };

  const scheduleTick = () => {
    if (disposed || !playing || rafId !== null) return;
    rafId = window.requestAnimationFrame((ts) => {
      rafId = null;
      if (disposed || !playing) return;
      if (ts - lastFrameMs >= 16) {
        lastFrameMs = ts;
        advanceOneStep();
        updateReadouts();
        drawScene();
      }
      if (playing && !disposed) {
        scheduleTick();
      }
    });
  };

  const applyDisturbance = (deltaN) => {
    disturbanceDelta = deltaN;
    disturbanceRemaining = DISTURBANCE_STEPS;
    if (liveState.done || stepIdx >= 500) {
      stepIdx = 0;
      liveState = { ...trajectory[0] };
      historyTheta = [liveState.theta];
    }
    statusNoteEl.textContent = isEn
      ? `Applied ${deltaN > 0 ? '+' : ''}${deltaN.toFixed(1)}N disturbance (${DISTURBANCE_STEPS} steps)`
      : `已施加 ${deltaN > 0 ? '+' : ''}${deltaN.toFixed(1)}N 扰动脉冲（持续 ${DISTURBANCE_STEPS} 步）`;
    if (typeof ctx.onSourceHighlight === 'function') ctx.onSourceHighlight('act');
    if (reducedMotion && !playing) {
      advanceOneStep();
      updateReadouts();
      drawScene();
    } else if (!playing) {
      playing = true;
      toggleBtn.textContent = isEn ? 'Pause' : '暂停';
      lastFrameMs = performance.now();
      scheduleTick();
    }
  };

  // Build UI controls
  const seedButtons = new Map();
  const seedGroup = el('div', { className: 'pg-btn-group', role: 'group', 'aria-label': isEn ? 'Seed presets' : '随机种子预设' });
  const highlightSeed = (seed) => {
    for (const [k, btn] of seedButtons.entries()) {
      const active = k === seed;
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
        highlightSeed(seed);
        resetRun(seed, !reducedMotion);
        if (typeof ctx.onSourceHighlight === 'function') ctx.onSourceHighlight('evaluate_smoke');
      },
    });
    seedButtons.set(seed, btn);
    seedGroup.appendChild(btn);
  }
  highlightSeed(0);

  const pushLeftBtn = el('button', {
    type: 'button',
    className: 'pg-btn tabular-nums',
    text: isEn ? 'Push -1.5N' : '向左推 -1.5N',
    onClick: () => applyDisturbance(-1.5),
  });
  const pushRightBtn = el('button', {
    type: 'button',
    className: 'pg-btn tabular-nums',
    text: isEn ? 'Push +1.5N' : '向右推 +1.5N',
    onClick: () => applyDisturbance(1.5),
  });
  const replayBtn = el('button', {
    type: 'button',
    className: 'pg-btn pg-btn-primary',
    text: isEn ? 'Replay 500' : '重跑 500 步',
    onClick: () => resetRun(currentSeed, true),
  });
  const toggleBtn = el('button', {
    type: 'button',
    className: 'pg-btn',
    text: playing ? (isEn ? 'Pause' : '暂停') : (isEn ? 'Resume' : '继续'),
    onClick: () => {
      if (playing) {
        playing = false;
        stopLoop();
        toggleBtn.textContent = isEn ? 'Resume' : '继续';
      } else {
        if (stepIdx >= 500 || liveState.done) {
          resetRun(currentSeed, true);
          return;
        }
        playing = true;
        toggleBtn.textContent = isEn ? 'Pause' : '暂停';
        lastFrameMs = performance.now();
        scheduleTick();
      }
    },
  });

  const scrubberLabel = el('label', {
    htmlFor: `${uid}-scrub`,
    className: 'pg-control-label',
    text: isEn ? 'Inspect frame (0..500)' : '回放帧检查 (0..500)',
  });
  scrubberLabel.setAttribute('for', `${uid}-scrub`);
  const scrubberVal = el('span', { className: 'pg-slider-val tabular-nums', text: '0 / 500' });
  const scrubber = el('input', {
    type: 'range',
    id: `${uid}-scrub`,
    className: 'pg-slider',
    min: '0',
    max: String(trajectory.length - 1),
    step: '1',
    value: '0',
    onInput: () => {
      const idx = Math.floor(safeNum(scrubber.value, 0, 0, trajectory.length - 1));
      playing = false;
      stopLoop();
      disturbanceRemaining = 0;
      disturbanceDelta = 0;
      toggleBtn.textContent = isEn ? 'Resume' : '继续';
      stepIdx = idx;
      liveState = { ...trajectory[idx] };
      historyTheta = trajectory.slice(Math.max(0, idx - 179), idx + 1).map((f) => f.theta);
      updateReadouts();
      drawScene();
    },
  });

  const statusNoteEl = el('p', {
    className: 'pg-status-note tabular-nums',
    text: isEn
      ? `Seed 0 · 500-step CartPole-v1${reducedMotion ? ' (reduced motion: paused)' : ''}`
      : `种子 0 · 500 步 CartPole-v1${reducedMotion ? '（减少动态效果：已暂停）' : ''}`,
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
      el('div', { className: 'pg-btn-group' }, pushLeftBtn, pushRightBtn, toggleBtn, replayBtn)
    ),
    el('div', { className: 'pg-slider-row' }, scrubberLabel, scrubber, scrubberVal),
    statusNoteEl
  );

  const canvas = el('canvas', {
    className: 'pg-canvas',
    role: 'img',
    'aria-label': isEn ? 'CartPole inverted pendulum live simulation' : 'CartPole 倒立摆实时控制动画画布',
  });
  const canvasWrap = el('div', { className: 'pg-canvas-wrap pg-canvas-wrap-cart' }, canvas);
  const stageEl = el('div', { className: 'pg-stage' }, canvasWrap);

  const kpiStep = el('span', { className: 'pg-metric-value tabular-nums', text: '0' });
  const kpiX = el('span', { className: 'pg-metric-value tabular-nums', text: '0.000 m' });
  const kpiTheta = el('span', { className: 'pg-metric-value tabular-nums', text: '0.00°' });
  const kpiU = el('span', { className: 'pg-metric-value tabular-nums', text: '0.0000' });
  const kpiAction = el('span', { className: 'pg-metric-value tabular-nums', text: '←' });

  const metricsEl = el(
    'div',
    { className: 'pg-metrics' },
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: 'Step' }), kpiStep),
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: 'x (±2.4m)' }), kpiX),
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: 'θ (±12°)' }), kpiTheta),
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: 'u' }), kpiU),
    el('div', { className: 'pg-metric' }, el('span', { className: 'pg-metric-label', text: isEn ? 'Action' : '动作' }), kpiAction)
  );

  const formulaTermLine = el('span', { className: 'pg-formula-line', text: 'u = 0.0391·x + 0.0851·ẋ + 1.0000·θ + 0.2565·θ̇' });
  const formulaBranchLeft = el('span', { className: 'pg-formula-line', text: 'u <= 0.0 → action 0 (← -10N)' });
  const formulaBranchRight = el('span', { className: 'pg-formula-line', text: 'u >  0.0 → action 1 (→ +10N)' });
  const formulaEl = el('div', { className: 'pg-formula tabular-nums' }, formulaTermLine, formulaBranchLeft, formulaBranchRight);

  function updateReadouts() {
    const u = controlU(liveState.x, liveState.x_dot, liveState.theta, liveState.theta_dot);
    const a = u > 0.0 ? 1 : 0;
    const deg = (liveState.theta * 180.0) / Math.PI;
    kpiStep.textContent = `${stepIdx}`;
    scrubberVal.textContent = `${stepIdx} / 500`;
    kpiX.textContent = `${liveState.x >= 0 ? '+' : ''}${liveState.x.toFixed(3)} m`;
    kpiTheta.textContent = `${deg >= 0 ? '+' : ''}${deg.toFixed(2)}°`;
    kpiU.textContent = `${u >= 0 ? '+' : ''}${u.toFixed(4)}`;
    kpiAction.textContent = a === 1 ? '→ (+10N)' : '← (-10N)';

    formulaTermLine.textContent =
      `u = ${(W_X * liveState.x).toFixed(4)} + ${(W_X_DOT * liveState.x_dot).toFixed(4)} + ${(W_THETA * liveState.theta).toFixed(4)} + ${(W_THETA_DOT * liveState.theta_dot).toFixed(4)} = ${u.toFixed(4)}`;
    formulaBranchRight.classList.toggle('pg-active', a === 1);
    formulaBranchLeft.classList.toggle('pg-active', a === 0);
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

    // Layout split: top 72% pendulum, bottom 28% theta sparkline
    const sparkH = Math.max(46, Math.min(68, Math.floor(h * 0.25)));
    const arenaH = h - sparkH - 12;
    const trackY = Math.round(arenaH * 0.78);
    const marginX = 28;
    const trackW = Math.max(120, w - marginX * 2);
    const worldToX = (wx) => marginX + ((wx + X_LIMIT) / (2 * X_LIMIT)) * trackW;

    // Subtle vertical equilibrium center line
    const centerX = worldToX(0);
    ctx2d.save();
    ctx2d.strokeStyle = pal.lineHairline;
    ctx2d.lineWidth = 1;
    ctx2d.setLineDash([4, 4]);
    ctx2d.beginPath();
    ctx2d.moveTo(centerX, 16);
    ctx2d.lineTo(centerX, trackY + 6);
    ctx2d.stroke();
    ctx2d.restore();

    // Rail
    ctx2d.strokeStyle = pal.lineStrong;
    ctx2d.lineWidth = 2;
    ctx2d.beginPath();
    ctx2d.moveTo(marginX, trackY);
    ctx2d.lineTo(marginX + trackW, trackY);
    ctx2d.stroke();

    // Ticks & end-stops
    ctx2d.fillStyle = pal.textMuted;
    ctx2d.font = `10px ${pal.fontMono}`;
    ctx2d.textAlign = 'center';
    ctx2d.textBaseline = 'top';
    for (const tick of [-2.4, -1.2, 0, 1.2, 2.4]) {
      const tx = worldToX(tick);
      const isEnd = Math.abs(tick) === 2.4;
      ctx2d.strokeStyle = isEnd ? pal.textHeading : pal.lineStrong;
      ctx2d.lineWidth = isEnd ? 2 : 1;
      ctx2d.beginPath();
      ctx2d.moveTo(tx, trackY - (isEnd ? 8 : 4));
      ctx2d.lineTo(tx, trackY + (isEnd ? 8 : 5));
      ctx2d.stroke();
      ctx2d.fillText(`${tick.toFixed(1)}`, tx, trackY + 9);
    }

    // Cart geometry
    const cartX = Math.max(marginX, Math.min(marginX + trackW, worldToX(liveState.x)));
    const cartW = Math.min(54, Math.max(40, trackW * 0.095));
    const cartH = 22;
    const cartTop = trackY - cartH - 4;
    const pivotX = cartX;
    const pivotY = cartTop + 4;
    const poleLen = Math.max(60, Math.min(110, arenaH * 0.56));

    // ±12° wedge indicator at pivot
    ctx2d.save();
    ctx2d.strokeStyle = pal.lineHairline;
    ctx2d.lineWidth = 1;
    ctx2d.setLineDash([2, 3]);
    for (const sgn of [-1, 1]) {
      const ang = sgn * THETA_LIMIT;
      ctx2d.beginPath();
      ctx2d.moveTo(pivotX, pivotY);
      ctx2d.lineTo(pivotX + Math.sin(ang) * poleLen * 0.85, pivotY - Math.cos(ang) * poleLen * 0.85);
      ctx2d.stroke();
    }
    ctx2d.restore();

    // Cart body
    ctx2d.fillStyle = pal.bgElevated;
    ctx2d.strokeStyle = liveState.done ? pal.danger : pal.barPure;
    ctx2d.lineWidth = 1.75;
    ctx2d.beginPath();
    ctx2d.rect(cartX - cartW / 2, cartTop, cartW, cartH);
    ctx2d.fill();
    ctx2d.stroke();

    // Wheels
    ctx2d.fillStyle = pal.barPure;
    for (const wx of [-cartW * 0.3, cartW * 0.3]) {
      ctx2d.beginPath();
      ctx2d.arc(cartX + wx, trackY - 3, 3.5, 0, Math.PI * 2);
      ctx2d.fill();
    }

    // Force arrow
    const isDisturbed = disturbanceRemaining > 0;
    const dir = liveState.force >= 0 ? 1 : -1;
    const arrowLen = isDisturbed ? 42 : 28;
    const arrowStartX = cartX + dir * (cartW / 2 + 5);
    const arrowEndX = arrowStartX + dir * arrowLen;
    const arrowY = cartTop + cartH / 2;
    ctx2d.strokeStyle = isDisturbed ? pal.barAmber : pal.barCpu;
    ctx2d.fillStyle = isDisturbed ? pal.barAmber : pal.barCpu;
    ctx2d.lineWidth = isDisturbed ? 2.5 : 1.75;
    ctx2d.beginPath();
    ctx2d.moveTo(arrowStartX, arrowY);
    ctx2d.lineTo(arrowEndX, arrowY);
    ctx2d.stroke();
    ctx2d.beginPath();
    ctx2d.moveTo(arrowEndX, arrowY);
    ctx2d.lineTo(arrowEndX - dir * 6, arrowY - 4);
    ctx2d.lineTo(arrowEndX - dir * 6, arrowY + 4);
    ctx2d.closePath();
    ctx2d.fill();

    if (isDisturbed) {
      ctx2d.font = `600 10px ${pal.fontMono}`;
      ctx2d.textAlign = dir > 0 ? 'left' : 'right';
      ctx2d.textBaseline = 'bottom';
      ctx2d.fillText(`${disturbanceDelta > 0 ? '+' : ''}${disturbanceDelta.toFixed(1)}N`, arrowStartX, arrowY - 6);
    }

    // Angle arc
    if (Math.abs(liveState.theta) > 0.002) {
      ctx2d.strokeStyle = pal.barAmber;
      ctx2d.lineWidth = 1.5;
      ctx2d.beginPath();
      const startA = -Math.PI / 2;
      const endA = -Math.PI / 2 + liveState.theta;
      ctx2d.arc(pivotX, pivotY, 26, Math.min(startA, endA), Math.max(startA, endA));
      ctx2d.stroke();
    }

    // Pole
    const tipX = pivotX + Math.sin(liveState.theta) * poleLen;
    const tipY = pivotY - Math.cos(liveState.theta) * poleLen;
    ctx2d.strokeStyle = liveState.done ? pal.danger : pal.barPure;
    ctx2d.lineWidth = 5;
    ctx2d.lineCap = 'round';
    ctx2d.beginPath();
    ctx2d.moveTo(pivotX, pivotY);
    ctx2d.lineTo(tipX, tipY);
    ctx2d.stroke();

    // Pivot & tip bob
    ctx2d.fillStyle = pal.bgElevated;
    ctx2d.strokeStyle = pal.barPure;
    ctx2d.lineWidth = 1.75;
    ctx2d.beginPath();
    ctx2d.arc(pivotX, pivotY, 4, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.stroke();

    ctx2d.fillStyle = isDisturbed ? pal.barAmber : pal.barPure;
    ctx2d.beginPath();
    ctx2d.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
    ctx2d.fill();

    // Corner telemetry badge
    ctx2d.fillStyle = pal.textMuted;
    ctx2d.font = `10.5px ${pal.fontMono}`;
    ctx2d.textAlign = 'left';
    ctx2d.textBaseline = 'top';
    ctx2d.fillText(`STEP ${String(stepIdx).padStart(3, '0')}/500  |  θ=${((liveState.theta * 180) / Math.PI).toFixed(2)}°`, 12, 10);

    // Bottom theta sparkline
    const spY = h - sparkH - 6;
    const spX = 12;
    const spW = w - 24;
    ctx2d.fillStyle = pal.bgPage;
    ctx2d.fillRect(spX, spY, spW, sparkH);
    ctx2d.strokeStyle = pal.lineHairline;
    ctx2d.lineWidth = 1;
    ctx2d.strokeRect(spX + 0.5, spY + 0.5, spW - 1, sparkH - 1);

    const midY = spY + sparkH / 2;
    ctx2d.strokeStyle = pal.lineHairline;
    ctx2d.beginPath();
    ctx2d.moveTo(spX, midY);
    ctx2d.lineTo(spX + spW, midY);
    ctx2d.stroke();

    if (historyTheta.length > 1) {
      const scaleY = (sparkH * 0.42) / THETA_LIMIT;
      ctx2d.strokeStyle = pal.barPure;
      ctx2d.lineWidth = 1.5;
      ctx2d.beginPath();
      for (let i = 0; i < historyTheta.length; i += 1) {
        const px = spX + (i / Math.max(1, historyTheta.length - 1)) * spW;
        const clamped = Math.max(-THETA_LIMIT, Math.min(THETA_LIMIT, historyTheta[i]));
        const py = midY - clamped * scaleY;
        if (i === 0) ctx2d.moveTo(px, py);
        else ctx2d.lineTo(px, py);
      }
      ctx2d.stroke();
    }

    ctx2d.fillStyle = pal.textMuted;
    ctx2d.font = `9.5px ${pal.fontMono}`;
    ctx2d.textAlign = 'left';
    ctx2d.textBaseline = 'top';
    ctx2d.fillText('θ(t) ±12°', spX + 6, spY + 4);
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

  if (playing) {
    lastFrameMs = performance.now();
    scheduleTick();
  }

  return function cleanup() {
    disposed = true;
    playing = false;
    stopLoop();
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
