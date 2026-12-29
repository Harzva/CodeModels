/* CodeModels — Offline Compile Break-Even ROI Calculator View (#view-roi)
 * Exports: mountRoi(containerEl), updateRoi(state)
 * Pure DOM creation (zero innerHTML) · Exact legacy formula & log-slider parity
 */

import { getState, updateRoi as setRoiState, navigateView } from '../core/state.js';
import {
  clearNode,
  el,
  clamp,
  isFiniteNum,
  formatInt,
  formatCompactTokens,
  formatUsd,
  formatUnitCostUsd,
  showToast,
} from '../core/dom.js';
import { t } from '../data/i18n.js';
import { getReceipt } from '../data/models.js';

const ROI_LIMITS = Object.freeze({
  callsMin: 1000,
  callsMax: 10000000,
  tokensMin: 1,
  tokensMax: 4000,
  priceMin: 0.05,
  priceMax: 30,
  compileMin: 0.05,
  compileMax: 50,
});

const ROI_PRESETS = Object.freeze({
  side: Object.freeze({ dailyCalls: 1000, tokens: 220, price: 0.30, compile: 0.18 }),
  startup: Object.freeze({ dailyCalls: 50000, tokens: 220, price: 0.30, compile: 0.18 }),
  prod: Object.freeze({ dailyCalls: 2000000, tokens: 220, price: 0.30, compile: 0.18 }),
});

