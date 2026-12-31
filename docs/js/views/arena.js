/* CodeModels — M1 Max 3-Way Benchmark Arena, PyBot 586K Probe & Cross-Domain Leaderboard
 * Pure DOM creation (zero innerHTML) · Strict .sec-* classes · Bilingual ZH/EN with safe fallbacks
 */

import {
  getState,
  setArenaTab,
  updateRoi,
  navigateView,
  openModelDrawer,
} from '../core/state.js';
import {
  el,
  clearNode,
  copyText,
  safeUrl,
  clamp,
  isFiniteNum,
  showToast,
  formatInt,
  formatCompactTokens,
  formatUsd,
  formatLatencyUs,
  formatMs,
  formatMb,
} from '../core/dom.js';
import { t as i18nT } from '../data/i18n.js';
import { getReceipt, getColabReceipt, getModelById } from '../data/models.js';
import { CROSS_DOMAIN_LEADERBOARD } from '../data/benchmarks.js';

const ROI_ARENA_LIMITS = Object.freeze({
  callsMin: 1000,
  callsMax: 10000000,
  tokensMin: 1,
  tokensMax: 4000,
  priceMin: 0.05,
  priceMax: 30,
  compileMin: 0.05,
  compileMax: 50,
});

const FALLBACK_COPY = {
  zh: {
    arena_title: 'M1 Max & Colab T4 实测擂台',
    arena_lead: '对比纯代码产物、PyTorch CPU/MPS 与云端 API 在 Apple M1 Max 的实测指标，并公开 Google Colab T4 x86_64 真机多模型复现回执。',
    arena_unavailable: '未能加载实测回执数据，请检查 ./data/m1max_receipt.json。',
    arena_loading: '正在读取 M1 Max 实测回执与 64MB RSS 校准记录…',
    arena_tabs_aria: '实测赛道切换',
    arena_pybot_tab: 'PyBot 586K 探针',
    arena_colab_tab: 'Colab T4 · x86_64 实测 ({count})',
    arena_load_roi: '导入回本测算器',
    arena_roi_loaded: '已导入当前擂台参数至回本测算器',
    arena_roi_unavailable: '当前赛道缺少可用于测算的成本参数',
    arena_fastest_nn: '最快 NN',
    arena_scale_log: '对数刻度',
    arena_scale_linear: '线性刻度',
    arena_latency_title: '单次延迟 P50',
    arena_cold_title: '冷启动 P50（ms）',
    arena_rss_title: '隔离峰值 RSS（MB）',
    arena_cost_title: '每 10,000 次调用成本',
    arena_pure_label: 'Pure Code（纯代码）',
    arena_cpu_label: 'PyTorch CPU',
    arena_mps_label: 'PyTorch MPS',
    arena_cloud_label: 'Cloud LLM API',
    arena_col_variant: '方案',
    arena_col_cold: '冷启动 P50',
    arena_col_lat: '延迟 P50 / P95 / P99',
    arena_col_rss: '峰值 RSS',
    arena_col_quality: '任务质量',
    arena_col_cost10k: '10k 次成本 / Token',
    arena_offline_proven: '离线校验通过',
    arena_offline_unproven: '待离线校验',
    arena_compile_method: '编译方式',
    arena_compile_tokens: '编译 Token',
    arena_compile_cost: '编译成本',
    arena_breakeven: '回本调用',
    arena_loc: '产物代码行数',
    arena_calls_unit: '次',
    arena_lines_unit: '行',
    arena_vs_nn: 'vs PyTorch',
    arena_probe_title: '旗舰纯代码仓库实测探针',
    arena_probe_desc: '针对真实开源仓库在隔离进程下的冷启动、单次延迟、峰值 RSS 与 3 种子确定性验证。',
    arena_probe_cold: '冷启动 P50',
    arena_probe_lat: '延迟 P50',
    arena_probe_rss: '峰值 RSS',
    arena_probe_prompts: '测试 Prompt 数',
    arena_probe_det_ok: '3 种子确定性',
    arena_probe_det_warn: '确定性未确认',
    arena_probe_spec_loc: '非空代码行',
    arena_probe_spec_files: 'Python 文件',
    arena_probe_spec_modules: '已加载模块',
    arena_probe_spec_handlers: '处理器',
    arena_probe_spec_observers: '观察器',
    arena_probe_spec_weights: '权重文件',
    arena_probe_spec_net: '外网导入',
    arena_probe_spec_import: '热导入',
    arena_probe_spec_replies: '非空回复',
    arena_probe_spec_seeds: 'PYTHONHASHSEED',
    meta_hardware: '硬件',
    meta_stdlib: 'Stdlib',
    meta_torch: 'Torch',
    meta_mps: 'MPS',
    meta_mps_on: '可用',
    meta_mps_off: '不可用',
    meta_rss_cal: '64MB RSS 校准',
    meta_err: '误差',
    meta_passed: '通过',
    meta_failed: '未通过',
    meta_colab_label: 'Colab T4',
    meta_colab_passed_tpl: '{passed}/{total} 实测通过',
    colab_title: 'Google Colab T4 · x86_64 真机实测回执',
    colab_desc: '在真实 Linux x86_64 + Tesla T4 环境下独立克隆、编译并执行全部 22 项核心纯代码模型与离线编译工具；环境受阻或部分通过项均如实披露。',
    colab_passed_badge: '{passed} / {total} 实测通过',
    colab_hw_gpu: 'GPU',
    colab_hw_cpu: 'CPU / 内存',
    colab_hw_os: '系统',
    colab_hw_toolchain: '工具链',
    colab_hw_updated: '实测时间',
    colab_kpi_passed: '实测通过',
    colab_kpi_partial: '部分通过',
    colab_kpi_blocked: '环境受阻',
    colab_kpi_zero_check: '0 Token · 0 权重校验',
    colab_breakdown_tpl: '直接运行 {ready}/{readyTotal} · 编译工具 {comp}/{compTotal}',
    colab_filter_aria: '按实测状态筛选',
    colab_filter_all: '全部',
    colab_filter_passed: '实测通过',
    colab_filter_partial: '部分通过',
    colab_filter_blocked: '环境受阻',
    colab_col_model: '模型',
    colab_col_status: '实测状态',
    colab_col_mode: '运行环境',
    colab_col_latency: '延迟 P50',
    colab_col_rss: '峰值 RSS',
    colab_col_zero: '零权零 Token',
    colab_col_metric: '核心实测指标',
    colab_col_repro: '复现命令',
    colab_status_passed: '实测通过',
    colab_status_partial: '部分通过',
    colab_status_blocked: '环境受阻',
    colab_cat_ready: '直接运行',
    colab_cat_compiler: '编译工具',
    colab_gpu_badge: 'T4 GPU',
    colab_det_badge: '确定性',
    colab_cold_prefix: '冷启动 ',
    colab_zero_ok: '0T · 0W',
    colab_zero_check_fail: '需核验',
    colab_copy_repro: '复制',
    colab_repro_copied: '已复制 Colab 复现命令',
    colab_empty_filter: '当前筛选状态下暂无模型条目。',
    copied_short: '✓ 已复制',
    lb_title: '跨领域公开榜单胜负矩阵',
    lb_lead: '按结构化算法、控制、符号公式与稠密像素/深度任务如实对照：纯代码在可显式建模领域胜出或追平，在稠密像素与深度估计上仍落后神经网络。',
    lb_legend_aria: '胜负图例',
    lb_legend_win: '纯代码胜出',
    lb_legend_tie: '追平 / 持平',
    lb_legend_nn: '神经网络仍占优',
    lb_filter_aria: '按领域筛选榜单',
    lb_filter_all: '全部领域',
    lb_col_domain: '领域',
    lb_col_benchmark: '公开榜单',
    lb_col_model: '代表纯代码模型',
    lb_col_pure: '纯代码成绩',
    lb_col_neural: '神经网络基线',
    lb_col_verdict: '诚实判定',
    lb_verdict_win: '纯代码胜出',
    lb_verdict_tie: '追平基线',
    lb_verdict_nn: '神经网络仍占优',
    lb_empty: '跨领域榜单数据尚未就绪（等待 benchmarks.js 加载）。',
    lb_honest_limit: '诚实局限',
    lb_open_model_aria: '查看模型详情：',
    lb_summary_tpl: '{domains} 个领域 · {rows} 项榜单（纯代码胜 {wins} · 追平 {ties} · 神经网络占优 {nn}）',
  },
  en: {
    arena_title: 'Benchmark Arena · M1 Max & Colab T4',
    arena_lead: 'Comparing pure-code artifacts against PyTorch CPU/MPS and Cloud LLM APIs on Apple M1 Max, alongside live Google Colab T4 x86_64 verification receipts.',
    arena_unavailable: 'Could not load benchmark receipt. Check ./data/m1max_receipt.json.',
    arena_loading: 'Loading M1 Max benchmark receipt and 64MB RSS calibration…',
    arena_tabs_aria: 'Benchmark tracks',
    arena_pybot_tab: 'PyBot 586K Probe',
    arena_colab_tab: 'Colab T4 · x86_64 ({count})',
    arena_load_roi: 'Load into ROI Calculator',
    arena_roi_loaded: 'Loaded active arena parameters into ROI calculator',
    arena_roi_unavailable: 'This track has no cost parameters to load into ROI',
    arena_fastest_nn: 'fastest NN',
    arena_scale_log: 'Log scale',
    arena_scale_linear: 'Linear scale',
    arena_latency_title: 'Single-Call Latency P50',
    arena_cold_title: 'Cold Start P50 (ms)',
    arena_rss_title: 'Isolated Peak RSS (MB)',
    arena_cost_title: 'Cost per 10,000 Calls',
    arena_pure_label: 'Pure Code',
    arena_cpu_label: 'PyTorch CPU',
    arena_mps_label: 'PyTorch MPS',
    arena_cloud_label: 'Cloud LLM API',
    arena_col_variant: 'Variant',
    arena_col_cold: 'Cold Start P50',
    arena_col_lat: 'Latency P50 / P95 / P99',
    arena_col_rss: 'Peak RSS',
    arena_col_quality: 'Task Quality',
    arena_col_cost10k: '10k Calls Cost / Tokens',
    arena_offline_proven: 'Offline proven',
    arena_offline_unproven: 'Offline unproven',
    arena_compile_method: 'Method',
    arena_compile_tokens: 'Compile tokens',
    arena_compile_cost: 'Compile cost',
    arena_breakeven: 'Break-even',
    arena_loc: 'Artifact LOC',
    arena_calls_unit: 'calls',
    arena_lines_unit: 'LOC',
    arena_vs_nn: 'vs PyTorch',
    arena_probe_title: 'Flagship Pure-Code Repo Probe',
    arena_probe_desc: 'Isolated-process measurements of cold start, single-call latency, peak RSS, and 3-seed determinism on real repositories.',
    arena_probe_cold: 'Cold Start P50',
    arena_probe_lat: 'Latency P50',
    arena_probe_rss: 'Peak RSS',
    arena_probe_prompts: 'Prompts Tested',
    arena_probe_det_ok: '3-seed deterministic',
    arena_probe_det_warn: 'Determinism unverified',
    arena_probe_spec_loc: 'Non-blank LOC',
    arena_probe_spec_files: 'Python files',
    arena_probe_spec_modules: 'Modules loaded',
    arena_probe_spec_handlers: 'Handlers',
    arena_probe_spec_observers: 'Observers',
    arena_probe_spec_weights: 'Weight files',
    arena_probe_spec_net: 'Network imports',
    arena_probe_spec_import: 'Warm import',
    arena_probe_spec_replies: 'Non-empty replies',
    arena_probe_spec_seeds: 'PYTHONHASHSEED',
    meta_hardware: 'Hardware',
    meta_stdlib: 'Stdlib',
    meta_torch: 'Torch',
    meta_mps: 'MPS',
    meta_mps_on: 'available',
    meta_mps_off: 'unavailable',
    meta_rss_cal: '64MB RSS probe',
    meta_err: 'err',
    meta_passed: 'passed',
    meta_failed: 'failed',
    meta_colab_label: 'Colab T4',
    meta_colab_passed_tpl: '{passed}/{total} passed',
    colab_title: 'Google Colab T4 · x86_64 Live Verification Receipt',
    colab_desc: 'Genuine clones, native builds, and execution benchmarks across 22 core pure-code models and offline compilers on Linux x86_64 + Tesla T4; partial and blocked runs are reported honestly.',
    colab_passed_badge: '{passed} / {total} Passed',
    colab_hw_gpu: 'GPU',
    colab_hw_cpu: 'CPU / RAM',
    colab_hw_os: 'OS',
    colab_hw_toolchain: 'Toolchain',
    colab_hw_updated: 'Verified',
    colab_kpi_passed: 'Passed',
    colab_kpi_partial: 'Partial',
    colab_kpi_blocked: 'Blocked',
    colab_kpi_zero_check: '0 Tokens · 0 Weights',
    colab_breakdown_tpl: 'Ready {ready}/{readyTotal} · Compilers {comp}/{compTotal}',
    colab_filter_aria: 'Filter verification rows by status',
    colab_filter_all: 'All',
    colab_filter_passed: 'Passed',
    colab_filter_partial: 'Partial',
    colab_filter_blocked: 'Blocked',
    colab_col_model: 'Model',
    colab_col_status: 'Status',
    colab_col_mode: 'Runtime Mode',
    colab_col_latency: 'P50 Latency',
    colab_col_rss: 'Peak RSS',
    colab_col_zero: '0 Tok / 0 W',
    colab_col_metric: 'Key Verified Metric',
    colab_col_repro: 'Repro Cmd',
    colab_status_passed: 'Passed',
    colab_status_partial: 'Partial',
    colab_status_blocked: 'Blocked',
    colab_cat_ready: 'Ready to Run',
    colab_cat_compiler: 'Compiler',
    colab_gpu_badge: 'T4 GPU',
    colab_det_badge: 'Deterministic',
    colab_cold_prefix: 'Cold ',
    colab_zero_ok: '0T · 0W',
    colab_zero_check_fail: 'Audit',
    colab_copy_repro: 'Copy',
    colab_repro_copied: 'Copied Colab repro command',
    colab_empty_filter: 'No verification entries match this status filter.',
    copied_short: '✓ Copied',
    lb_title: 'Cross-Domain Public Leaderboard Matrix',
    lb_lead: 'Honest comparison across structured algorithms, control, symbolic laws, and dense pixel/depth tasks: pure code beats or ties neural nets where structure is explicit, while still trailing on dense vision and depth.',
    lb_legend_aria: 'Verdict legend',
    lb_legend_win: 'Pure code wins',
    lb_legend_tie: 'Tie / parity',
    lb_legend_nn: 'Neural still leads',
    lb_filter_aria: 'Filter leaderboard by domain',
    lb_filter_all: 'All domains',
    lb_col_domain: 'Domain',
    lb_col_benchmark: 'Benchmark',
    lb_col_model: 'Representative Pure-Code Model',
    lb_col_pure: 'Pure-Code Score',
    lb_col_neural: 'Neural Baseline',
    lb_col_verdict: 'Honest Verdict',
    lb_verdict_win: 'Pure code wins',
    lb_verdict_tie: 'Tie / parity',
    lb_verdict_nn: 'Neural still leads',
    lb_empty: 'Cross-domain leaderboard data is not ready yet (awaiting benchmarks.js).',
    lb_honest_limit: 'Honest limit',
    lb_open_model_aria: 'Open model card: ',
    lb_summary_tpl: '{domains} domains · {rows} benchmarks ({wins} pure-code wins · {ties} ties · {nn} neural leads)',
  },
};

function tr(key, lang) {
  const safeLang = lang === 'en' ? 'en' : 'zh';
  if (typeof i18nT === 'function') {
    const val = i18nT(key, safeLang);
    if (typeof val === 'string' && val.trim() && val !== key) {
      return val;
    }
  }
  return FALLBACK_COPY[safeLang][key] || FALLBACK_COPY.zh[key] || key;
}

function pickText(obj, zhKeys, enKeys, lang, fallback = '') {
  if (!obj || typeof obj !== 'object') return fallback;
  const primary = lang === 'en' ? enKeys : zhKeys;
  const secondary = lang === 'en' ? zhKeys : enKeys;
  for (const k of primary) {
    if (typeof obj[k] === 'string' && obj[k].trim()) return obj[k].trim();
  }
  for (const k of secondary) {
    if (typeof obj[k] === 'string' && obj[k].trim()) return obj[k].trim();
  }
  return fallback;
}

function formatScoreValue(raw) {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (isFiniteNum(raw)) return String(raw);
  return '—';
}

function computeArenaRoiPatch(arena) {
  if (!arena || typeof arena !== 'object') return null;
  const ledger = arena.compile_ledger || {};
  const cloud = arena.cloud_llm_api || {};
  const patch = { preset: 'arena' };
  let appliedAny = false;

  if (isFiniteNum(ledger.compile_cost_usd) && ledger.compile_cost_usd > 0) {
    patch.compile = clamp(ledger.compile_cost_usd, ROI_ARENA_LIMITS.compileMin, ROI_ARENA_LIMITS.compileMax);
    appliedAny = true;
  }
  if (isFiniteNum(cloud.tokens_per_call) && cloud.tokens_per_call > 0) {
    patch.tokens = clamp(Math.round(cloud.tokens_per_call), ROI_ARENA_LIMITS.tokensMin, ROI_ARENA_LIMITS.tokensMax);
    appliedAny = true;
  }
  if (isFiniteNum(cloud.cost_10k_usd) && isFiniteNum(cloud.tokens_10k) && cloud.tokens_10k > 0) {
    const impliedPrice = cloud.cost_10k_usd / (cloud.tokens_10k / 1000000);
    if (isFiniteNum(impliedPrice) && impliedPrice > 0) {
      patch.price = clamp(Number(impliedPrice.toFixed(2)), ROI_ARENA_LIMITS.priceMin, ROI_ARENA_LIMITS.priceMax);
      appliedAny = true;
    }
  }
  return appliedAny ? patch : null;
}

function classifyVerdict(row, benchmarkText) {
  if (!row || typeof row !== 'object') return 'win';
  const explicitRaw = String(
    row.verdict || row.winner || row.status || row.verdict_type || row.verdictType || row.outcome || ''
  ).trim().toLowerCase();
  if (explicitRaw) {
    if (/^(nn|neural|neural_wins|neural_leads|nn_leads|nn_wins|baseline|loss|trail|behind|limitation|honest_limit)$/.test(explicitRaw)) {
      return 'nn';
    }
    if (/^(tie|draw|parity|equal|match|even)$/.test(explicitRaw)) {
      return 'tie';
    }
    if (/^(pure|pure_code|code|pure_win|pure_wins|code_wins|win|wins|beat|beats)$/.test(explicitRaw)) {
      return 'win';
    }
  }
  if (
    row.neural_leads === true ||
    row.nn_leads === true ||
    row.nn_wins === true ||
    row.is_limitation === true ||
    row.honest_limit === true ||
    row.is_honest_limit === true ||
    row.pure_wins === false
  ) {
    return 'nn';
  }
  if (row.is_tie === true || row.tie === true) {
    return 'tie';
  }
  const text = [
    explicitRaw,
    row.verdict_zh,
    row.verdictZh,
    row.verdict_en,
    row.verdictEn,
  ]
    .filter((v) => typeof v === 'string')
    .join(' ')
    .toLowerCase();

  if (/神经网络.*(占优|领先|胜)|纯代码.*(落后|短板|不足)|\b(nn_wins|neural_wins|nn_leads|neural_leads)\b|neural\s*(still\s*)?(leads|wins|better|ahead)|trails?\s*neural|nn\s*(leads|wins|still)/.test(text)) {
    return 'nn';
  }
  if (/追平|持平|打平|等价|\b(tie|draw|parity)\b/.test(text)) {
    return 'tie';
  }
  if (/纯代码.*(胜|赢|超|领先)|胜出|超越|\b(pure_wins|code_wins)\b|pure[\s-]?code\s*(wins|beats|leads)|\b(beats|outperforms|wins)\b/.test(text)) {
    return 'win';
  }
  const benchLower = String(benchmarkText || '').toLowerCase();
  if (/camvid|nyu\s*depth/.test(benchLower)) {
    return 'nn';
  }
  return 'win';
}