const FALLBACK_I18N = Object.freeze({
  zh: {
    roi_title: '离线编译回本测算器',
    roi_lead: '输入业务调用量与一次性离线编译成本，实时估算回本调用次数、回本周期及首年净节省。',
    roi_to_arena: '← 查看 M1 Max 实测擂台',
    roi_presets_aria: '测算场景预设',
    preset_side: '个人工具 · 1k/日',
    preset_startup: '成长产品 · 50k/日',
    preset_prod: '高并发生产 · 2M/日',
    preset_arena: '同步当前擂台数据',
    roi_daily_calls_label: '日均调用次数',
    roi_daily_calls_range_aria: '日均调用次数滑块（对数刻度）',
    roi_daily_calls_hint: '对数刻度：1k – 10M 次/日',
    roi_tokens_label: '单次平均 Token 数',
    roi_tokens_range_aria: '单次平均 Token 数滑块',
    roi_tokens_hint: '范围：1 – 4,000 tokens',
    roi_price_label: '云端 API 单价（$/1M Tokens）',
    roi_price_range_aria: '云端 API 单价滑块',
    roi_price_hint: '范围：$0.05 – $30.00 / 1M',
    roi_compile_label: '一次性离线编译成本（$）',
    roi_compile_range_aria: '一次性离线编译成本滑块',
    roi_compile_hint: '范围：$0.05 – $50.00',
    roi_breakeven_calls_label: '回本调用次数',
    roi_breakeven_time_label: '预计回本周期',
    roi_annual_savings_label: '首年净节省',
    roi_annual_tokens_label: '年节省 Token',
    roi_bars_title: '首年总成本对比（线性刻度）',
    roi_bar_compile: '一次性离线编译成本',
    roi_bar_cloud: '首年云端 API 成本',
    roi_formula_default: '单次成本 = (Tokens / 1,000,000) × 单价；首年净节省 = 365 × 日均调用 × 单次成本 − 一次性编译成本。',
    roi_payback_warn: '未在 1 年内回本',
    roi_zero_price: '单次成本为 0，无法回本',
    roi_unit_sec: '秒',
    roi_unit_min: '分钟',
    roi_unit_hr: '小时',
    roi_unit_day: '天',
    roi_unit_yr: '年',
    roi_calls_yr_unit: 'calls/yr',
    roi_per_call_unit: '/call',
    roi_arena_synced_prefix: '当前同步擂台赛道：',
    arena_roi_loaded: '已导入当前擂台参数至回本测算器',
    arena_unavailable: '未能加载实测回执数据，请检查 ./data/m1max_receipt.json。',
  },
  en: {
    roi_title: 'Offline Compile Break-Even Calculator',
    roi_lead: 'Adjust call volume and one-time offline compile cost to estimate break-even calls, payback time, and Year-1 net savings.',
    roi_to_arena: '← View M1 Max Arena',
    roi_presets_aria: 'Scenario presets',
    preset_side: 'Side tool · 1k/day',
    preset_startup: 'Growth app · 50k/day',
    preset_prod: 'Production · 2M/day',
    preset_arena: 'Sync active arena',
    roi_daily_calls_label: 'Daily Calls',
    roi_daily_calls_range_aria: 'Daily calls slider (log scale)',
    roi_daily_calls_hint: 'Log scale: 1k – 10M calls/day',
    roi_tokens_label: 'Avg Tokens / Call',
    roi_tokens_range_aria: 'Average tokens per call slider',
    roi_tokens_hint: 'Range: 1 – 4,000 tokens',
    roi_price_label: 'Cloud API Price ($/1M Tokens)',
    roi_price_range_aria: 'Cloud API price slider',
    roi_price_hint: 'Range: $0.05 – $30.00 / 1M',
    roi_compile_label: 'One-Time Compile Cost ($)',
    roi_compile_range_aria: 'One-time compile cost slider',
    roi_compile_hint: 'Range: $0.05 – $50.00',
    roi_breakeven_calls_label: 'Break-Even Calls',
    roi_breakeven_time_label: 'Payback Time',
    roi_annual_savings_label: 'Year-1 Net Savings',
    roi_annual_tokens_label: 'Annual Tokens Saved',
    roi_bars_title: 'Year-1 Total Cost Comparison (Linear scale)',
    roi_bar_compile: 'One-Time Offline Compile',
    roi_bar_cloud: 'Year-1 Cloud LLM API',
    roi_formula_default: 'Cost/call = (Tokens / 1,000,000) × Price; Year-1 Net Savings = 365 × Daily Calls × Cost/call − Compile Cost.',
    roi_payback_warn: 'Payback > 1 yr',
    roi_zero_price: 'Zero cost/call; cannot break even',
    roi_unit_sec: 's',
    roi_unit_min: 'min',
    roi_unit_hr: 'hr',
    roi_unit_day: 'd',
    roi_unit_yr: 'yr',
    roi_calls_yr_unit: 'calls/yr',
    roi_per_call_unit: '/call',
    roi_arena_synced_prefix: 'Synced arena track: ',
    arena_roi_loaded: 'Loaded active arena parameters into ROI calculator',
    arena_unavailable: 'Could not load benchmark receipt. Check ./data/m1max_receipt.json.',
  },
});

function tr(key, lang) {
  const safeLang = lang === 'en' ? 'en' : 'zh';
  const resolved = t(key, safeLang);
  if (typeof resolved === 'string' && resolved !== key) {
    return resolved;
  }
  const dict = FALLBACK_I18N[safeLang];
  return Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : (FALLBACK_I18N.zh[key] || key);
}

function callsToSlider(calls) {
  const safe = clamp(calls, ROI_LIMITS.callsMin, ROI_LIMITS.callsMax);
  const ratio = (Math.log10(safe) - 3) / 4;
  return clamp(Math.round(ratio * 1000), 0, 1000);
}

function sliderToCalls(sliderVal) {
  const s = clamp(Number(sliderVal) || 0, 0, 1000);
  const raw = Math.pow(10, 3 + 4 * (s / 1000));
  if (raw < 10000) {
    return clamp(Math.round(raw / 100) * 100, ROI_LIMITS.callsMin, ROI_LIMITS.callsMax);
  }
  if (raw < 100000) {
    return clamp(Math.round(raw / 1000) * 1000, ROI_LIMITS.callsMin, ROI_LIMITS.callsMax);
  }
  if (raw < 1000000) {
    return clamp(Math.round(raw / 10000) * 10000, ROI_LIMITS.callsMin, ROI_LIMITS.callsMax);
  }
  return clamp(Math.round(raw / 50000) * 50000, ROI_LIMITS.callsMin, ROI_LIMITS.callsMax);
}