function normalizeModelRefs(row, lang) {
  const refs = [];
  const pushRef = (id, label) => {
    const cleanId = typeof id === 'string' && id.trim() ? id.trim() : null;
    const modelObj = cleanId ? getModelById(cleanId) : null;
    const cleanLabel = (typeof label === 'string' && label.trim())
      ? label.trim()
      : (modelObj ? (modelObj.name || cleanId) : (cleanId || ''));
    if (cleanId || cleanLabel) {
      refs.push({ id: cleanId, label: cleanLabel });
    }
  };

  if (Array.isArray(row.models) && row.models.length > 0) {
    for (const item of row.models) {
      if (typeof item === 'string') {
        pushRef(item, '');
      } else if (item && typeof item === 'object') {
        const id = item.id || item.model_id || item.modelId || null;
        const label = pickText(item, ['name_zh', 'label_zh', 'name', 'label'], ['name_en', 'label_en', 'name', 'label'], lang, '');
        pushRef(id, label);
      }
    }
    return refs;
  }

  const singleId = row.model_id || row.modelId || row.representative_id || row.representativeId || row.rep_id || row.entry_id || null;
  const singleLabel = pickText(
    row,
    ['model_name_zh', 'representative_zh', 'model_zh', 'model_name', 'modelName', 'representative', 'representative_model', 'model'],
    ['model_name_en', 'representative_en', 'model_en', 'model_name', 'modelName', 'representative', 'representative_model', 'model'],
    lang,
    ''
  );
  if (singleId || singleLabel) {
    pushRef(singleId, singleLabel);
    return refs;
  }

  if (Array.isArray(row.model_ids) && row.model_ids.length > 0) {
    for (const id of row.model_ids) {
      pushRef(id, '');
    }
  }
  return refs;
}

function normalizeLeaderboard(raw, lang) {
  const flat = [];
  const pushRow = (row, parentDomain) => {
    if (!row || typeof row !== 'object') return;
    const domainId = String(
      row.domain_id || row.domainId || row.domain_key || (typeof row.domain === 'string' ? row.domain : '') ||
      (parentDomain && (parentDomain.id || parentDomain.domain_id || parentDomain.domainId || parentDomain.key)) ||
      'general'
    ).trim();

    const domainLabel = pickText(
      row,
      ['domain_zh', 'domainZh', 'domain_label_zh', 'domain_name_zh'],
      ['domain_en', 'domainEn', 'domain_label_en', 'domain_name_en'],
      lang,
      parentDomain
        ? pickText(parentDomain, ['label_zh', 'title_zh', 'name_zh', 'domain_zh', 'title', 'name'], ['label_en', 'title_en', 'name_en', 'domain_en', 'title', 'name'], lang, domainId)
        : (typeof row.domain === 'string' && row.domain.trim() ? row.domain.trim() : domainId)
    );

    const benchmark = pickText(
      row,
      ['benchmark_zh', 'benchmarkZh', 'task_zh', 'name_zh', 'benchmark', 'bench', 'task', 'name'],
      ['benchmark_en', 'benchmarkEn', 'task_en', 'name_en', 'benchmark', 'bench', 'task', 'name'],
      lang,
      '—'
    );
    const metric = pickText(
      row,
      ['metric_zh', 'metricZh', 'metric'],
      ['metric_en', 'metricEn', 'metric'],
      lang,
      ''
    );

    const pureScore = formatScoreValue(
      row.pure_score ?? row.pureScore ?? row.code_score ?? row.codeScore ?? row.score_pure ?? row.pure_code_score ?? row.pure
    );
    const neuralScore = formatScoreValue(
      row.neural_baseline ?? row.neuralBaseline ?? row.nn_score ?? row.nnScore ?? row.nn_baseline ?? row.neural_score ?? row.baseline ?? row.neural
    );
    const verdict = classifyVerdict(row, benchmark);
    const isHonestLimit = Boolean(row.is_honest_limit ?? row.honest_limit ?? row.is_limitation);
    const verdictLabel = pickText(
      row,
      ['verdict_zh', 'verdictZh'],
      ['verdict_en', 'verdictEn'],
      lang,
      verdict === 'nn' ? tr('lb_verdict_nn', lang) : (verdict === 'tie' ? tr('lb_verdict_tie', lang) : tr('lb_verdict_win', lang))
    );
    const note = pickText(
      row,
      ['note_zh', 'noteZh', 'detail_zh', 'comment_zh', 'note'],
      ['note_en', 'noteEn', 'detail_en', 'comment_en', 'note'],
      lang,
      ''
    );

    const modelRefs = normalizeModelRefs(row, lang);
    flat.push({
      domainId,
      domainLabel,
      benchmark,
      metric,
      modelRefs,
      pureScore,
      neuralScore,
      verdict,
      isHonestLimit,
      verdictLabel,
      note,
    });
  };

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const nested = item.rows || item.benchmarks || item.items || item.entries;
      if (Array.isArray(nested)) {
        for (const sub of nested) pushRow(sub, item);
      } else {
        pushRow(item, null);
      }
    }
  } else if (raw && typeof raw === 'object') {
    const groups = raw.domains || raw.groups || raw.rows || raw.items;
    if (Array.isArray(groups)) {
      for (const grp of groups) {
        if (!grp || typeof grp !== 'object') continue;
        const nested = grp.rows || grp.benchmarks || grp.items || grp.entries;
        if (Array.isArray(nested)) {
          for (const sub of nested) pushRow(sub, grp);
        } else {
          pushRow(grp, null);
        }
      }
    }
  }

  const domains = [];
  const seenDomains = new Set();
  for (const r of flat) {
    if (!seenDomains.has(r.domainId)) {
      seenDomains.add(r.domainId);
      domains.push({ id: r.domainId, label: r.domainLabel });
    }
  }
  return { rows: flat, domains };
}

function formatColabLatencyMs(ms) {
  if (!isFiniteNum(ms)) return '—';
  if (ms < 0.001) {
    const ns = ms * 1e6;
    return (ns < 10 ? ns.toFixed(1) : Math.round(ns).toString()) + ' ns';
  }
  if (ms < 1) {
    const us = ms * 1000;
    const text = us < 10
      ? us.toFixed(2).replace(/0$/, '')
      : (us < 100 ? us.toFixed(1) : Math.round(us).toString());
    return text + ' µs';
  }
  if (ms < 1000) {
    const text = ms < 10
      ? ms.toFixed(2)
      : (ms < 100 ? ms.toFixed(1) : Math.round(ms).toLocaleString('en-US'));
    return text + ' ms';
  }
  return (ms / 1000).toFixed(2) + ' s';
}

function formatColabTimestamp(iso) {
  if (typeof iso !== 'string' || !iso.trim()) return '';
  const match = iso.trim().match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (match) return match[1] + ' ' + match[2] + ' UTC';
  return iso.trim().slice(0, 16);
}

function formatVramMb(mb) {
  if (!isFiniteNum(mb) || mb <= 0) return '';
  if (mb >= 1024) {
    const gb = mb / 1024;
    return (Math.abs(gb - Math.round(gb)) < 0.05 ? Math.round(gb).toString() : gb.toFixed(1)) + ' GB';
  }
  return Math.round(mb) + ' MB';
}

function hasColabEntries(colabReceipt) {
  return Boolean(colabReceipt && Array.isArray(colabReceipt.entries) && colabReceipt.entries.length > 0);
}

function getTabCount(receipt, colabReceipt) {
  const arenas = receipt && Array.isArray(receipt.arenas) ? receipt.arenas : [];
  const probes = receipt && Array.isArray(receipt.flagship_repo_probes) ? receipt.flagship_repo_probes : [];
  return arenas.length + (probes.length > 0 ? 1 : 0) + (hasColabEntries(colabReceipt) ? 1 : 0);
}

/* Module-local DOM handles & lightweight render cache */
const refs = {
  container: null,
  heading: null,
  subtitle: null,
  meta: null,
  tabs: null,
  panel: null,
  lbHeading: null,
  lbSubtitle: null,
  lbLegend: null,
  lbSummary: null,
  lbFilters: null,
  lbBody: null,
};
let activeLbDomain = 'all';
let activeColabFilter = 'all';
let pendingFocusTabIdx = null;
let lastRenderKey = '';

function buildBarGroup(title, items, formatter, lang) {
  const positives = items
    .filter((it) => isFiniteNum(it.value) && it.value > 0)
    .map((it) => it.value);
  const minPos = positives.length ? Math.min(...positives) : 0;
  const maxPos = positives.length ? Math.max(...positives) : 0;
  const useLog = minPos > 0 && maxPos > 0 && maxPos / minPos > 20;

  const head = el(
    'div',
    { className: 'sec-bar-group-head' },
    el('h3', { className: 'sec-bar-group-title', text: title }),
    el('span', {
      className: 'sec-bar-scale',
      text: positives.length > 1 ? tr(useLog ? 'arena_scale_log' : 'arena_scale_linear', lang) : '',
    })
  );

  const group = el('div', { className: 'sec-bar-group' }, head);

  for (const it of items) {
    let pct = 0;
    if (isFiniteNum(it.value) && it.value > 0 && maxPos > 0) {
      if (useLog) {
        const denom = Math.log10(maxPos / minPos);
        pct = denom > 0 ? 12 + 88 * (Math.log10(it.value / minPos) / denom) : 100;
      } else {
        pct = (it.value / maxPos) * 100;
      }
    }

    const fill = el('div', { className: 'sec-bar-fill' + (it.cls ? ' ' + it.cls : '') });
    const isZero = it.value === 0 || !isFiniteNum(it.value);
    fill.style.width = (isZero ? 0 : clamp(pct, 2, 100)).toFixed(2) + '%';
    if (isZero) {
      fill.style.minWidth = '0';
    }

    const labelChildren = [it.label];
    if (it.tag) {
      labelChildren.push(' ');
      labelChildren.push(el('span', { className: 'sec-badge sec-badge-slate', text: it.tag }));
    }

    const displayVal = it.display !== undefined
      ? it.display
      : (isFiniteNum(it.value) ? formatter(it.value) : '—');

    group.appendChild(
      el(
        'div',
        { className: 'sec-bar-row' },
        el(
          'div',
          { className: 'sec-bar-label-line' },
          el('span', { className: 'sec-bar-label' }, labelChildren),
          el('span', { className: 'sec-bar-value tabular-nums', text: displayVal })
        ),
        el('div', { className: 'sec-bar-track' }, fill)
      )
    );
  }
  return group;
}

function renderMeta(receipt, colabReceipt, state) {
  if (!refs.meta) return;
  clearNode(refs.meta);
  const lang = state.lang;

  if (!receipt && !hasColabEntries(colabReceipt)) {
    const msg = state.dataStatus === 'loading' ? tr('arena_loading', lang) : tr('arena_unavailable', lang);
    refs.meta.appendChild(el('span', { className: 'sec-meta-chip', text: msg }));
    return;
  }

  if (receipt) {
    const hw = receipt.hardware || {};
    const cal = receipt.rss_calibration || {};

    const chipParts = [hw.chip, hw.arch, isFiniteNum(hw.ram_gb) ? hw.ram_gb.toFixed(0) + ' GB' : ''].filter(Boolean);
    refs.meta.appendChild(
      el(
        'span',
        { className: 'sec-meta-chip' },
        el('span', { text: tr('meta_hardware', lang) + ': ' }),
        el('strong', { text: chipParts.join(' · ') || '—' })
      )
    );

    if (hw.python_stdlib) {
      refs.meta.appendChild(
        el(
          'span',
          { className: 'sec-meta-chip' },
          el('span', { text: tr('meta_stdlib', lang) + ': ' }),
          el('strong', { className: 'tabular-nums', text: 'Python ' + hw.python_stdlib })
        )
      );
    }

    if (hw.torch_version || hw.python_torch) {
      const torchDesc = [hw.torch_version || '', hw.python_torch ? 'Py ' + hw.python_torch : ''].filter(Boolean).join(' · ');
      refs.meta.appendChild(
        el(
          'span',
          { className: 'sec-meta-chip' },
          el('span', { text: tr('meta_torch', lang) + ': ' }),
          el('strong', { className: 'tabular-nums', text: torchDesc })
        )
      );
    }

    refs.meta.appendChild(
      el(
        'span',
        { className: 'sec-meta-chip' },
        el('span', { text: tr('meta_mps', lang) + ': ' }),
        el('strong', { text: tr(hw.mps_available ? 'meta_mps_on' : 'meta_mps_off', lang) })
      )
    );

    if (isFiniteNum(cal.delta_rss_mb)) {
      let calText = 'Δ ' + cal.delta_rss_mb.toFixed(1) + ' MB';
      if (isFiniteNum(cal.relative_error_pct)) {
        calText += ' (' + cal.relative_error_pct.toFixed(2) + '% ' + tr('meta_err', lang) + ')';
      }
      calText += ' · ' + tr(cal.passed === true ? 'meta_passed' : 'meta_failed', lang);
      refs.meta.appendChild(
        el(
          'span',
          { className: 'sec-meta-chip' },
          el('span', { text: tr('meta_rss_cal', lang) + ': ' }),
          el('strong', { className: 'tabular-nums', text: calText })
        )
      );
    }
  }

  if (hasColabEntries(colabReceipt)) {
    const sum = colabReceipt.summary || {};
    const total = isFiniteNum(sum.target_count) ? sum.target_count : colabReceipt.entries.length;
    const passed = isFiniteNum(sum.passed)
      ? sum.passed
      : colabReceipt.entries.filter((e) => e.status === 'passed').length;
    const colabText = tr('meta_colab_passed_tpl', lang)
      .replace('{passed}', String(passed))
      .replace('{total}', String(total));
    refs.meta.appendChild(
      el(
        'span',
        { className: 'sec-meta-chip' },
        el('span', { text: tr('meta_colab_label', lang) + ': ' }),
        el('strong', { className: 'tabular-nums', text: colabText })
      )
    );
  }
}

function renderTabs(receipt, colabReceipt, activeIdx, lang) {
  if (!refs.tabs) return 'arena-tab-0';
  clearNode(refs.tabs);
  refs.tabs.setAttribute('aria-label', tr('arena_tabs_aria', lang));

  const arenas = receipt && Array.isArray(receipt.arenas) ? receipt.arenas : [];
  const probes = receipt && Array.isArray(receipt.flagship_repo_probes) ? receipt.flagship_repo_probes : [];
  const hasColab = hasColabEntries(colabReceipt);
  const totalTabs = arenas.length + (probes.length > 0 ? 1 : 0) + (hasColab ? 1 : 0);
  if (totalTabs === 0) return '';

  const clampedIdx = activeIdx >= 0 && activeIdx < totalTabs ? activeIdx : 0;
  let activeTabId = 'arena-tab-' + clampedIdx;

  arenas.forEach((arena, idx) => {
    const active = clampedIdx === idx;
    const label = lang === 'en'
      ? (arena.title_en || arena.arena_id)
      : (arena.title_zh || arena.title_en || arena.arena_id);
    const id = 'arena-tab-' + idx;
    if (active) activeTabId = id;
    refs.tabs.appendChild(
      el('button', {
        id,
        className: 'sec-tab' + (active ? ' is-active' : ''),
        type: 'button',
        role: 'tab',
        'aria-selected': active ? 'true' : 'false',
        'aria-controls': 'arena-panel',
        tabindex: active ? '0' : '-1',
        text: label,
        onClick: () => {
          if (idx === clampedIdx) return;
          pendingFocusTabIdx = idx;
          setArenaTab(idx);
        },
      })
    );
  });

  if (probes.length > 0) {
    const probeIdx = arenas.length;
    const probeActive = clampedIdx === probeIdx;
    const id = 'arena-tab-probes';
    if (probeActive) activeTabId = id;
    refs.tabs.appendChild(
      el('button', {
        id,
        className: 'sec-tab' + (probeActive ? ' is-active' : ''),
        type: 'button',
        role: 'tab',
        'aria-selected': probeActive ? 'true' : 'false',
        'aria-controls': 'arena-panel',
        tabindex: probeActive ? '0' : '-1',
        text: tr('arena_pybot_tab', lang),
        onClick: () => {
          if (probeIdx === clampedIdx) return;
          pendingFocusTabIdx = probeIdx;
          setArenaTab(probeIdx);
        },
      })
    );
  }

  if (hasColab) {
    const colabIdx = arenas.length + (probes.length > 0 ? 1 : 0);
    const colabActive = clampedIdx === colabIdx;
    const id = 'arena-tab-colab';
    if (colabActive) activeTabId = id;
    const colabTotal = colabReceipt.entries.length;
    refs.tabs.appendChild(
      el('button', {
        id,
        className: 'sec-tab' + (colabActive ? ' is-active' : ''),
        type: 'button',
        role: 'tab',
        'data-arena-tab': 'colab',
        'aria-selected': colabActive ? 'true' : 'false',
        'aria-controls': 'arena-panel',
        tabindex: colabActive ? '0' : '-1',
        text: tr('arena_colab_tab', lang).replace('{count}', String(colabTotal)),
        onClick: () => {
          if (colabIdx === clampedIdx) return;
          pendingFocusTabIdx = colabIdx;
          setArenaTab(colabIdx);
        },
      })
    );
  }

  if (pendingFocusTabIdx !== null) {
    const buttons = refs.tabs.querySelectorAll('[role="tab"]');
    const targetBtn = buttons[pendingFocusTabIdx];
    pendingFocusTabIdx = null;
    if (targetBtn && typeof targetBtn.focus === 'function') {
      targetBtn.focus();
    }
  }

  return activeTabId;
}