function computeRoi(roi) {
  const src = roi || {};
  const rawCalls = Number(src.dailyCalls);
  const rawTokens = Number(src.tokens);
  const rawPrice = Number(src.price);
  const rawCompile = Number(src.compile);

  const dailyCalls = Math.max(1, Number.isFinite(rawCalls) ? rawCalls : 0);
  const tokensPerCall = Math.max(0, Number.isFinite(rawTokens) ? rawTokens : 0);
  const pricePer1M = Math.max(0, Number.isFinite(rawPrice) ? rawPrice : 0);
  const compileCost = Math.max(0, Number.isFinite(rawCompile) ? rawCompile : 0);

  const costPerCall = (tokensPerCall / 1000000) * pricePer1M;
  const annualCalls = dailyCalls * 365;
  const annualCloudUsd = annualCalls * costPerCall;
  const annualNetSavingsUsd = annualCloudUsd - compileCost;
  const annualTokensSaved = annualCalls * tokensPerCall;

  const breakevenCalls = costPerCall > 0 ? Math.ceil(compileCost / costPerCall) : Infinity;
  const daysToBreakeven = Number.isFinite(breakevenCalls) ? breakevenCalls / dailyCalls : Infinity;
  const paybackOverYear = !Number.isFinite(daysToBreakeven) || daysToBreakeven > 365 || annualNetSavingsUsd < 0;

  return {
    dailyCalls,
    tokensPerCall,
    pricePer1M,
    compileCost,
    costPerCall,
    annualCalls,
    annualCloudUsd,
    annualNetSavingsUsd,
    annualTokensSaved,
    breakevenCalls,
    daysToBreakeven,
    paybackOverYear,
  };
}

function formatPaybackDuration(days, lang) {
  if (!isFiniteNum(days) || days <= 0) {
    return '—';
  }
  if (days < 1 / 1440) {
    return `${Math.max(1, Math.round(days * 86400))} ${tr('roi_unit_sec', lang)}`;
  }
  if (days < 1 / 24) {
    return `${(days * 1440).toFixed(1)} ${tr('roi_unit_min', lang)}`;
  }
  if (days < 1) {
    return `${(days * 24).toFixed(1)} ${tr('roi_unit_hr', lang)}`;
  }
  if (days < 365) {
    return `${days.toFixed(1)} ${tr('roi_unit_day', lang)}`;
  }
  return `${(days / 365).toFixed(2)} ${tr('roi_unit_yr', lang)}`;
}

let refs = null;

function applyArenaPreset() {
  const cur = getState();
  const receipt = getReceipt();
  if (!receipt || !Array.isArray(receipt.arenas) || receipt.arenas.length === 0) {
    showToast(tr('arena_unavailable', cur.lang));
    return;
  }
  const idx = cur.arenaTab < receipt.arenas.length ? cur.arenaTab : 0;
  const arena = receipt.arenas[idx];
  if (!arena) return;

  const ledger = arena.compile_ledger || {};
  const cloud = arena.cloud_llm_api || {};
  const patch = { preset: 'arena' };

  if (isFiniteNum(ledger.compile_cost_usd) && ledger.compile_cost_usd > 0) {
    patch.compile = clamp(ledger.compile_cost_usd, ROI_LIMITS.compileMin, ROI_LIMITS.compileMax);
  }
  if (isFiniteNum(cloud.tokens_per_call) && cloud.tokens_per_call > 0) {
    patch.tokens = clamp(Math.round(cloud.tokens_per_call), ROI_LIMITS.tokensMin, ROI_LIMITS.tokensMax);
  }
  if (isFiniteNum(cloud.cost_10k_usd) && isFiniteNum(cloud.tokens_10k) && cloud.tokens_10k > 0) {
    const impliedPrice = cloud.cost_10k_usd / (cloud.tokens_10k / 1000000);
    if (isFiniteNum(impliedPrice) && impliedPrice > 0) {
      patch.price = clamp(Number(impliedPrice.toFixed(2)), ROI_LIMITS.priceMin, ROI_LIMITS.priceMax);
    }
  }

  setRoiState(patch);
  const trackName = cur.lang === 'en'
    ? (arena.title_en || arena.arena_id || '')
    : (arena.title_zh || arena.title_en || arena.arena_id || '');
  showToast(trackName ? `${tr('arena_roi_loaded', cur.lang)} · ${trackName}` : tr('arena_roi_loaded', cur.lang));
}