function renderProbePanel(probes, lang) {
  if (!refs.panel) return;
  refs.panel.appendChild(
    el(
      'div',
      { className: 'sec-arena-summary' },
      el(
        'div',
        { className: 'sec-arena-headline' },
        el('div', { className: 'sec-arena-title', text: tr('arena_probe_title', lang) }),
        el('div', { className: 'sec-arena-sub', text: tr('arena_probe_desc', lang) })
      )
    )
  );

  const list = el('div', { className: 'sec-probe-list' });
  for (const probe of probes) {
    const repoHref = probe.repo_full_name ? safeUrl('https://github.com/' + probe.repo_full_name) : null;
    const repoTitle = repoHref
      ? el('a', {
          className: 'sec-model-link',
          href: repoHref,
          target: '_blank',
          rel: 'noopener noreferrer',
          text: probe.repo_full_name,
        })
      : el('strong', { text: probe.repo_full_name || probe.id || 'probe' });

    const head = el(
      'div',
      { className: 'sec-probe-head' },
      repoTitle,
      probe.verified_commit
        ? el('span', { className: 'sec-badge sec-badge-slate tabular-nums', text: String(probe.verified_commit).slice(0, 12) })
        : null,
      el('span', {
        className: 'sec-badge ' + (probe.deterministic_3seed ? 'sec-badge-ink' : 'sec-badge-amber'),
        text: tr(probe.deterministic_3seed ? 'arena_probe_det_ok' : 'arena_probe_det_warn', lang),
      })
    );

    const metrics = el(
      'div',
      { className: 'sec-probe-metrics' },
      el(
        'div',
        { className: 'sec-probe-metric' },
        el('span', { className: 'sec-probe-metric-label', text: tr('arena_probe_cold', lang) }),
        el('strong', { className: 'sec-probe-metric-value tabular-nums', text: formatMs(probe.cold_start_p50_ms) })
      ),
      el(
        'div',
        { className: 'sec-probe-metric' },
        el('span', { className: 'sec-probe-metric-label', text: tr('arena_probe_lat', lang) }),
        el('strong', { className: 'sec-probe-metric-value tabular-nums', text: formatMs(probe.latency_p50_ms) })
      ),
      el(
        'div',
        { className: 'sec-probe-metric' },
        el('span', { className: 'sec-probe-metric-label', text: tr('arena_probe_rss', lang) }),
        el('strong', { className: 'sec-probe-metric-value tabular-nums', text: formatMb(probe.peak_rss_mb) })
      ),
      el(
        'div',
        { className: 'sec-probe-metric' },
        el('span', { className: 'sec-probe-metric-label', text: tr('arena_probe_prompts', lang) }),
        el('strong', { className: 'sec-probe-metric-value tabular-nums', text: formatInt(probe.prompts_tested) })
      )
    );

    const specParts = [];
    if (isFiniteNum(probe.loc)) {
      specParts.push(tr('arena_probe_spec_loc', lang) + ': ' + formatInt(probe.loc));
    }
    if (isFiniteNum(probe.py_files)) {
      specParts.push(tr('arena_probe_spec_files', lang) + ': ' + formatInt(probe.py_files));
    }
    if (isFiniteNum(probe.modules_loaded)) {
      specParts.push(tr('arena_probe_spec_modules', lang) + ': ' + formatInt(probe.modules_loaded));
    }
    if (isFiniteNum(probe.handlers_loaded)) {
      specParts.push(tr('arena_probe_spec_handlers', lang) + ': ' + formatInt(probe.handlers_loaded));
    }
    if (isFiniteNum(probe.observers_loaded)) {
      specParts.push(tr('arena_probe_spec_observers', lang) + ': ' + formatInt(probe.observers_loaded));
    }
    if (isFiniteNum(probe.weight_files)) {
      specParts.push(tr('arena_probe_spec_weights', lang) + ': ' + formatInt(probe.weight_files));
    }
    if (isFiniteNum(probe.network_imports_count)) {
      specParts.push(tr('arena_probe_spec_net', lang) + ': ' + formatInt(probe.network_imports_count));
    }
    if (isFiniteNum(probe.import_ms)) {
      specParts.push(tr('arena_probe_spec_import', lang) + ': ' + formatMs(probe.import_ms));
    }
    if (isFiniteNum(probe.non_empty_replies) && isFiniteNum(probe.prompts_tested)) {
      specParts.push(tr('arena_probe_spec_replies', lang) + ': ' + formatInt(probe.non_empty_replies) + '/' + formatInt(probe.prompts_tested));
    }
    if (Array.isArray(probe.hash_seeds_tested) && probe.hash_seeds_tested.length > 0) {
      specParts.push(tr('arena_probe_spec_seeds', lang) + ': ' + probe.hash_seeds_tested.join('/'));
    }

    list.appendChild(
      el(
        'article',
        { className: 'sec-probe-card' },
        head,
        metrics,
        specParts.length ? el('p', { className: 'sec-arena-sub tabular-nums', text: specParts.join(' · ') }) : null,
        probe.notes ? el('p', { className: 'sec-arena-sub', text: probe.notes }) : null
      )
    );
  }
  refs.panel.appendChild(list);
}