function getActiveArenaLabel(state) {
  const receipt = getReceipt();
  if (!receipt || !Array.isArray(receipt.arenas) || receipt.arenas.length === 0) {
    return null;
  }
  const idx = state.arenaTab < receipt.arenas.length ? state.arenaTab : 0;
  const arena = receipt.arenas[idx];
  if (!arena) return null;
  return state.lang === 'en'
    ? (arena.title_en || arena.arena_id || null)
    : (arena.title_zh || arena.title_en || arena.arena_id || null);
}

function syncInputValues(roi, force = false) {
  if (!refs) return;
  const rawCalls = Number(roi.dailyCalls);
  const rawTokens = Number(roi.tokens);
  const rawPrice = Number(roi.price);
  const rawCompile = Number(roi.compile);

  const calls = Math.max(1, Number.isFinite(rawCalls) ? rawCalls : 0);
  const tokens = Math.max(0, Number.isFinite(rawTokens) ? rawTokens : 0);
  const price = Math.max(0, Number.isFinite(rawPrice) ? rawPrice : 0);
  const compile = Math.max(0, Number.isFinite(rawCompile) ? rawCompile : 0);

  if (refs.callsInput && (force || document.activeElement !== refs.callsInput)) {
    refs.callsInput.value = String(Math.round(calls));
  }
  if (refs.callsRange) {
    refs.callsRange.value = String(callsToSlider(calls));
  }
  if (refs.tokensInput && (force || document.activeElement !== refs.tokensInput)) {
    refs.tokensInput.value = String(Math.round(tokens));
  }
  if (refs.tokensRange) {
    refs.tokensRange.value = String(clamp(tokens, ROI_LIMITS.tokensMin, ROI_LIMITS.tokensMax));
  }
  if (refs.priceInput && (force || document.activeElement !== refs.priceInput)) {
    refs.priceInput.value = price.toFixed(2);
  }
  if (refs.priceRange) {
    refs.priceRange.value = String(clamp(price, ROI_LIMITS.priceMin, ROI_LIMITS.priceMax));
  }
  if (refs.compileInput && (force || document.activeElement !== refs.compileInput)) {
    refs.compileInput.value = compile.toFixed(2);
  }
  if (refs.compileRange) {
    refs.compileRange.value = String(clamp(compile, ROI_LIMITS.compileMin, ROI_LIMITS.compileMax));
  }
}

function syncPresetButtons(activePreset) {
  if (!refs || !refs.presets) return;
  const buttons = refs.presets.querySelectorAll('[data-preset]');
  for (const btn of buttons) {
    const isMatch = Boolean(activePreset) && btn.getAttribute('data-preset') === activePreset;
    btn.classList.toggle('is-active', isMatch);
    btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
  }
}