function renderColabPanel(colabReceipt, lang) {
  if (!refs.panel || !hasColabEntries(colabReceipt)) return;

  const entries = colabReceipt.entries;
  const hw = colabReceipt.hardware || {};
  const sum = colabReceipt.summary || {};

  const totalCount = isFiniteNum(sum.target_count) ? sum.target_count : entries.length;
  const passedCount = isFiniteNum(sum.passed) ? sum.passed : entries.filter((e) => e.status === 'passed').length;
  const partialCount = isFiniteNum(sum.partial) ? sum.partial : entries.filter((e) => e.status === 'partial').length;
  const blockedCount = isFiniteNum(sum.blocked) ? sum.blocked : entries.filter((e) => e.status === 'blocked').length;
  const readyPassed = isFiniteNum(sum.l1_passed)
    ? sum.l1_passed
    : entries.filter((e) => e.tier === 'L1_artifact' && e.status === 'passed').length;
  const readyTotal = isFiniteNum(sum.l1_total)
    ? sum.l1_total
    : entries.filter((e) => e.tier === 'L1_artifact').length;
  const compPassed = isFiniteNum(sum.l2_passed)
    ? sum.l2_passed
    : entries.filter((e) => e.tier === 'L2_factory' && e.status === 'passed').length;
  const compTotal = isFiniteNum(sum.l2_total)
    ? sum.l2_total
    : entries.filter((e) => e.tier === 'L2_factory').length;
  const zeroCheckedCount = entries.filter(
    (e) => Number(e.runtime_tokens || 0) === 0 && e.runtime_nn_weights === false
  ).length;

  const passedBadgeText = tr('colab_passed_badge', lang)
    .replace('{passed}', String(passedCount))
    .replace('{total}', String(totalCount));

  refs.panel.appendChild(
    el(
      'div',
      { className: 'sec-arena-summary' },
      el(
        'div',
        { className: 'sec-arena-headline' },
        el('div', { className: 'sec-arena-title', text: tr('colab_title', lang) }),
        el('div', { className: 'sec-arena-sub', text: tr('colab_desc', lang) })
      ),
      el('span', { className: 'sec-speedup-badge tabular-nums', text: passedBadgeText })
    )
  );

  // Colab Hardware & Toolchain Strip
  const hwStrip = el('div', { className: 'sec-meta-row sec-colab-hw' });
  const gpuParts = [
    hw.gpu_name || '',
    formatVramMb(hw.gpu_vram_mb),
    hw.cuda_version ? 'CUDA ' + hw.cuda_version : '',
  ].filter(Boolean);
  if (gpuParts.length > 0) {
    hwStrip.appendChild(
      el(
        'span',
        { className: 'sec-meta-chip' },
        el('span', { text: tr('colab_hw_gpu', lang) + ': ' }),
        el('strong', { className: 'tabular-nums', text: gpuParts.join(' · ') })
      )
    );
  }

  const cpuParts = [
    hw.arch || '',
    hw.cpu_model ? String(hw.cpu_model).replace(/\s+/g, ' ').trim() : '',
    isFiniteNum(hw.cpu_cores) ? hw.cpu_cores + ' vCPU' : '',
    isFiniteNum(hw.ram_gb) ? hw.ram_gb.toFixed(1) + ' GB RAM' : '',
  ].filter(Boolean);
  if (cpuParts.length > 0) {
    hwStrip.appendChild(
      el(
        'span',
        { className: 'sec-meta-chip' },
        el('span', { text: tr('colab_hw_cpu', lang) + ': ' }),
        el('strong', { className: 'tabular-nums', text: cpuParts.join(' · ') })
      )
    );
  }

  if (hw.os) {
    hwStrip.appendChild(
      el(
        'span',
        { className: 'sec-meta-chip' },
        el('span', { text: tr('colab_hw_os', lang) + ': ' }),
        el('strong', { text: String(hw.os) })
      )
    );
  }

  const gccShort = hw.gcc_version
    ? ((String(hw.gcc_version).match(/\b(\d+\.\d+(?:\.\d+)?)\b/) || [])[1] || String(hw.gcc_version).trim())
    : '';
  const nodeShort = hw.node_version ? String(hw.node_version).trim().replace(/^v/i, '') : '';
  const toolParts = [
    hw.python_version ? 'Python ' + String(hw.python_version).trim() : '',
    gccShort ? 'GCC ' + gccShort : '',
    nodeShort ? 'Node ' + nodeShort : '',
  ].filter(Boolean);
  if (toolParts.length > 0) {
    hwStrip.appendChild(
      el(
        'span',
        { className: 'sec-meta-chip' },
        el('span', { text: tr('colab_hw_toolchain', lang) + ': ' }),
        el('strong', { className: 'tabular-nums', text: toolParts.join(' · ') })
      )
    );
  }

  const tsText = formatColabTimestamp(colabReceipt.generated_at);
  if (tsText) {
    hwStrip.appendChild(
      el(
        'span',
        { className: 'sec-meta-chip' },
        el('span', { text: tr('colab_hw_updated', lang) + ': ' }),
        el('strong', { className: 'tabular-nums', text: tsText })
      )
    );
  }
  if (hwStrip.childNodes.length > 0) {
    refs.panel.appendChild(hwStrip);
  }

  // 4-KPI Summary Grid
  const breakdownText = tr('colab_breakdown_tpl', lang)
    .replace('{ready}', String(readyPassed))
    .replace('{readyTotal}', String(readyTotal))
    .replace('{comp}', String(compPassed))
    .replace('{compTotal}', String(compTotal));

  refs.panel.appendChild(
    el(
      'div',
      { className: 'sec-probe-metrics sec-colab-kpis' },
      el(
        'div',
        { className: 'sec-probe-metric' },
        el('span', { className: 'sec-probe-metric-label', text: tr('colab_kpi_passed', lang) }),
        el('strong', { className: 'sec-probe-metric-value tabular-nums', text: `${passedCount} / ${totalCount}` }),
        el('span', { className: 'sec-colab-kpi-sub tabular-nums', text: breakdownText })
      ),
      el(
        'div',
        { className: 'sec-probe-metric' },
        el('span', { className: 'sec-probe-metric-label', text: tr('colab_kpi_partial', lang) }),
        el('strong', { className: 'sec-probe-metric-value tabular-nums', text: String(partialCount) })
      ),
      el(
        'div',
        { className: 'sec-probe-metric' },
        el('span', { className: 'sec-probe-metric-label', text: tr('colab_kpi_blocked', lang) }),
        el('strong', { className: 'sec-probe-metric-value tabular-nums', text: String(blockedCount) })
      ),
      el(
        'div',
        { className: 'sec-probe-metric' },
        el('span', { className: 'sec-probe-metric-label', text: tr('colab_kpi_zero_check', lang) }),
        el('strong', { className: 'sec-probe-metric-value tabular-nums', text: `${zeroCheckedCount} / ${totalCount}` })
      )
    )
  );

  // Status Filter Bar (borderless .sec-tab buttons)
  if (
    activeColabFilter !== 'all' &&
    activeColabFilter !== 'passed' &&
    activeColabFilter !== 'partial' &&
    activeColabFilter !== 'blocked'
  ) {
    activeColabFilter = 'all';
  }
  const filterItems = [
    { id: 'all', label: tr('colab_filter_all', lang), count: entries.length },
    { id: 'passed', label: tr('colab_filter_passed', lang), count: passedCount },
    { id: 'partial', label: tr('colab_filter_partial', lang), count: partialCount },
    { id: 'blocked', label: tr('colab_filter_blocked', lang), count: blockedCount },
  ];
  const filterBar = el('div', {
    className: 'sec-lb-filters sec-colab-filters',
    role: 'group',
    'aria-label': tr('colab_filter_aria', lang),
  });
  for (const fi of filterItems) {
    const isActive = activeColabFilter === fi.id;
    filterBar.appendChild(
      el('button', {
        className: 'sec-tab' + (isActive ? ' is-active' : ''),
        type: 'button',
        'data-colab-filter': fi.id,
        'aria-pressed': isActive ? 'true' : 'false',
        text: `${fi.label} (${fi.count})`,
        onClick: () => {
          if (activeColabFilter === fi.id) return;
          activeColabFilter = fi.id;
          lastRenderKey = '';
          updateArena(getState());
        },
      })
    );
  }
  refs.panel.appendChild(filterBar);

  // Filterable Table of all 22 models
  const visibleEntries = activeColabFilter === 'all'
    ? entries
    : entries.filter((e) => e.status === activeColabFilter);

  if (visibleEntries.length === 0) {
    refs.panel.appendChild(el('p', { className: 'sec-fallback', text: tr('colab_empty_filter', lang) }));
    return;
  }

  const tbody = el('tbody');
  for (const entry of visibleEntries) {
    const modelObj = getModelById(entry.id);
    const displayName = (modelObj && modelObj.name) || entry.id;
    const catLabel = entry.tier === 'L2_factory'
      ? tr('colab_cat_compiler', lang)
      : tr('colab_cat_ready', lang);
    const shortSha = entry.verified_commit ? String(entry.verified_commit).slice(0, 8) : '';

    const modelBtn = el('button', {
      className: 'sec-model-link',
      type: 'button',
      'aria-label': tr('lb_open_model_aria', lang) + displayName,
      text: displayName,
      onClick: () => openModelDrawer(entry.id, 'overview', modelBtn),
    });

    const metaParts = [entry.repo_full_name || '', shortSha, catLabel].filter(Boolean);
    const modelCell = el(
      'td',
      null,
      modelBtn,
      metaParts.length > 0
        ? el('div', { className: 'sec-colab-sub tabular-nums', text: metaParts.join(' · ') })
        : null
    );

    const statusKey = entry.status === 'passed'
      ? 'colab_status_passed'
      : (entry.status === 'partial' ? 'colab_status_partial' : 'colab_status_blocked');
    const statusCls = entry.status === 'passed'
      ? 'sec-badge sec-badge-ink'
      : 'sec-badge sec-badge-amber';

    const statusCell = el(
      'td',
      null,
      el(
        'div',
        { className: 'sec-colab-badges' },
        el('span', { className: statusCls, text: tr(statusKey, lang) }),
        entry.used_gpu === true
          ? el('span', { className: 'sec-badge sec-badge-slate', text: tr('colab_gpu_badge', lang) })
          : null
      )
    );

    const modeCell = el(
      'td',
      null,
      el('div', { className: 'sec-colab-mode', text: entry.execution_mode || '—' }),
      entry.deterministic === true
        ? el('div', { className: 'sec-colab-sub', text: tr('colab_det_badge', lang) })
        : null
    );

    const latCell = el(
      'td',
      { className: 'tabular-nums' },
      el('div', { text: formatColabLatencyMs(entry.latency_p50_ms) }),
      isFiniteNum(entry.cold_start_ms)
        ? el('div', {
            className: 'sec-colab-sub tabular-nums',
            text: tr('colab_cold_prefix', lang) + formatColabLatencyMs(entry.cold_start_ms),
          })
        : null
    );

    const rssCell = el('td', {
      className: 'tabular-nums',
      text: isFiniteNum(entry.peak_rss_mb) ? formatMb(entry.peak_rss_mb) : '—',
    });

    const isZeroClean = Number(entry.runtime_tokens || 0) === 0 && entry.runtime_nn_weights === false;
    const zeroCell = el(
      'td',
      null,
      el('span', {
        className: 'sec-badge ' + (isZeroClean ? 'sec-badge-slate' : 'sec-badge-amber'),
        text: isZeroClean ? tr('colab_zero_ok', lang) : tr('colab_zero_check_fail', lang),
      })
    );

    const metricText = lang === 'en'
      ? (entry.key_metric_en || entry.key_metric_zh || '—')
      : (entry.key_metric_zh || entry.key_metric_en || '—');
    const metricCell = el(
      'td',
      null,
      el('div', { className: 'sec-colab-metric', text: metricText }),
      entry.error_reason
        ? el('div', { className: 'sec-colab-err', text: String(entry.error_reason) })
        : null
    );

    const reproCmd = typeof entry.repro_cmd === 'string' ? entry.repro_cmd.trim() : '';
    let reproCell;
    if (reproCmd) {
      const copyBtn = el('button', {
        className: 'sec-btn-ghost sec-colab-copy',
        type: 'button',
        text: tr('colab_copy_repro', lang),
        onClick: () => copyText(reproCmd, copyBtn, tr('colab_repro_copied', lang), tr('copied_short', lang)),
      });
      reproCell = el(
        'td',
        null,
        el(
          'div',
          { className: 'sec-colab-repro' },
          el('code', { className: 'sec-colab-cmd', title: reproCmd, text: reproCmd }),
          copyBtn
        )
      );
    } else {
      reproCell = el('td', { text: '—' });
    }

    tbody.appendChild(
      el(
        'tr',
        { 'data-colab-id': entry.id, 'data-colab-status': entry.status || '' },
        modelCell,
        statusCell,
        modeCell,
        latCell,
        rssCell,
        zeroCell,
        metricCell,
        reproCell
      )
    );
  }

  refs.panel.appendChild(
    el(
      'div',
      { className: 'sec-table-scroll' },
      el(
        'table',
        { className: 'sec-table sec-colab-table' },
        el(
          'thead',
          null,
          el(
            'tr',
            null,
            el('th', { scope: 'col', text: tr('colab_col_model', lang) }),
            el('th', { scope: 'col', text: tr('colab_col_status', lang) }),
            el('th', { scope: 'col', text: tr('colab_col_mode', lang) }),
            el('th', { scope: 'col', text: tr('colab_col_latency', lang) }),
            el('th', { scope: 'col', text: tr('colab_col_rss', lang) }),
            el('th', { scope: 'col', text: tr('colab_col_zero', lang) }),
            el('th', { scope: 'col', text: tr('colab_col_metric', lang) }),
            el('th', { scope: 'col', text: tr('colab_col_repro', lang) })
          )
        ),
        tbody
      )
    )
  );
}

function latTriple(obj) {
  if (!obj) return '—';
  const p50 = formatLatencyUs(obj.latency_p50_us);
  const p95 = isFiniteNum(obj.latency_p95_us) ? formatLatencyUs(obj.latency_p95_us) : '—';
  const p99 = isFiniteNum(obj.latency_p99_us) ? formatLatencyUs(obj.latency_p99_us) : '—';
  return p50 + ' / ' + p95 + ' / ' + p99;
}