function buildField({ id, rangeId, min, max, step, decimals, hintElRef, labelElRef, inputElRef, rangeElRef, rangeLabelElRef, isLog }) {
  const labelEl = el('label', { className: 'sec-label', for: id });
  const inputEl = el('input', {
    id,
    className: 'sec-input tabular-nums',
    type: 'number',
    min: String(min),
    max: String(max),
    step: String(step),
    inputmode: decimals > 0 ? 'decimal' : 'numeric',
  });
  const rangeLabelEl = el('label', { className: 'sr-only', for: rangeId });
  const rangeEl = el('input', {
    id: rangeId,
    className: 'sec-range',
    type: 'range',
    min: isLog ? '0' : String(min),
    max: isLog ? '1000' : String(max),
    step: isLog ? '1' : String(step),
  });
  const hintEl = el('span', { className: 'sec-bar-scale tabular-nums' });

  refs[labelElRef] = labelEl;
  refs[inputElRef] = inputEl;
  refs[rangeElRef] = rangeEl;
  refs[rangeLabelElRef] = rangeLabelEl;
  refs[hintElRef] = hintEl;

  return el('div', { className: 'sec-field' },
    el('div', { className: 'sec-field-head' }, labelEl, inputEl),
    rangeLabelEl,
    rangeEl,
    hintEl
  );
}

function bindLinearPair(numEl, rangeEl, key, min, max) {
  rangeEl.addEventListener('input', () => {
    const v = clamp(Number(rangeEl.value) || min, min, max);
    setRoiState({ [key]: v, preset: null });
  });

  numEl.addEventListener('input', () => {
    const raw = Number(numEl.value);
    if (isFiniteNum(raw) && raw >= 0) {
      const clamped = clamp(raw, min, max);
      rangeEl.value = String(clamped);
      setRoiState({ [key]: clamped, preset: null });
    }
  });

  numEl.addEventListener('change', () => {
    const raw = Number(numEl.value);
    const nextVal = isFiniteNum(raw) ? clamp(raw, min, max) : ROI_PRESETS.startup[key];
    setRoiState({ [key]: nextVal, preset: null });
    syncInputValues(getState().roi, true);
  });
}

export function mountRoi(containerEl) {
  if (!containerEl) return;
  clearNode(containerEl);

  refs = {
    container: containerEl,
    heading: null,
    subtitle: null,
    toArenaBtn: null,
    presets: null,
    presetBtns: {},
    breakevenCallsLabel: null,
    breakevenTimeLabel: null,
    annualSavingsLabel: null,
    annualTokensLabel: null,
    breakevenCalls: null,
    breakevenTime: null,
    annualSavings: null,
    annualTokens: null,
    compareBars: null,
    formulaNote: null,
  };

  refs.heading = el('h1', { id: 'roi-heading', className: 'sec-title' });
  refs.subtitle = el('p', { className: 'sec-subtitle' });
  refs.toArenaBtn = el('button', {
    className: 'sec-btn-ghost',
    type: 'button',
    onClick: () => navigateView('arena'),
  });

  const head = el('header', { className: 'sec-head' }, refs.heading, refs.subtitle);

  refs.presets = el('div', {
    id: 'roi-presets',
    className: 'sec-tabs sec-roi-presets',
    role: 'group',
  });
  for (const key of ['side', 'startup', 'prod', 'arena']) {
    const btn = el('button', {
      className: 'sec-preset-btn',
      type: 'button',
      'data-preset': key,
      'aria-pressed': 'false',
    });
    refs.presetBtns[key] = btn;
    refs.presets.appendChild(btn);
  }
  refs.presets.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('[data-preset]') : null;
    if (!btn) return;
    const preset = btn.getAttribute('data-preset');
    if (preset === 'arena') {
      applyArenaPreset();
      syncInputValues(getState().roi, true);
      return;
    }
    const cfg = ROI_PRESETS[preset];
    if (cfg) {
      setRoiState({ ...cfg, preset });
      syncInputValues(getState().roi, true);
    }
  });

  const callsField = buildField({
    id: 'roi-daily-calls',
    rangeId: 'roi-daily-calls-range',
    min: ROI_LIMITS.callsMin,
    max: ROI_LIMITS.callsMax,
    step: 100,
    decimals: 0,
    labelElRef: 'callsLabel',
    inputElRef: 'callsInput',
    rangeElRef: 'callsRange',
    rangeLabelElRef: 'callsRangeLabel',
    hintElRef: 'callsHint',
    isLog: true,
  });
  const tokensField = buildField({
    id: 'roi-tokens',
    rangeId: 'roi-tokens-range',
    min: ROI_LIMITS.tokensMin,
    max: ROI_LIMITS.tokensMax,
    step: 1,
    decimals: 0,
    labelElRef: 'tokensLabel',
    inputElRef: 'tokensInput',
    rangeElRef: 'tokensRange',
    rangeLabelElRef: 'tokensRangeLabel',
    hintElRef: 'tokensHint',
    isLog: false,
  });
  const priceField = buildField({
    id: 'roi-price',
    rangeId: 'roi-price-range',
    min: ROI_LIMITS.priceMin,
    max: ROI_LIMITS.priceMax,
    step: 0.01,
    decimals: 2,
    labelElRef: 'priceLabel',
    inputElRef: 'priceInput',
    rangeElRef: 'priceRange',
    rangeLabelElRef: 'priceRangeLabel',
    hintElRef: 'priceHint',
    isLog: false,
  });
  const compileField = buildField({
    id: 'roi-compile',
    rangeId: 'roi-compile-range',
    min: ROI_LIMITS.compileMin,
    max: ROI_LIMITS.compileMax,
    step: 0.01,
    decimals: 2,
    labelElRef: 'compileLabel',
    inputElRef: 'compileInput',
    rangeElRef: 'compileRange',
    rangeLabelElRef: 'compileRangeLabel',
    hintElRef: 'compileHint',
    isLog: false,
  });

  // Two-way bindings (log slider for daily calls, linear pairs for tokens/price/compile)
  refs.callsRange.addEventListener('input', () => {
    const nextCalls = sliderToCalls(refs.callsRange.value);
    setRoiState({ dailyCalls: nextCalls, preset: null });
  });
  refs.callsInput.addEventListener('input', () => {
    const raw = Number(refs.callsInput.value);
    if (isFiniteNum(raw) && raw > 0) {
      const clamped = clamp(raw, ROI_LIMITS.callsMin, ROI_LIMITS.callsMax);
      refs.callsRange.value = String(callsToSlider(clamped));
      setRoiState({ dailyCalls: clamped, preset: null });
    }
  });
  refs.callsInput.addEventListener('change', () => {
    const raw = Number(refs.callsInput.value);
    const nextCalls = isFiniteNum(raw)
      ? clamp(Math.round(raw), ROI_LIMITS.callsMin, ROI_LIMITS.callsMax)
      : ROI_PRESETS.startup.dailyCalls;
    setRoiState({ dailyCalls: nextCalls, preset: null });
    syncInputValues(getState().roi, true);
  });

  bindLinearPair(refs.tokensInput, refs.tokensRange, 'tokens', ROI_LIMITS.tokensMin, ROI_LIMITS.tokensMax);
  bindLinearPair(refs.priceInput, refs.priceRange, 'price', ROI_LIMITS.priceMin, ROI_LIMITS.priceMax);
  bindLinearPair(refs.compileInput, refs.compileRange, 'compile', ROI_LIMITS.compileMin, ROI_LIMITS.compileMax);

  const inputsCol = el('div', { className: 'sec-roi-inputs' }, callsField, tokensField, priceField, compileField);

  refs.breakevenCallsLabel = el('span', { className: 'sec-kpi-label' });
  refs.breakevenCalls = el('strong', { id: 'roi-breakeven-calls', className: 'sec-kpi-value tabular-nums' });

  refs.breakevenTimeLabel = el('span', { className: 'sec-kpi-label' });
  refs.breakevenTime = el('strong', { id: 'roi-breakeven-time', className: 'sec-kpi-value tabular-nums' });

  refs.annualSavingsLabel = el('span', { className: 'sec-kpi-label' });
  refs.annualSavings = el('strong', { id: 'roi-annual-savings', className: 'sec-kpi-value tabular-nums' });

  refs.annualTokensLabel = el('span', { className: 'sec-kpi-label' });
  refs.annualTokens = el('strong', { id: 'roi-annual-tokens', className: 'sec-kpi-value tabular-nums' });

  const kpiGrid = el('div', { className: 'sec-kpi-grid' },
    el('div', { className: 'sec-kpi-card' }, refs.breakevenCallsLabel, refs.breakevenCalls),
    el('div', { className: 'sec-kpi-card' }, refs.breakevenTimeLabel, refs.breakevenTime),
    el('div', { className: 'sec-kpi-card' }, refs.annualSavingsLabel, refs.annualSavings),
    el('div', { className: 'sec-kpi-card' }, refs.annualTokensLabel, refs.annualTokens)
  );

  refs.compareBars = el('div', { id: 'roi-compare-bars', className: 'sec-roi-bars sec-bar-group' });
  refs.formulaNote = el('p', { id: 'roi-formula-note', className: 'sec-formula-note tabular-nums' });

  const outputsCol = el('div', { className: 'sec-roi-outputs' }, kpiGrid, refs.compareBars, refs.formulaNote);
  const grid = el('div', { className: 'sec-roi-grid' }, inputsCol, outputsCol);

  const ctaBar = el('div', { className: 'sec-cta-bar' }, refs.toArenaBtn);

  const section = el('section', { className: 'sec-view sec-roi', 'aria-labelledby': 'roi-heading' },
    head,
    refs.presets,
    grid,
    ctaBar
  );

  containerEl.appendChild(section);
  updateRoi(getState());
}