function renderArenaPanel(receipt, colabReceipt, activeIdx, activeTabId, state) {
  if (!refs.panel) return;
  clearNode(refs.panel);
  if (activeTabId) {
    refs.panel.setAttribute('aria-labelledby', activeTabId);
  } else {
    refs.panel.removeAttribute('aria-labelledby');
  }

  const lang = state.lang;
  const arenas = receipt && Array.isArray(receipt.arenas) ? receipt.arenas : [];
  const probes = receipt && Array.isArray(receipt.flagship_repo_probes) ? receipt.flagship_repo_probes : [];
  const hasColab = hasColabEntries(colabReceipt);
  const totalTabs = arenas.length + (probes.length > 0 ? 1 : 0) + (hasColab ? 1 : 0);

  if (totalTabs === 0) {
    refs.panel.appendChild(
      el('p', {
        className: 'sec-fallback',
        text: state.dataStatus === 'loading' ? tr('arena_loading', lang) : tr('arena_unavailable', lang),
      })
    );
    return;
  }

  const clampedIdx = activeIdx >= 0 && activeIdx < totalTabs ? activeIdx : 0;
  const probeIdx = probes.length > 0 ? arenas.length : -1;
  const colabIdx = hasColab ? arenas.length + (probes.length > 0 ? 1 : 0) : -1;

  if (hasColab && clampedIdx === colabIdx) {
    renderColabPanel(colabReceipt, lang);
    return;
  }
  if (probes.length > 0 && clampedIdx === probeIdx) {
    renderProbePanel(probes, lang);
    return;
  }

  const arena = arenas[clampedIdx];
  if (!arena) return;

  const pure = arena.pure_code || {};
  const cpu = arena.pytorch_cpu || {};
  const mps = arena.pytorch_mps || {};
  const cloud = arena.cloud_llm_api || null;
  const ledger = arena.compile_ledger || {};
  const fastest = String(arena.pytorch_fastest_device || '').toLowerCase();

  const title = lang === 'en'
    ? (arena.title_en || arena.arena_id)
    : (arena.title_zh || arena.title_en || arena.arena_id);
  const subParts = [];
  if (arena.artifact_path) subParts.push(arena.artifact_path);
  if (isFiniteNum(arena.artifact_loc)) subParts.push(arena.artifact_loc + ' ' + tr('arena_lines_unit', lang));
  if (arena.artifact_sha256) subParts.push('sha256:' + String(arena.artifact_sha256).slice(0, 8));
  subParts.push(tr(arena.offline_proven ? 'arena_offline_proven' : 'arena_offline_unproven', lang));

  const speedupText = isFiniteNum(arena.speedup_vs_fastest_nn_x)
    ? arena.speedup_vs_fastest_nn_x.toFixed(1) + '× ' + tr('arena_vs_nn', lang) + (fastest ? ' ' + fastest.toUpperCase() : '')
    : '—';

  refs.panel.appendChild(
    el(
      'div',
      { className: 'sec-arena-summary' },
      el(
        'div',
        { className: 'sec-arena-headline' },
        el('div', { className: 'sec-arena-title', text: title }),
        el('div', { className: 'sec-arena-sub tabular-nums', text: subParts.join(' · ') })
      ),
      el('span', { className: 'sec-speedup-badge tabular-nums', text: speedupText })
    )
  );

  const latencyItems = [
    { label: tr('arena_pure_label', lang), value: pure.latency_p50_us, cls: 'is-pure' },
    { label: tr('arena_cpu_label', lang), value: cpu.latency_p50_us, cls: 'is-cpu', tag: fastest === 'cpu' ? tr('arena_fastest_nn', lang) : '' },
    { label: tr('arena_mps_label', lang), value: mps.latency_p50_us, cls: 'is-mps', tag: fastest === 'mps' ? tr('arena_fastest_nn', lang) : '' },
  ];
  if (cloud && isFiniteNum(cloud.latency_p50_us)) {
    latencyItems.push({ label: tr('arena_cloud_label', lang), value: cloud.latency_p50_us, cls: 'is-cloud' });
  }

  const coldItems = [
    { label: tr('arena_pure_label', lang), value: pure.cold_start_p50_ms, cls: 'is-pure' },
    { label: tr('arena_cpu_label', lang), value: cpu.cold_start_p50_ms, cls: 'is-cpu', tag: fastest === 'cpu' ? tr('arena_fastest_nn', lang) : '' },
    { label: tr('arena_mps_label', lang), value: mps.cold_start_p50_ms, cls: 'is-mps', tag: fastest === 'mps' ? tr('arena_fastest_nn', lang) : '' },
  ];

  const rssItems = [
    { label: tr('arena_pure_label', lang), value: pure.peak_rss_mb, cls: 'is-pure' },
    { label: tr('arena_cpu_label', lang), value: cpu.peak_rss_mb, cls: 'is-cpu', tag: fastest === 'cpu' ? tr('arena_fastest_nn', lang) : '' },
    { label: tr('arena_mps_label', lang), value: mps.peak_rss_mb, cls: 'is-mps', tag: fastest === 'mps' ? tr('arena_fastest_nn', lang) : '' },
  ];

  const pureCost = isFiniteNum(pure.cost_10k_usd) ? pure.cost_10k_usd : 0;
  const costItems = [
    {
      label: tr('arena_pure_label', lang),
      value: pureCost,
      cls: 'is-pure',
      display: formatUsd(pureCost) + ' / 0 tok',
    },
  ];
  if (cloud && isFiniteNum(cloud.cost_10k_usd)) {
    costItems.push({
      label: tr('arena_cloud_label', lang),
      value: cloud.cost_10k_usd,
      cls: 'is-cloud',
      display: formatUsd(cloud.cost_10k_usd) + (isFiniteNum(cloud.tokens_10k) ? ' / ' + formatCompactTokens(cloud.tokens_10k) + ' tok' : ''),
    });
  }

  refs.panel.appendChild(
    el(
      'div',
      { className: 'sec-bars-grid' },
      buildBarGroup(tr('arena_latency_title', lang), latencyItems, formatLatencyUs, lang),
      buildBarGroup(tr('arena_cold_title', lang), coldItems, formatMs, lang),
      buildBarGroup(tr('arena_rss_title', lang), rssItems, formatMb, lang),
      buildBarGroup(tr('arena_cost_title', lang), costItems, formatUsd, lang)
    )
  );

  const tbody = el('tbody');
  tbody.appendChild(
    el(
      'tr',
      null,
      el('td', { text: tr('arena_pure_label', lang) }),
      el('td', { className: 'tabular-nums', text: formatMs(pure.cold_start_p50_ms) }),
      el('td', { className: 'tabular-nums', text: latTriple(pure) }),
      el('td', { className: 'tabular-nums', text: formatMb(pure.peak_rss_mb) }),
      el('td', { text: pure.quality_display || '—' }),
      el('td', { className: 'tabular-nums', text: formatUsd(pureCost) + ' / 0' })
    )
  );

  tbody.appendChild(
    el(
      'tr',
      null,
      el(
        'td',
        null,
        tr('arena_cpu_label', lang),
        fastest === 'cpu' ? ' ' : null,
        fastest === 'cpu' ? el('span', { className: 'sec-badge sec-badge-slate', text: tr('arena_fastest_nn', lang) }) : null
      ),
      el('td', { className: 'tabular-nums', text: formatMs(cpu.cold_start_p50_ms) }),
      el('td', { className: 'tabular-nums', text: latTriple(cpu) }),
      el('td', { className: 'tabular-nums', text: formatMb(cpu.peak_rss_mb) }),
      el('td', { text: cpu.quality_display || '—' }),
      el('td', { className: 'tabular-nums', text: '—' })
    )
  );

  tbody.appendChild(
    el(
      'tr',
      null,
      el(
        'td',
        null,
        tr('arena_mps_label', lang),
        fastest === 'mps' ? ' ' : null,
        fastest === 'mps' ? el('span', { className: 'sec-badge sec-badge-slate', text: tr('arena_fastest_nn', lang) }) : null
      ),
      el('td', { className: 'tabular-nums', text: formatMs(mps.cold_start_p50_ms) }),
      el('td', { className: 'tabular-nums', text: latTriple(mps) }),
      el('td', { className: 'tabular-nums', text: formatMb(mps.peak_rss_mb) }),
      el('td', { text: mps.quality_display || '—' }),
      el('td', { className: 'tabular-nums', text: '—' })
    )
  );

  if (cloud) {
    const cloudCost = formatUsd(cloud.cost_10k_usd) + (isFiniteNum(cloud.tokens_10k) ? ' / ' + formatCompactTokens(cloud.tokens_10k) : '');
    tbody.appendChild(
      el(
        'tr',
        null,
        el('td', { text: tr('arena_cloud_label', lang) }),
        el('td', { className: 'tabular-nums', text: '—' }),
        el('td', { className: 'tabular-nums', text: formatLatencyUs(cloud.latency_p50_us) }),
        el('td', { className: 'tabular-nums', text: '—' }),
        el('td', { text: cloud.model_reference || '—' }),
        el('td', { className: 'tabular-nums', text: cloudCost })
      )
    );
  }

  refs.panel.appendChild(
    el(
      'div',
      { className: 'sec-table-scroll' },
      el(
        'table',
        { className: 'sec-table' },
        el(
          'thead',
          null,
          el(
            'tr',
            null,
            el('th', { scope: 'col', text: tr('arena_col_variant', lang) }),
            el('th', { scope: 'col', text: tr('arena_col_cold', lang) }),
            el('th', { scope: 'col', text: tr('arena_col_lat', lang) }),
            el('th', { scope: 'col', text: tr('arena_col_rss', lang) }),
            el('th', { scope: 'col', text: tr('arena_col_quality', lang) }),
            el('th', { scope: 'col', text: tr('arena_col_cost10k', lang) })
          )
        ),
        tbody
      )
    )
  );

  const ledgerItems = el('div', { className: 'sec-ledger-items tabular-nums' });
  if (ledger.method) {
    ledgerItems.appendChild(el('span', null, tr('arena_compile_method', lang) + ': ', el('strong', { text: ledger.method })));
  }
  if (isFiniteNum(ledger.compile_tokens)) {
    ledgerItems.appendChild(el('span', null, tr('arena_compile_tokens', lang) + ': ', el('strong', { text: formatInt(ledger.compile_tokens) })));
  }
  if (isFiniteNum(ledger.compile_cost_usd)) {
    ledgerItems.appendChild(el('span', null, tr('arena_compile_cost', lang) + ': ', el('strong', { text: formatUsd(ledger.compile_cost_usd) })));
  }
  if (isFiniteNum(ledger.breakeven_calls)) {
    ledgerItems.appendChild(el('span', null, tr('arena_breakeven', lang) + ': ', el('strong', { text: formatInt(ledger.breakeven_calls) + ' ' + tr('arena_calls_unit', lang) })));
  }
  if (isFiniteNum(arena.artifact_loc)) {
    ledgerItems.appendChild(el('span', null, tr('arena_loc', lang) + ': ', el('strong', { text: formatInt(arena.artifact_loc) + ' ' + tr('arena_lines_unit', lang) })));
  }

  const roiBtn = el('button', {
    className: 'sec-btn-primary',
    type: 'button',
    text: tr('arena_load_roi', lang),
    onClick: () => {
      const patch = computeArenaRoiPatch(arena);
      if (!patch) {
        showToast(tr('arena_roi_unavailable', lang));
        return;
      }
      updateRoi(patch);
      showToast(tr('arena_roi_loaded', lang));
      navigateView('roi');
    },
  });

  refs.panel.appendChild(el('div', { className: 'sec-ledger-foot' }, ledgerItems, roiBtn));
}