export function updateRoi(state) {
  if (!refs || !refs.container) return;
  const st = state || getState();
  const lang = st.lang === 'en' ? 'en' : 'zh';
  const roi = st.roi || ROI_PRESETS.startup;

  refs.heading.textContent = tr('roi_title', lang);
  refs.subtitle.textContent = tr('roi_lead', lang);
  refs.toArenaBtn.textContent = tr('roi_to_arena', lang);
  refs.presets.setAttribute('aria-label', tr('roi_presets_aria', lang));

  refs.presetBtns.side.textContent = tr('preset_side', lang);
  refs.presetBtns.startup.textContent = tr('preset_startup', lang);
  refs.presetBtns.prod.textContent = tr('preset_prod', lang);
  refs.presetBtns.arena.textContent = tr('preset_arena', lang);

  // Sync labels, sr-only range labels, and aria-labels on every input
  const fieldText = [
    ['calls', 'roi_daily_calls_label', 'roi_daily_calls_range_aria', 'roi_daily_calls_hint'],
    ['tokens', 'roi_tokens_label', 'roi_tokens_range_aria', 'roi_tokens_hint'],
    ['price', 'roi_price_label', 'roi_price_range_aria', 'roi_price_hint'],
    ['compile', 'roi_compile_label', 'roi_compile_range_aria', 'roi_compile_hint'],
  ];
  for (const [prefix, labelKey, rangeAriaKey, hintKey] of fieldText) {
    const labelText = tr(labelKey, lang);
    const rangeText = tr(rangeAriaKey, lang);
    refs[`${prefix}Label`].textContent = labelText;
    refs[`${prefix}Input`].setAttribute('aria-label', labelText);
    refs[`${prefix}RangeLabel`].textContent = rangeText;
    refs[`${prefix}Range`].setAttribute('aria-label', rangeText);
    refs[`${prefix}Hint`].textContent = tr(hintKey, lang);
  }

  refs.breakevenCallsLabel.textContent = tr('roi_breakeven_calls_label', lang);
  refs.breakevenTimeLabel.textContent = tr('roi_breakeven_time_label', lang);
  refs.annualSavingsLabel.textContent = tr('roi_annual_savings_label', lang);
  refs.annualTokensLabel.textContent = tr('roi_annual_tokens_label', lang);

  syncInputValues(roi, false);
  syncPresetButtons(roi.preset || null);

  const m = computeRoi(roi);

  refs.breakevenCalls.textContent = Number.isFinite(m.breakevenCalls) ? formatInt(m.breakevenCalls) : '∞';
  refs.breakevenCalls.classList.toggle('is-warning', !Number.isFinite(m.breakevenCalls));

  refs.breakevenTime.textContent = Number.isFinite(m.daysToBreakeven) ? formatPaybackDuration(m.daysToBreakeven, lang) : '∞';
  refs.breakevenTime.classList.toggle('is-warning', m.paybackOverYear);

  refs.annualSavings.textContent = formatUsd(m.annualNetSavingsUsd);
  refs.annualSavings.classList.toggle('is-warning', m.annualNetSavingsUsd < 0);

  refs.annualTokens.textContent = formatCompactTokens(m.annualTokensSaved);
  refs.annualTokens.setAttribute('title', `${formatInt(m.annualTokensSaved)} tokens`);

  // Linear Year-1 cost comparison bars
  clearNode(refs.compareBars);
  const maxCost = Math.max(m.compileCost, m.annualCloudUsd, 0.01);
  const compilePct = (m.compileCost / maxCost) * 100;
  const cloudPct = (m.annualCloudUsd / maxCost) * 100;

  const compileFill = el('div', { className: 'sec-bar-fill is-pure' });
  compileFill.style.width = `${(m.compileCost === 0 ? 0 : clamp(compilePct, 2, 100)).toFixed(2)}%`;
  if (m.compileCost === 0) compileFill.style.minWidth = '0';

  const cloudFill = el('div', { className: 'sec-bar-fill is-cloud' });
  cloudFill.style.width = `${(m.annualCloudUsd === 0 ? 0 : clamp(cloudPct, 2, 100)).toFixed(2)}%`;
  if (m.annualCloudUsd === 0) cloudFill.style.minWidth = '0';

  refs.compareBars.appendChild(el('div', { className: 'sec-bar-group-head' },
    el('span', { className: 'sec-bar-group-title', text: tr('roi_bars_title', lang) }),
    m.paybackOverYear ? el('span', { className: 'sec-badge sec-badge-amber', text: tr('roi_payback_warn', lang) }) : null
  ));
  refs.compareBars.appendChild(el('div', { className: 'sec-bar-row' },
    el('div', { className: 'sec-bar-label-line' },
      el('span', { className: 'sec-bar-label', text: tr('roi_bar_compile', lang) }),
      el('span', { className: 'sec-bar-value tabular-nums', text: formatUsd(m.compileCost) })
    ),
    el('div', { className: 'sec-bar-track' }, compileFill)
  ));
  refs.compareBars.appendChild(el('div', { className: 'sec-bar-row' },
    el('div', { className: 'sec-bar-label-line' },
      el('span', { className: 'sec-bar-label', text: tr('roi_bar_cloud', lang) }),
      el('span', { className: 'sec-bar-value tabular-nums', text: formatUsd(m.annualCloudUsd) })
    ),
    el('div', { className: 'sec-bar-track' }, cloudFill)
  ));

  // Formula note with per-call unit cost, annual volume, and optional active arena context
  if (m.costPerCall <= 0) {
    refs.formulaNote.textContent = tr('roi_zero_price', lang);
  } else {
    let note = `${tr('roi_formula_default', lang)} (${formatUnitCostUsd(m.costPerCall)}${tr('roi_per_call_unit', lang)} · ${formatInt(m.annualCalls)} ${tr('roi_calls_yr_unit', lang)})`;
    if (roi.preset === 'arena') {
      const trackLabel = getActiveArenaLabel(st);
      if (trackLabel) {
        note += ` · ${tr('roi_arena_synced_prefix', lang)}${trackLabel}`;
      }
    }
    if (m.paybackOverYear) {
      note += ` — ${tr('roi_payback_warn', lang)}.`;
    }
    refs.formulaNote.textContent = note;
  }
}