function renderLeaderboard(lang) {
  if (!refs.lbHeading || !refs.lbSubtitle || !refs.lbLegend || !refs.lbFilters || !refs.lbBody || !refs.lbSummary) {
    return;
  }

  refs.lbHeading.textContent = tr('lb_title', lang);
  refs.lbSubtitle.textContent = tr('lb_lead', lang);

  clearNode(refs.lbLegend);
  refs.lbLegend.setAttribute('aria-label', tr('lb_legend_aria', lang));
  refs.lbLegend.appendChild(el('span', { className: 'sec-badge sec-badge-ink', text: tr('lb_legend_win', lang) }));
  refs.lbLegend.appendChild(el('span', { className: 'sec-badge sec-badge-slate', text: tr('lb_legend_tie', lang) }));
  refs.lbLegend.appendChild(el('span', { className: 'sec-badge sec-badge-amber', text: tr('lb_legend_nn', lang) }));

  const { rows, domains } = normalizeLeaderboard(CROSS_DOMAIN_LEADERBOARD, lang);
  if (activeLbDomain !== 'all' && !domains.some((d) => d.id === activeLbDomain)) {
    activeLbDomain = 'all';
  }

  clearNode(refs.lbFilters);
  refs.lbFilters.setAttribute('aria-label', tr('lb_filter_aria', lang));
  if (domains.length > 1) {
    refs.lbFilters.hidden = false;
    refs.lbFilters.appendChild(
      el('button', {
        className: 'sec-tab' + (activeLbDomain === 'all' ? ' is-active' : ''),
        type: 'button',
        'aria-pressed': activeLbDomain === 'all' ? 'true' : 'false',
        text: tr('lb_filter_all', lang) + ' (' + rows.length + ')',
        onClick: () => {
          activeLbDomain = 'all';
          lastRenderKey = '';
          renderLeaderboard(getState().lang);
        },
      })
    );
    for (const dom of domains) {
      const count = rows.filter((r) => r.domainId === dom.id).length;
      const isActive = activeLbDomain === dom.id;
      refs.lbFilters.appendChild(
        el('button', {
          className: 'sec-tab' + (isActive ? ' is-active' : ''),
          type: 'button',
          'aria-pressed': isActive ? 'true' : 'false',
          text: dom.label + ' (' + count + ')',
          onClick: () => {
            activeLbDomain = dom.id;
            lastRenderKey = '';
            renderLeaderboard(getState().lang);
          },
        })
      );
    }
  } else {
    refs.lbFilters.hidden = true;
  }

  const wins = rows.filter((r) => r.verdict === 'win').length;
  const ties = rows.filter((r) => r.verdict === 'tie').length;
  const nn = rows.filter((r) => r.verdict === 'nn').length;
  refs.lbSummary.textContent = rows.length
    ? tr('lb_summary_tpl', lang)
        .replace('{domains}', String(domains.length))
        .replace('{rows}', String(rows.length))
        .replace('{wins}', String(wins))
        .replace('{ties}', String(ties))
        .replace('{nn}', String(nn))
    : '';
  refs.lbSummary.hidden = rows.length === 0;

  clearNode(refs.lbBody);
  if (rows.length === 0) {
    refs.lbBody.appendChild(el('p', { className: 'sec-fallback', text: tr('lb_empty', lang) }));
    return;
  }

  const visibleRows = activeLbDomain === 'all'
    ? rows
    : rows.filter((r) => r.domainId === activeLbDomain);

  const tbody = el('tbody');
  for (const row of visibleRows) {
    const modelCellChildren = [];
    if (row.modelRefs.length === 0) {
      modelCellChildren.push('—');
    } else {
      row.modelRefs.forEach((m, idx) => {
        if (idx > 0) modelCellChildren.push(', ');
        if (m.id) {
          const btn = el('button', {
            className: 'sec-model-link',
            type: 'button',
            'aria-label': tr('lb_open_model_aria', lang) + (m.label || m.id),
            text: m.label || m.id,
            onClick: () => openModelDrawer(m.id, 'overview', btn),
          });
          modelCellChildren.push(btn);
        } else {
          modelCellChildren.push(el('span', { text: m.label }));
        }
      });
    }

    const badgeCls = row.verdict === 'nn'
      ? 'sec-badge sec-badge-amber sec-verdict-nn'
      : (row.verdict === 'tie' ? 'sec-badge sec-badge-slate sec-verdict-tie' : 'sec-badge sec-badge-ink sec-verdict-win');

    const verdictCell = el(
      'td',
      null,
      el('span', { className: badgeCls, text: row.verdictLabel }),
      row.isHonestLimit && row.verdict !== 'nn' ? ' ' : null,
      row.isHonestLimit && row.verdict !== 'nn'
        ? el('span', { className: 'sec-badge sec-badge-amber', text: tr('lb_honest_limit', lang) })
        : null,
      row.note ? el('div', { className: 'sec-arena-sub', text: row.note }) : null
    );

    const benchmarkCell = el(
      'td',
      null,
      el('div', { text: row.benchmark }),
      row.metric ? el('div', { className: 'sec-lb-metric', text: row.metric }) : null
    );

    tbody.appendChild(
      el(
        'tr',
        null,
        el('td', { text: row.domainLabel }),
        benchmarkCell,
        el('td', null, modelCellChildren),
        el('td', { className: 'tabular-nums', text: row.pureScore }),
        el('td', { className: 'tabular-nums', text: row.neuralScore }),
        verdictCell
      )
    );
  }

  refs.lbBody.appendChild(
    el(
      'div',
      { className: 'sec-table-scroll' },
      el(
        'table',
        { className: 'sec-table sec-lb-table' },
        el(
          'thead',
          null,
          el(
            'tr',
            null,
            el('th', { scope: 'col', text: tr('lb_col_domain', lang) }),
            el('th', { scope: 'col', text: tr('lb_col_benchmark', lang) }),
            el('th', { scope: 'col', text: tr('lb_col_model', lang) }),
            el('th', { scope: 'col', text: tr('lb_col_pure', lang) }),
            el('th', { scope: 'col', text: tr('lb_col_neural', lang) }),
            el('th', { scope: 'col', text: tr('lb_col_verdict', lang) })
          )
        ),
        tbody
      )
    )
  );
}

function handleTabKeydown(e) {
  const receipt = getReceipt();
  const colabReceipt = getColabReceipt();
  const total = getTabCount(receipt, colabReceipt);
  if (total === 0) return;

  const current = getState().arenaTab;
  const safeCur = current >= 0 && current < total ? current : 0;
  let nextIdx = null;

  if (e.key === 'ArrowRight') nextIdx = (safeCur + 1) % total;
  else if (e.key === 'ArrowLeft') nextIdx = (safeCur - 1 + total) % total;
  else if (e.key === 'Home') nextIdx = 0;
  else if (e.key === 'End') nextIdx = total - 1;

  if (nextIdx === null) return;
  e.preventDefault();
  pendingFocusTabIdx = nextIdx;
  if (nextIdx === safeCur) {
    const buttons = refs.tabs ? refs.tabs.querySelectorAll('[role="tab"]') : [];
    pendingFocusTabIdx = null;
    if (buttons[nextIdx]) buttons[nextIdx].focus();
    return;
  }
  setArenaTab(nextIdx);
}

export function mountArena(containerEl) {
  if (!containerEl) return;
  refs.container = containerEl;
  clearNode(containerEl);

  refs.heading = el('h1', { id: 'arena-heading', className: 'sec-title' });
  refs.subtitle = el('p', { className: 'sec-subtitle' });
  refs.meta = el('div', { id: 'arena-meta', className: 'sec-meta-row' });

  refs.tabs = el('div', {
    id: 'arena-tabs',
    className: 'sec-tabs',
    role: 'tablist',
    onKeydown: handleTabKeydown,
  });

  refs.panel = el('div', {
    id: 'arena-panel',
    className: 'sec-panel',
    role: 'tabpanel',
    tabindex: '0',
  });

  refs.lbHeading = el('h2', { id: 'leaderboard-heading', className: 'sec-title' });
  refs.lbSubtitle = el('p', { className: 'sec-subtitle' });
  refs.lbLegend = el('div', { className: 'sec-lb-legend', role: 'group' });
  refs.lbSummary = el('p', { className: 'sec-arena-sub tabular-nums' });
  refs.lbFilters = el('div', { className: 'sec-lb-filters', role: 'group' });
  refs.lbBody = el('div');

  const leaderboard = el(
    'section',
    { className: 'sec-leaderboard', 'aria-labelledby': 'leaderboard-heading' },
    el(
      'header',
      { className: 'sec-lb-head' },
      el('div', null, refs.lbHeading, refs.lbSubtitle),
      refs.lbLegend
    ),
    refs.lbFilters,
    refs.lbSummary,
    refs.lbBody
  );

  const root = el(
    'section',
    { className: 'sec-view sec-arena', 'aria-labelledby': 'arena-heading' },
    el('header', { className: 'sec-head' }, refs.heading, refs.subtitle, refs.meta),
    refs.tabs,
    refs.panel,
    leaderboard
  );

  containerEl.appendChild(root);
  lastRenderKey = '';
  updateArena(getState());
}

export function updateArena(state) {
  if (!refs.container || !refs.heading) return;
  const st = state || getState();
  const lang = st.lang === 'en' ? 'en' : 'zh';
  const receipt = getReceipt();
  const colabReceipt = getColabReceipt();
  const lbLen = Array.isArray(CROSS_DOMAIN_LEADERBOARD)
    ? CROSS_DOMAIN_LEADERBOARD.length
    : (CROSS_DOMAIN_LEADERBOARD && typeof CROSS_DOMAIN_LEADERBOARD === 'object' ? 1 : 0);

  const renderKey = [
    lang,
    st.dataStatus || '',
    st.arenaTab,
    receipt ? (receipt.receipt_sha256 || 'ok') : 'none',
    colabReceipt ? (colabReceipt.generated_at || String(colabReceipt.entries.length)) : 'none',
    lbLen,
    activeLbDomain,
    activeColabFilter,
  ].join('|');

  if (renderKey === lastRenderKey && pendingFocusTabIdx === null) {
    return;
  }
  lastRenderKey = renderKey;

  refs.heading.textContent = tr('arena_title', lang);
  refs.subtitle.textContent = tr('arena_lead', lang);
  renderMeta(receipt, colabReceipt, st);
  const activeTabId = renderTabs(receipt, colabReceipt, st.arenaTab, lang);
  renderArenaPanel(receipt, colabReceipt, st.arenaTab, activeTabId, st);
  renderLeaderboard(lang);
}
