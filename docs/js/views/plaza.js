/* CodeModels v3 — S2 Model Plaza Controller (docs/js/views/plaza.js)
 * Pure DOM creation via el()/svgEl() · Zero raw innerHTML · Strict .plaza-* prefix
 * Preserves #catalog-search focus & IME composition across incremental updates
 * Owns only .plaza-filter-drawer-host inside #overlay-root so sibling overlays stay intact
 */

import {
  getState,
  openModelDrawer,
  openOverlay,
  closeOverlay,
  toggleCompare,
  toggleSaved,
  addSavedBatch,
  clearSaved,
  updateFilters,
  resetFilters,
  navigateView,
  setViewMode,
  DEFAULT_FILTERS,
  MAX_COMPARE,
} from '../core/state.js';

import {
  el,
  svgEl,
  clearNode,
  copyText,
  showToast,
  formatInt,
  formatLatencyUs,
  bindFocusTrap,
} from '../core/dom.js';

import { t, getLockedSubtitle } from '../data/i18n.js';

import {
  getModels,
  DOMAIN_DEFS,
  BENCHMARK_DEFS,
  ERA_DEFS,
  STARTER_PACKS,
} from '../data/models.js';

import {
  queryModels,
  buildCollectionBashScript,
  buildCollectionJson,
} from '../data/query.js';

const LOCAL_COPY = {
  zh: {
    mission_sep: '·',
    mission_loading: '正在加载纯代码模型目录…',
    mission_verified: '源码核验',
    mission_domains: '领域',
    mission_benchmarks: '榜单',
    mission_runnable: '可直跑',
    mission_boundaries: '查看核验红线 →',
    search_label: '检索纯代码模型',
    search_placeholder: '搜索名称、仓库、格式、标签…',
    search_clear: '清除搜索',
    search_shortcut_hint: '按 / 聚焦搜索',
    preset_group_aria: '快捷筛选',
    preset_all: '全部',
    preset_runnable: '可直跑',
    preset_gen3: '2026 新范式',
    saved_toggle: '收藏',
    saved_toggle_aria: '仅看已收藏模型',
    filter_open: '筛选',
    filter_open_aria: '打开筛选面板',
    filter_drawer_title: '筛选与快捷收藏包',
    filter_drawer_close: '关闭筛选面板',
    filter_drawer_apply: '查看 {n} 项结果',
    sort_label: '排序方式',
    sort_era_hot: '2026 新范式优先',
    sort_runnable_first: '可直跑优先',
    sort_release_desc: '首发时间（新→旧）',
    sort_stars: '按 Star 降序',
    sort_latency_asc: '延迟由快到慢',
    sort_name: '按名称 A–Z',
    view_group_aria: '视图模式切换',
    view_matrix: '矩阵卡片',
    view_list: '紧凑列表',
    facet_tier: '运行层级 (L1/L2)',
    facet_runnable: '运行态 (可浏览器直跑)',
    facet_domain: '能力领域',
    facet_era: '2014–2026 三代演进',
    facet_bench: '横跨公开榜单',
    facet_verify_format: '核验等级与格式',
    facet_verify: '核验等级',
    facet_format: '产物格式',
    facet_packs: '快捷收藏技能包',
    all_items: '全部',
    tier_l1_short: 'L1 纯代码成品',
    tier_l2_short: 'L2 离线工厂',
    runnable_only: '可浏览器直跑',
    verify_benchmarked_m1max: 'M1 Max 实测',
    verify_smoke_reproduced: '冒烟复现',
    verify_code_audited: '代码审计',
    format_python: 'Python',
    format_c_cpp: 'C / C++',
    format_assembly: '汇编 (Assembly)',
    format_symbolic_formula: '符号公式',
    format_rule_tree: '显式规则树',
    format_asp_logic: 'ASP 逻辑程序',
    format_multi_lang: '多语言',
    era_gen3_2026: '2026 Agent 无限拟合',
    era_gen2_llm: '2023–25 LLM 函数进化',
    era_gen1_classic: '2014–22 经典白盒基石',
    pack_m1max: '+ M1 Max 实测包',
    pack_face_visual: '+ 人脸与视觉包',
    pack_l1_ready: '+ L1 直装包',
    pack_runnable_5: '+ 5款可直跑包',
    pack_added_toast: '已加入 {added} 项（收藏夹共 {total} 项）',
    pack_exists_toast: '该技能包已全部在收藏夹中（共 {total} 项）',
    active_label: '已选筛选：',
    remove_chip_aria: '移除筛选：',
    filters_reset: '清除筛选',
    collection_count: '收藏夹 · {n} 项',
    collection_empty_hint: '尚未收藏模型，可在卡片右上角点 ☆ 添加',
    copy_script: '复制批量脚本',
    copy_script_toast: '已复制 {n} 项批量部署脚本',
    export_json: '导出 JSON',
    export_json_toast: '已导出 codemodels-collection.json（{n} 项）',
    clear_saved: '清空',
    clear_saved_toast: '已清空收藏夹',
    badge_l1: 'L1',
    badge_l2: 'L2',
    badge_runnable: '直跑',
    bookmark_add_aria: '收藏 ',
    bookmark_remove_aria: '取消收藏 ',
    bookmark_added_toast: '已收藏：',
    bookmark_removed_toast: '已移出收藏：',
    compare_add: '+ 对比',
    compare_added: '已对比',
    compare_add_aria: '加入对比：',
    compare_remove_aria: '移出对比：',
    compare_limit_toast: '最多同时对比 {max} 个模型，请先移除一项',
    action_run: '▶ 试跑',
    action_detail: '详情',
    loading_title: '正在加载纯代码模型目录…',
    loading_body: '读取已核验仓库清单、领域标签与公开榜单映射。',
    error_title: '目录数据加载失败',
    error_body: '未能读取 ./data/*.json 或本地 Mock 契约文件，请确认静态服务已启动。',
    empty_title: '未找到匹配的纯代码模型',
    empty_body: '可放宽筛选条件、切换回全部模型，或清空搜索关键词。',
    saved_empty_title: '收藏夹暂为空',
    saved_empty_body: '点击任意卡片右上角 ☆ 或左侧「快捷收藏技能包」收集零 Token 代码模型。',
    reset_all_btn: '一键重置筛选',
  },
  en: {
    mission_sep: '·',
    mission_loading: 'Loading verified pure-code catalog…',
    mission_verified: 'Verified',
    mission_domains: 'domains',
    mission_benchmarks: 'benchmarks',
    mission_runnable: 'live in browser',
    mission_boundaries: 'Inclusion Boundaries →',
    search_label: 'Search pure-code models',
    search_placeholder: 'Search name, repo, format, tag…',
    search_clear: 'Clear search',
    search_shortcut_hint: 'Press / to focus search',
    preset_group_aria: 'Quick presets',
    preset_all: 'All',
    preset_runnable: 'Live',
    preset_gen3: '2026 Wave',
    saved_toggle: 'Saved',
    saved_toggle_aria: 'Show saved models only',
    filter_open: 'Filters',
    filter_open_aria: 'Open filter panel',
    filter_drawer_title: 'Filters & Starter Packs',
    filter_drawer_close: 'Close filter panel',
    filter_drawer_apply: 'Show {n} results',
    sort_label: 'Sort models',
    sort_era_hot: '2026 Wave First',
    sort_runnable_first: 'Runnable First',
    sort_release_desc: 'Newest First',
    sort_stars: 'Most Stars',
    sort_latency_asc: 'Fastest First',
    sort_name: 'Name (A–Z)',
    view_group_aria: 'Switch layout mode',
    view_matrix: 'Matrix',
    view_list: 'List',
    facet_tier: 'Runtime Tier (L1/L2)',
    facet_runnable: 'Live Execution',
    facet_domain: 'Capability Domains',
    facet_era: '2014–2026 Eras',
    facet_bench: 'Public Benchmarks',
    facet_verify_format: 'Verification & Format',
    facet_verify: 'Verification',
    facet_format: 'Artifact Format',
    facet_packs: 'Starter Packs',
    all_items: 'All',
    tier_l1_short: 'L1 Pure Code',
    tier_l2_short: 'L2 Factories',
    runnable_only: 'Runnable in Browser',
    verify_benchmarked_m1max: 'M1 Max Benchmarked',
    verify_smoke_reproduced: 'Smoke Reproduced',
    verify_code_audited: 'Code Audited',
    format_python: 'Python',
    format_c_cpp: 'C / C++',
    format_assembly: 'Assembly',
    format_symbolic_formula: 'Symbolic Formula',
    format_rule_tree: 'Rule Tree',
    format_asp_logic: 'ASP Logic',
    format_multi_lang: 'Multi-language',
    era_gen3_2026: '2026 Agent Infinite-Fit',
    era_gen2_llm: '2023–25 LLM Code Evolution',
    era_gen1_classic: '2014–22 Classic White-Box',
    pack_m1max: '+ M1 Max Benchmarked',
    pack_face_visual: '+ Face & Vision Pack',
    pack_l1_ready: '+ L1 Ready-to-Run',
    pack_runnable_5: '+ 5 Live Runners',
    pack_added_toast: 'Added {added} model(s) ({total} saved)',
    pack_exists_toast: 'All pack models already saved ({total} total)',
    active_label: 'Active:',
    remove_chip_aria: 'Remove filter: ',
    filters_reset: 'Clear filters',
    collection_count: 'Collection · {n} saved',
    collection_empty_hint: 'No saved models yet — click ☆ on any card to collect.',
    copy_script: 'Copy Bash Script',
    copy_script_toast: 'Copied deploy script for {n} model(s)',
    export_json: 'Export JSON',
    export_json_toast: 'Exported codemodels-collection.json ({n} model(s))',
    clear_saved: 'Clear',
    clear_saved_toast: 'Cleared saved collection',
    badge_l1: 'L1',
    badge_l2: 'L2',
    badge_runnable: 'Live',
    bookmark_add_aria: 'Save ',
    bookmark_remove_aria: 'Remove saved ',
    bookmark_added_toast: 'Saved: ',
    bookmark_removed_toast: 'Removed: ',
    compare_add: '+ Compare',
    compare_added: 'Added',
    compare_add_aria: 'Add to compare: ',
    compare_remove_aria: 'Remove from compare: ',
    compare_limit_toast: 'Compare basket holds up to {max} models',
    action_run: '▶ Run',
    action_detail: 'Details',
    loading_title: 'Loading pure-code model catalog…',
    loading_body: 'Reading verified entries, domains, and benchmark mappings.',
    error_title: 'Failed to load catalog data',
    error_body: 'Could not read ./data/*.json or local mock contract files.',
    empty_title: 'No matching pure-code models',
    empty_body: 'Relax filters, switch back to All, or clear your search query.',
    saved_empty_title: 'Your collection is empty',
    saved_empty_body: 'Click ☆ on any card or pick a Starter Pack to build your zero-token bundle.',
    reset_all_btn: 'Reset filters',
  },
};

const FALLBACK_DOMAINS = [
  { id: 'all', i18nKey: 'domain_all' },
  { id: 'face_visual', i18nKey: 'domain_face_visual' },
  { id: 'chat_rules', i18nKey: 'domain_chat_rules' },
  { id: 'control_games', i18nKey: 'domain_control_games' },
  { id: 'math_algo', i18nKey: 'domain_math_algo' },
  { id: 'evo_factory', i18nKey: 'domain_evo_factory' },
  { id: 'symbolic_eq', i18nKey: 'domain_symbolic_eq' },
  { id: 'world_trace', i18nKey: 'domain_world_trace' },
];

const FALLBACK_DOMAIN_LABELS = {
  zh: {
    all: '全部领域',
    face_visual: '人脸与视觉图像',
    chat_rules: '对话与显式规则',
    control_games: '游戏与机器人控制',
    math_algo: '数学与系统算法',
    evo_factory: '离线代码进化',
    symbolic_eq: '符号方程与树蒸馏',
    world_trace: '世界与轨迹编译',
  },
  en: {
    all: 'All Domains',
    face_visual: 'Face & Vision',
    chat_rules: 'Chat & Rules',
    control_games: 'Games & Control',
    math_algo: 'Math & Systems',
    evo_factory: 'Evolutionary Gen',
    symbolic_eq: 'Symbolic & Trees',
    world_trace: 'World & Trace',
  },
};

const FALLBACK_BENCH_LABELS = {
  zh: {
    all: '全部榜单',
    imagenet_cifar: 'ImageNet / CIFAR-100',
    face_svg: '300-W 人脸 / 矢量 SVG',
    smoltalk: 'SmolTalkBench 对话',
    atari_go: 'Atari-104 / 19路围棋',
    mujoco_gym: 'MuJoCo / Gym / 人形',
    binpack_or: 'OR-Lib 装箱 / TSP',
    srbench_feynman: 'SRBench / 费曼方程',
    math_bounds: 'Cap-Set / 数学极值界',
    llvm_bbob: 'LLVM Sort / BBOB',
    tabular_uci: 'UCI / OpenML 表格',
    world_minigrid: 'MiniGrid / Sokoban',
  },
  en: {
    all: 'All Benchmarks',
    imagenet_cifar: 'ImageNet / CIFAR-100',
    face_svg: '300-W Face / SVG',
    smoltalk: 'SmolTalkBench Chat',
    atari_go: 'Atari-104 / 19x19 Go',
    mujoco_gym: 'MuJoCo / Gym / Humanoid',
    binpack_or: 'OR-Lib BinPack / TSP',
    srbench_feynman: 'SRBench / AI Feynman',
    math_bounds: 'Cap-Set / Math SOTA',
    llvm_bbob: 'LLVM Sort / BBOB',
    tabular_uci: 'UCI / OpenML Tabular',
    world_minigrid: 'MiniGrid / Sokoban',
  },
};

const FALLBACK_ERAS = [
  { id: 'all' },
  { id: 'gen3_2026' },
  { id: 'gen2_llm' },
  { id: 'gen1_classic' },
];

const SORT_OPTIONS = [
  { value: 'era_hot', key: 'sort_era_hot' },
  { value: 'runnable_first', key: 'sort_runnable_first' },
  { value: 'release_desc', key: 'sort_release_desc' },
  { value: 'stars', key: 'sort_stars' },
  { value: 'latency_asc', key: 'sort_latency_asc' },
  { value: 'name', key: 'sort_name' },
];

const CARD_FORMAT_SHORT = {
  zh: {
    python: 'Python',
    c_cpp: 'C/C++',
    assembly: '汇编',
    symbolic_formula: '符号公式',
    rule_tree: '规则树',
    asp_logic: 'ASP',
    multi_lang: '多语言',
  },
  en: {
    python: 'Python',
    c_cpp: 'C/C++',
    assembly: 'ASM',
    symbolic_formula: 'Formula',
    rule_tree: 'Rules',
    asp_logic: 'ASP',
    multi_lang: 'Multi',
  },
};

const VERIFY_OPTIONS = [
  'all',
  'benchmarked_m1max',
  'smoke_reproduced',
  'code_audited',
];

const FORMAT_OPTIONS = [
  'all',
  'python',
  'c_cpp',
  'assembly',
  'symbolic_formula',
  'rule_tree',
  'asp_logic',
  'multi_lang',
];

const STARTER_PACK_KEYS = ['m1max', 'face_visual', 'l1_ready', 'runnable_5'];

function pl(key, lang) {
  const safeLang = lang === 'en' ? 'en' : 'zh';
  const local = LOCAL_COPY[safeLang];
  if (Object.prototype.hasOwnProperty.call(local, key)) {
    return local[key];
  }
  const fromI18n = t(key, safeLang);
  if (fromI18n && fromI18n !== key) return fromI18n;
  return LOCAL_COPY.zh[key] || key;
}

function resolveDefLabel(def, lang, fallbackMap, i18nPrefix) {
  const safeLang = lang === 'en' ? 'en' : 'zh';
  if (!def) return '';
  if (safeLang === 'en' && (def.labelEn || def.label_en || def.en || def.nameEn)) {
    return def.labelEn || def.label_en || def.en || def.nameEn;
  }
  if (safeLang === 'zh' && (def.labelZh || def.label_zh || def.zh || def.nameZh)) {
    return def.labelZh || def.label_zh || def.zh || def.nameZh;
  }
  if (def.i18nKey) {
    const val = t(def.i18nKey, safeLang);
    if (val && val !== def.i18nKey) return val;
  }
  if (i18nPrefix && def.id) {
    const val = t(`${i18nPrefix}${def.id}`, safeLang);
    if (val && val !== `${i18nPrefix}${def.id}`) return val;
  }
  if (fallbackMap && fallbackMap[safeLang] && fallbackMap[safeLang][def.id]) {
    return fallbackMap[safeLang][def.id];
  }
  return def.label || def.name || def.id || '';
}

function getDomainDefs(models) {
  if (Array.isArray(DOMAIN_DEFS) && DOMAIN_DEFS.length > 0) {
    return DOMAIN_DEFS;
  }
  const seen = new Set();
  for (const m of models || []) {
    if (m && m.domain) seen.add(m.domain);
  }
  if (seen.size === 0) return FALLBACK_DOMAINS;
  const list = [{ id: 'all', i18nKey: 'domain_all' }];
  for (const d of FALLBACK_DOMAINS) {
    if (d.id !== 'all' && seen.has(d.id)) list.push(d);
  }
  for (const id of seen) {
    if (!list.some((x) => x.id === id)) list.push({ id });
  }
  return list;
}

function getBenchmarkDefs(models) {
  if (Array.isArray(BENCHMARK_DEFS) && BENCHMARK_DEFS.length > 0) {
    return BENCHMARK_DEFS;
  }
  const seen = new Set();
  for (const m of models || []) {
    if (Array.isArray(m && m.benchmarks)) {
      for (const b of m.benchmarks) {
        if (b) seen.add(b);
      }
    }
  }
  const list = [{ id: 'all', i18nKey: 'bench_all' }];
  for (const id of Object.keys(FALLBACK_BENCH_LABELS.zh)) {
    if (id !== 'all' && (seen.size === 0 || seen.has(id))) {
      list.push({ id, i18nKey: `bench_${id}` });
    }
  }
  for (const id of seen) {
    if (!list.some((x) => x.id === id)) list.push({ id });
  }
  return list;
}

function getEraDefs() {
  if (Array.isArray(ERA_DEFS) && ERA_DEFS.length > 0) {
    return ERA_DEFS;
  }
  return FALLBACK_ERAS;
}

function formatLabel(fmt, lang) {
  if (!fmt) return '';
  const key = `format_${fmt}`;
  const fromI18n = t(key, lang);
  if (fromI18n && fromI18n !== key) return fromI18n;
  return pl(key, lang) !== key ? pl(key, lang) : fmt;
}

function formatShortLabel(fmt, lang) {
  if (!fmt) return '';
  const safeLang = lang === 'en' ? 'en' : 'zh';
  return (CARD_FORMAT_SHORT[safeLang] && CARD_FORMAT_SHORT[safeLang][fmt]) || formatLabel(fmt, safeLang);
}

function formatCompactStars(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '';
  if (n >= 100000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return formatInt(n);
}

function verifyLabel(v, lang) {
  if (!v || v === 'all') return pl('all_items', lang);
  const key = `verify_${v}`;
  if (Object.prototype.hasOwnProperty.call(LOCAL_COPY[lang === 'en' ? 'en' : 'zh'], key)) {
    return pl(key, lang);
  }
  return v;
}

function eraLabel(id, lang) {
  if (!id || id === 'all') return pl('all_items', lang);
  const defs = getEraDefs();
  const match = defs.find((d) => d && d.id === id);
  if (match) {
    const safeLang = lang === 'en' ? 'en' : 'zh';
    if (safeLang === 'en' && (match.labelEn || match.label_en || match.en)) {
      return match.labelEn || match.label_en || match.en;
    }
    if (safeLang === 'zh' && (match.labelZh || match.label_zh || match.zh)) {
      return match.labelZh || match.label_zh || match.zh;
    }
    if (match.i18nKey) {
      const val = t(match.i18nKey, safeLang);
      if (val && val !== match.i18nKey) return val;
    }
  }
  return pl(`era_${id}`, lang);
}

function resolvePackIds(packKey, models) {
  const rawPack = STARTER_PACKS && typeof STARTER_PACKS === 'object' ? STARTER_PACKS[packKey] : null;
  if (Array.isArray(rawPack) && rawPack.length > 0) {
    return rawPack.filter((id) => typeof id === 'string');
  }
  if (typeof rawPack === 'function') {
    const res = rawPack(models || []);
    return Array.isArray(res) ? res.filter((id) => typeof id === 'string') : [];
  }
  if (rawPack && Array.isArray(rawPack.ids) && rawPack.ids.length > 0) {
    return rawPack.ids.filter((id) => typeof id === 'string');
  }
  const list = Array.isArray(models) ? models : [];
  if (packKey === 'm1max') {
    return list.filter((m) => m && m.verification_tier === 'benchmarked_m1max').map((m) => m.id);
  }
  if (packKey === 'face_visual') {
    return list.filter((m) => m && m.domain === 'face_visual').map((m) => m.id);
  }
  if (packKey === 'l1_ready') {
    return list.filter((m) => m && m.tier === 'L1_artifact').map((m) => m.id);
  }
  if (packKey === 'runnable_5') {
    return list.filter((m) => m && m.runnable === true).map((m) => m.id);
  }
  return [];
}

function resolvePackLabel(packKey, lang) {
  const safeLang = lang === 'en' ? 'en' : 'zh';
  const rawPack = STARTER_PACKS && typeof STARTER_PACKS === 'object' ? STARTER_PACKS[packKey] : null;
  if (rawPack && typeof rawPack === 'object' && !Array.isArray(rawPack)) {
    if (rawPack.i18nKey) {
      const fromI18n = t(rawPack.i18nKey, safeLang);
      if (fromI18n && fromI18n !== rawPack.i18nKey) {
        return fromI18n.startsWith('+') ? fromI18n : `+ ${fromI18n}`;
      }
    }
    const rawLabel = safeLang === 'en'
      ? (rawPack.labelEn || rawPack.label_en)
      : (rawPack.labelZh || rawPack.label_zh);
    if (rawLabel) {
      return rawLabel.startsWith('+') ? rawLabel : `+ ${rawLabel}`;
    }
  }
  const fallback = pl(`pack_${packKey}`, safeLang);
  return fallback.startsWith('+') ? fallback : `+ ${fallback}`;
}

function getActiveFilterEntries(filters, lang, models) {
  const f = filters || DEFAULT_FILTERS;
  const chips = [];
  if (f.q && f.q.trim()) {
    chips.push({ key: 'q', label: `"${f.q.trim()}"`, patch: { q: '' } });
  }
  if (f.tier && f.tier !== 'all') {
    const label = f.tier === 'L1_artifact' ? pl('tier_l1_short', lang) : (f.tier === 'L2_factory' ? pl('tier_l2_short', lang) : f.tier);
    chips.push({ key: 'tier', label, patch: { tier: 'all' } });
  }
  if (f.runnableOnly) {
    chips.push({ key: 'runnableOnly', label: pl('runnable_only', lang), patch: { runnableOnly: false } });
  }
  if (f.savedOnly) {
    chips.push({ key: 'savedOnly', label: pl('saved_toggle', lang), patch: { savedOnly: false } });
  }
  if (f.domain && f.domain !== 'all') {
    const def = getDomainDefs(models).find((d) => d && d.id === f.domain) || { id: f.domain };
    chips.push({ key: 'domain', label: resolveDefLabel(def, lang, FALLBACK_DOMAIN_LABELS, 'domain_'), patch: { domain: 'all' } });
  }
  if (f.era && f.era !== 'all') {
    chips.push({ key: 'era', label: eraLabel(f.era, lang), patch: { era: 'all' } });
  }
  if (f.bench && f.bench !== 'all') {
    const def = getBenchmarkDefs(models).find((b) => b && b.id === f.bench) || { id: f.bench };
    chips.push({ key: 'bench', label: resolveDefLabel(def, lang, FALLBACK_BENCH_LABELS, 'bench_'), patch: { bench: 'all' } });
  }
  if (f.verify && f.verify !== 'all') {
    chips.push({ key: 'verify', label: verifyLabel(f.verify, lang), patch: { verify: 'all' } });
  }
  if (f.format && f.format !== 'all') {
    chips.push({ key: 'format', label: formatLabel(f.format, lang), patch: { format: 'all' } });
  }
  return chips;
}

function getFormatOptions(models, facetCounts) {
  const seen = new Set(FORMAT_OPTIONS);
  if (facetCounts && facetCounts.format && typeof facetCounts.format === 'object') {
    for (const k of Object.keys(facetCounts.format)) {
      if (k) seen.add(k);
    }
  }
  for (const m of models || []) {
    if (m && m.artifact_format) seen.add(m.artifact_format);
  }
  return ['all', ...[...seen].filter((k) => k !== 'all')];
}

function countFacetFallback(models, predicate) {
  let n = 0;
  for (const m of models || []) {
    if (m && predicate(m)) n += 1;
  }
  return n;
}

function getMissionStatsText(models, lang) {
  const list = Array.isArray(models) ? models : [];
  if (list.length === 0) return pl('mission_loading', lang);
  let l1 = 0;
  let l2 = 0;
  let runnable = 0;
  const domainSet = new Set();
  const benchSet = new Set();
  for (const m of list) {
    if (!m) continue;
    if (m.tier === 'L1_artifact') l1 += 1;
    else if (m.tier === 'L2_factory') l2 += 1;
    if (m.runnable === true) runnable += 1;
    if (m.domain) domainSet.add(m.domain);
    if (Array.isArray(m.benchmarks)) {
      for (const b of m.benchmarks) {
        if (b) benchSet.add(b);
      }
    }
  }
  const domainDefs = getDomainDefs(list).filter((d) => d && d.id && d.id !== 'all');
  const benchDefs = getBenchmarkDefs(list).filter((b) => b && b.id && b.id !== 'all');
  const domainCount = domainSet.size > 0 ? Math.max(domainDefs.length, domainSet.size) : domainDefs.length;
  const benchCount = benchSet.size > 0 ? Math.max(benchDefs.length, benchSet.size) : benchDefs.length;

  const sep = ` ${pl('mission_sep', lang)} `;
  if (lang === 'en') {
    return [
      `${list.length} ${pl('mission_verified', lang)}`,
      `${l1} L1 / ${l2} L2`,
      `${domainCount} ${pl('mission_domains', lang)}`,
      `${benchCount} ${pl('mission_benchmarks', lang)}`,
      `${runnable} ${pl('mission_runnable', lang)}`,
    ].join(sep);
  }
  return [
    `${list.length} ${pl('mission_verified', lang)}`,
    `${l1} L1 / ${l2} L2`,
    `${domainCount} ${pl('mission_domains', lang)}`,
    `${benchCount} ${pl('mission_benchmarks', lang)}`,
    `${runnable} ${pl('mission_runnable', lang)}`,
  ].join(sep);
}

function makeSearchIcon() {
  return svgEl(
    'svg',
    {
      class: 'plaza-search-icon',
      viewBox: '0 0 16 16',
      width: '14',
      height: '14',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    svgEl('circle', { cx: '7', cy: '7', r: '4.5' }),
    svgEl('line', { x1: '10.6', y1: '10.6', x2: '14', y2: '14' })
  );
}

function makeGridIcon() {
  return svgEl(
    'svg',
    {
      viewBox: '0 0 16 16',
      width: '14',
      height: '14',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.5',
      'aria-hidden': 'true',
    },
    svgEl('rect', { x: '2', y: '2', width: '5', height: '5', rx: '1' }),
    svgEl('rect', { x: '9', y: '2', width: '5', height: '5', rx: '1' }),
    svgEl('rect', { x: '2', y: '9', width: '5', height: '5', rx: '1' }),
    svgEl('rect', { x: '9', y: '9', width: '5', height: '5', rx: '1' })
  );
}

function makeListIcon() {
  return svgEl(
    'svg',
    {
      viewBox: '0 0 16 16',
      width: '14',
      height: '14',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.5',
      'stroke-linecap': 'round',
      'aria-hidden': 'true',
    },
    svgEl('line', { x1: '2.5', y1: '4', x2: '13.5', y2: '4' }),
    svgEl('line', { x1: '2.5', y1: '8', x2: '13.5', y2: '8' }),
    svgEl('line', { x1: '2.5', y1: '12', x2: '13.5', y2: '12' })
  );
}

function makeFilterIcon() {
  return svgEl(
    'svg',
    {
      viewBox: '0 0 16 16',
      width: '14',
      height: '14',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.5',
      'stroke-linecap': 'round',
      'aria-hidden': 'true',
    },
    svgEl('line', { x1: '2', y1: '4', x2: '14', y2: '4' }),
    svgEl('line', { x1: '4', y1: '8', x2: '12', y2: '8' }),
    svgEl('line', { x1: '6', y1: '12', x2: '10', y2: '12' })
  );
}

function syncFacetList(listEl, options) {
  const existing = [...listEl.querySelectorAll(':scope > button.plaza-facet-item')];
  const sameShape = existing.length === options.length
    && existing.every((btn, i) => btn.getAttribute('data-facet-value') === String(options[i].id));

  if (sameShape) {
    existing.forEach((btn, i) => {
      const opt = options[i];
      btn.classList.toggle('is-active', Boolean(opt.active));
      btn.setAttribute('aria-pressed', opt.active ? 'true' : 'false');
      btn._onFacetClick = opt.onClick;
      const labelNode = btn.querySelector('.plaza-facet-label');
      if (labelNode && labelNode.textContent !== opt.label) {
        labelNode.textContent = opt.label;
      }
      const countNode = btn.querySelector('.plaza-facet-count');
      if (countNode && opt.count !== undefined && opt.count !== null) {
        const countText = String(opt.count);
        if (countNode.textContent !== countText) countNode.textContent = countText;
      }
    });
    return;
  }

  const activeBtn = listEl.contains(document.activeElement) ? document.activeElement : null;
  const restoreValue = activeBtn ? activeBtn.getAttribute('data-facet-value') : null;

  clearNode(listEl);
  options.forEach((opt) => {
    const btn = el(
      'button',
      {
        className: `plaza-facet-item${opt.active ? ' is-active' : ''}`,
        type: 'button',
        'data-facet-value': String(opt.id),
        'aria-pressed': opt.active ? 'true' : 'false',
      },
      el('span', { className: 'plaza-facet-label', text: opt.label }),
      opt.count !== undefined && opt.count !== null
        ? el('span', { className: 'plaza-facet-count tabular-nums', text: String(opt.count) })
        : null
    );
    btn._onFacetClick = opt.onClick;
    btn.addEventListener('click', () => {
      if (typeof btn._onFacetClick === 'function') btn._onFacetClick();
    });
    listEl.appendChild(btn);
  });

  if (restoreValue !== null) {
    const nextBtn = [...listEl.querySelectorAll(':scope > button.plaza-facet-item')]
      .find((b) => b.getAttribute('data-facet-value') === restoreValue);
    if (nextBtn) {
      try {
        nextBtn.focus({ preventScroll: true });
      } catch {
        nextBtn.focus();
      }
    }
  }
}

function syncPackList(listEl, packOptions) {
  const existing = [...listEl.querySelectorAll(':scope > button.plaza-facet-item')];
  const sameShape = existing.length === packOptions.length
    && existing.every((btn, i) => btn.getAttribute('data-pack-key') === packOptions[i].key);

  if (sameShape) {
    existing.forEach((btn, i) => {
      const opt = packOptions[i];
      btn.disabled = opt.ids.length === 0;
      btn._onPackClick = opt.onClick;
      const labelNode = btn.querySelector('.plaza-facet-label');
      if (labelNode && labelNode.textContent !== opt.label) labelNode.textContent = opt.label;
      const countNode = btn.querySelector('.plaza-facet-count');
      const countText = String(opt.ids.length);
      if (countNode && countNode.textContent !== countText) countNode.textContent = countText;
    });
    return;
  }

  clearNode(listEl);
  packOptions.forEach((opt) => {
    const btn = el(
      'button',
      {
        className: 'plaza-facet-item',
        type: 'button',
        'data-pack-key': opt.key,
        disabled: opt.ids.length === 0,
      },
      el('span', { className: 'plaza-facet-label', text: opt.label }),
      el('span', { className: 'plaza-facet-count tabular-nums', text: String(opt.ids.length) })
    );
    btn._onPackClick = opt.onClick;
    btn.addEventListener('click', () => {
      if (typeof btn._onPackClick === 'function') btn._onPackClick();
    });
    listEl.appendChild(btn);
  });
}

function buildFacetTree(useIds) {
  const tierHeading = el('h2', { className: 'plaza-facet-heading' });
  const tierList = el('div', {
    className: 'plaza-facet-list',
    id: useIds ? 'filter-tier' : null,
    'data-facet-group': 'tier',
    role: 'group',
  });
  const tierSection = el('section', { className: 'plaza-facet-group' }, tierHeading, tierList);

  const runHeading = el('h2', { className: 'plaza-facet-heading' });
  const runList = el('div', {
    className: 'plaza-facet-list',
    id: useIds ? 'filter-runnable' : null,
    'data-facet-group': 'runnable',
    role: 'group',
  });
  const runSection = el('section', { className: 'plaza-facet-group' }, runHeading, runList);

  const domainHeading = el('h2', { className: 'plaza-facet-heading' });
  const domainList = el('div', {
    className: 'plaza-facet-list',
    id: useIds ? 'domain-matrix' : null,
    'data-facet-group': 'domain',
    role: 'group',
  });
  const domainSection = el('section', { className: 'plaza-facet-group' }, domainHeading, domainList);

  const eraSummary = el('summary', { className: 'plaza-facet-summary' });
  const eraList = el('div', {
    className: 'plaza-facet-list',
    id: useIds ? 'filter-era' : null,
    'data-facet-group': 'era',
    role: 'group',
  });
  const eraDetails = el('details', { className: 'plaza-facet-details', 'data-group': 'era' }, eraSummary, eraList);

  const benchSummary = el('summary', { className: 'plaza-facet-summary' });
  const benchList = el('div', {
    className: 'plaza-facet-list',
    id: useIds ? 'benchmark-bar' : null,
    'data-facet-group': 'bench',
    role: 'group',
  });
  const benchDetails = el('details', { className: 'plaza-facet-details', 'data-group': 'bench' }, benchSummary, benchList);

  const vfSummary = el('summary', { className: 'plaza-facet-summary' });
  const verifySub = el('div', { className: 'plaza-facet-sublabel' });
  const verifyList = el('div', {
    className: 'plaza-facet-list',
    id: useIds ? 'filter-verify' : null,
    'data-facet-group': 'verify',
    role: 'group',
  });
  const formatSub = el('div', { className: 'plaza-facet-sublabel' });
  const formatList = el('div', {
    className: 'plaza-facet-list',
    id: useIds ? 'filter-format' : null,
    'data-facet-group': 'format',
    role: 'group',
  });
  const vfDetails = el(
    'details',
    { className: 'plaza-facet-details', 'data-group': 'verify-format' },
    vfSummary,
    verifySub,
    verifyList,
    formatSub,
    formatList
  );

  const packsSummary = el('summary', { className: 'plaza-facet-summary' });
  const packsList = el('div', {
    className: 'plaza-facet-list',
    id: useIds ? 'starter-packs' : null,
    'data-facet-group': 'packs',
    role: 'group',
  });
  const packsDetails = el('details', { className: 'plaza-facet-details', 'data-group': 'packs' }, packsSummary, packsList);

  return {
    sections: [tierSection, runSection, domainSection, eraDetails, benchDetails, vfDetails, packsDetails],
    tierHeading,
    tierList,
    runHeading,
    runList,
    domainHeading,
    domainList,
    eraSummary,
    eraList,
    benchSummary,
    benchList,
    vfSummary,
    verifySub,
    verifyList,
    formatSub,
    formatList,
    packsSummary,
    packsList,
  };
}

function patchFacetTree(refs, models, queryRes, state) {
  const lang = state.lang === 'en' ? 'en' : 'zh';
  const f = state.filters || DEFAULT_FILTERS;
  const fc = (queryRes && queryRes.facetCounts) || {};
  const totalCount = queryRes && Number.isFinite(queryRes.total) ? queryRes.total : models.length;

  refs.tierHeading.textContent = pl('facet_tier', lang);
  refs.runHeading.textContent = pl('facet_runnable', lang);
  refs.domainHeading.textContent = pl('facet_domain', lang);
  refs.eraSummary.textContent = pl('facet_era', lang);
  refs.benchSummary.textContent = pl('facet_bench', lang);
  refs.vfSummary.textContent = pl('facet_verify_format', lang);
  refs.verifySub.textContent = pl('facet_verify', lang);
  refs.formatSub.textContent = pl('facet_format', lang);
  refs.packsSummary.textContent = pl('facet_packs', lang);

  refs.tierList.setAttribute('aria-label', pl('facet_tier', lang));
  refs.runList.setAttribute('aria-label', pl('facet_runnable', lang));
  refs.domainList.setAttribute('aria-label', pl('facet_domain', lang));
  refs.eraList.setAttribute('aria-label', pl('facet_era', lang));
  refs.benchList.setAttribute('aria-label', pl('facet_bench', lang));
  refs.verifyList.setAttribute('aria-label', pl('facet_verify', lang));
  refs.formatList.setAttribute('aria-label', pl('facet_format', lang));
  refs.packsList.setAttribute('aria-label', pl('facet_packs', lang));

  // 1. Tier
  const tierCounts = fc.tier || {};
  syncFacetList(refs.tierList, [
    {
      id: 'all',
      label: pl('all_items', lang),
      count: tierCounts.all ?? totalCount,
      active: (f.tier || 'all') === 'all',
      onClick: () => updateFilters({ tier: 'all' }),
    },
    {
      id: 'L1_artifact',
      label: pl('tier_l1_short', lang),
      count: tierCounts.L1_artifact ?? countFacetFallback(models, (m) => m.tier === 'L1_artifact'),
      active: (f.tier || 'all') === 'L1_artifact',
      onClick: () => updateFilters({ tier: 'L1_artifact' }),
    },
    {
      id: 'L2_factory',
      label: pl('tier_l2_short', lang),
      count: tierCounts.L2_factory ?? countFacetFallback(models, (m) => m.tier === 'L2_factory'),
      active: (f.tier || 'all') === 'L2_factory',
      onClick: () => updateFilters({ tier: 'L2_factory' }),
    },
  ]);

  // 2. Runnable
  const runnableCount = typeof fc.runnable === 'number'
    ? fc.runnable
    : countFacetFallback(models, (m) => m.runnable === true);
  syncFacetList(refs.runList, [
    {
      id: 'runnable_only',
      label: pl('runnable_only', lang),
      count: runnableCount,
      active: Boolean(f.runnableOnly),
      onClick: () => updateFilters({ runnableOnly: !getState().filters.runnableOnly }),
    },
  ]);

  // 3. Domain
  const domainCounts = fc.domain || {};
  const domainDefs = getDomainDefs(models);
  syncFacetList(
    refs.domainList,
    domainDefs.filter((def) => def && def.id).map((def) => ({
      id: def.id,
      label: def.id === 'all'
        ? pl('all_items', lang)
        : resolveDefLabel(def, lang, FALLBACK_DOMAIN_LABELS, 'domain_'),
      count: def.id === 'all'
        ? (domainCounts.all ?? totalCount)
        : (domainCounts[def.id] ?? countFacetFallback(models, (m) => m.domain === def.id)),
      active: (f.domain || 'all') === def.id,
      onClick: () => updateFilters({ domain: def.id }),
    }))
  );

  // 4. Era (collapsed by default)
  const eraCounts = fc.era || {};
  const eraDefs = getEraDefs();
  syncFacetList(
    refs.eraList,
    eraDefs.filter((def) => def && def.id).map((def) => ({
      id: def.id,
      label: def.id === 'all' ? pl('all_items', lang) : eraLabel(def.id, lang),
      count: def.id === 'all'
        ? (eraCounts.all ?? totalCount)
        : (eraCounts[def.id] ?? countFacetFallback(models, (m) => m.era === def.id)),
      active: (f.era || 'all') === def.id,
      onClick: () => updateFilters({ era: def.id }),
    }))
  );

  // 5. Benchmarks (collapsed by default)
  const benchCounts = fc.bench || {};
  const benchDefs = getBenchmarkDefs(models);
  syncFacetList(
    refs.benchList,
    benchDefs.filter((def) => def && def.id).map((def) => ({
      id: def.id,
      label: def.id === 'all'
        ? pl('all_items', lang)
        : resolveDefLabel(def, lang, FALLBACK_BENCH_LABELS, 'bench_'),
      count: def.id === 'all'
        ? (benchCounts.all ?? totalCount)
        : (benchCounts[def.id] ?? countFacetFallback(models, (m) => Array.isArray(m.benchmarks) && m.benchmarks.includes(def.id))),
      active: (f.bench || 'all') === def.id,
      onClick: () => updateFilters({ bench: def.id }),
    }))
  );

  // 6. Verify + Format (collapsed by default)
  const verifyCounts = fc.verify || {};
  syncFacetList(
    refs.verifyList,
    VERIFY_OPTIONS.map((vId) => ({
      id: vId,
      label: verifyLabel(vId, lang),
      count: vId === 'all'
        ? (verifyCounts.all ?? totalCount)
        : (verifyCounts[vId] ?? countFacetFallback(models, (m) => m.verification_tier === vId)),
      active: (f.verify || 'all') === vId,
      onClick: () => updateFilters({ verify: vId }),
    }))
  );

  const formatCounts = fc.format || {};
  const formatOpts = getFormatOptions(models, fc);
  syncFacetList(
    refs.formatList,
    formatOpts.map((fmt) => ({
      id: fmt,
      label: fmt === 'all' ? pl('all_items', lang) : formatLabel(fmt, lang),
      count: fmt === 'all'
        ? (formatCounts.all ?? totalCount)
        : (formatCounts[fmt] ?? countFacetFallback(models, (m) => m.artifact_format === fmt)),
      active: (f.format || 'all') === fmt,
      onClick: () => updateFilters({ format: fmt }),
    }))
  );

  // 7. Starter Packs (collapsed by default)
  syncPackList(
    refs.packsList,
    STARTER_PACK_KEYS.map((packKey) => {
      const ids = resolvePackIds(packKey, models);
      return {
        key: packKey,
        ids,
        label: resolvePackLabel(packKey, lang),
        onClick: () => {
          if (ids.length === 0) return;
          const added = addSavedBatch(ids);
          const live = getState();
          const liveLang = live.lang === 'en' ? 'en' : 'zh';
          const totalNow = live.savedIds.length;
          const tpl = added > 0 ? pl('pack_added_toast', liveLang) : pl('pack_exists_toast', liveLang);
          showToast(tpl.replace('{added}', String(added)).replace('{total}', String(totalNow)));
        },
      };
    })
  );
}

function buildModelCard(m, state, lang) {
  const savedSet = new Set(state.savedIds || []);
  const compareSet = new Set(state.compareIds || []);
  const isSaved = savedSet.has(m.id);
  const isCompared = compareSet.has(m.id);
  const isL1 = m.tier === 'L1_artifact';
  const isRunnable = m.runnable === true;

  const ownerSlug = m.repo_full_name || '';
  const titleText = m.name || m.id || '';
  const titleBtn = el('button', {
    className: 'plaza-card-title',
    type: 'button',
    text: titleText,
    title: titleText,
    onClick: (e) => openModelDrawer(m.id, 'overview', e.currentTarget),
  });

  const bookmarkBtn = el(
    'button',
    {
      className: `bookmark-btn plaza-card-bookmark${isSaved ? ' is-saved' : ''}`,
      type: 'button',
      'aria-pressed': isSaved ? 'true' : 'false',
      'aria-label': (isSaved ? pl('bookmark_remove_aria', lang) : pl('bookmark_add_aria', lang)) + titleText,
      title: (isSaved ? pl('bookmark_remove_aria', lang) : pl('bookmark_add_aria', lang)) + titleText,
      onClick: () => {
        const added = toggleSaved(m.id);
        const liveLang = getState().lang === 'en' ? 'en' : 'zh';
        showToast((added ? pl('bookmark_added_toast', liveLang) : pl('bookmark_removed_toast', liveLang)) + titleText);
      },
    },
    el('span', { className: 'plaza-bookmark-glyph', 'aria-hidden': 'true', text: isSaved ? '★' : '☆' })
  );

  const head = el(
    'div',
    { className: 'plaza-card-head' },
    el(
      'div',
      { className: 'plaza-card-identity' },
      ownerSlug ? el('span', { className: 'plaza-card-owner', text: ownerSlug, title: ownerSlug }) : null,
      titleBtn
    ),
    bookmarkBtn
  );

  // Strict max 2 neutral 4px badges + optional single crisp highlight metric
  const badge1 = el('span', {
    className: `plaza-badge ${isL1 ? 'plaza-badge-l1' : 'plaza-badge-l2'}`,
    text: isL1 ? pl('badge_l1', lang) : pl('badge_l2', lang),
  });

  const secondBadgeText = isRunnable ? pl('badge_runnable', lang) : (m.debut || '');
  const badge2 = secondBadgeText
    ? el('span', {
        className: `plaza-badge${isRunnable ? ' plaza-badge-run' : ' tabular-nums'}`,
        text: secondBadgeText,
      })
    : null;

  const highlightText = lang === 'en'
    ? (m.highlight_en || m.highlight_zh || '')
    : (m.highlight_zh || m.highlight_en || '');
  const metricText = highlightText || (typeof m.m1max_latency_us === 'number' && Number.isFinite(m.m1max_latency_us) ? formatLatencyUs(m.m1max_latency_us) : '');

  const metaLine = el(
    'div',
    { className: 'plaza-card-meta' },
    badge1,
    badge2,
    metricText ? el('span', { className: 'plaza-card-highlight tabular-nums', text: metricText, title: metricText }) : null
  );

  const summaryText = lang === 'en'
    ? (m.summary_en || m.summary_zh || '')
    : (m.summary_zh || m.summary_en || '');
  const summary = el('p', { className: 'plaza-card-summary', text: summaryText });

  const statParts = [];
  if (isRunnable && m.debut) statParts.push(m.debut);
  const fmtText = formatShortLabel(m.artifact_format, lang);
  if (fmtText) statParts.push(fmtText);
  if (typeof m.stars === 'number' && Number.isFinite(m.stars)) {
    statParts.push(`★ ${formatCompactStars(m.stars)}`);
  }
  const exactParts = [];
  if (m.debut) exactParts.push(m.debut);
  const fullFmt = formatLabel(m.artifact_format, lang);
  if (fullFmt) exactParts.push(fullFmt);
  if (typeof m.stars === 'number' && Number.isFinite(m.stars)) {
    exactParts.push(`★ ${formatInt(m.stars)}`);
  }

  const compareBtn = el('button', {
    className: `plaza-btn-compare${isCompared ? ' is-active' : ''}`,
    type: 'button',
    'aria-pressed': isCompared ? 'true' : 'false',
    'aria-label': (isCompared ? pl('compare_remove_aria', lang) : pl('compare_add_aria', lang)) + titleText,
    text: isCompared ? pl('compare_added', lang) : pl('compare_add', lang),
    onClick: () => {
      const res = toggleCompare(m.id);
      if (res && res.ok === false && res.reason === 'limit') {
        const liveLang = getState().lang === 'en' ? 'en' : 'zh';
        showToast(pl('compare_limit_toast', liveLang).replace('{max}', String(res.max || MAX_COMPARE)));
      }
    },
  });

  const primaryActionBtn = isRunnable
    ? el('button', {
        className: 'plaza-btn-run',
        type: 'button',
        text: pl('action_run', lang),
        onClick: (e) => openModelDrawer(m.id, 'run', e.currentTarget),
      })
    : el('button', {
        className: 'plaza-btn-detail',
        type: 'button',
        text: pl('action_detail', lang),
        onClick: (e) => openModelDrawer(m.id, 'overview', e.currentTarget),
      });

  const foot = el(
    'div',
    { className: 'plaza-card-foot' },
    el('span', { className: 'plaza-card-stats tabular-nums', text: statParts.join(' · '), title: exactParts.join(' · ') }),
    el('div', { className: 'plaza-card-actions' }, compareBtn, primaryActionBtn)
  );

  return el(
    'article',
    {
      className: 'plaza-card',
      'data-model-id': m.id || '',
      'data-runnable': isRunnable ? 'true' : 'false',
    },
    head,
    metaLine,
    summary,
    foot
  );
}

function downloadCollectionJson(savedModels, lang) {
  if (!savedModels || savedModels.length === 0) return;
  const payloadStr = buildCollectionJson(savedModels);
  const blob = new Blob([payloadStr || '{}'], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'codemodels-collection.json';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(pl('export_json_toast', lang).replace('{n}', String(savedModels.length)));
}

let mountedContainer = null;
let refs = null;
let drawerHost = null;
let drawerRefs = null;
let drawerFocusTrapCleanup = null;
let isComposing = false;
let lastSyncedQuery = '';
let lastLang = null;

function ensureDrawerHost() {
  const overlayRoot = document.getElementById('overlay-root');
  if (!overlayRoot) return null;
  if (drawerHost && overlayRoot.contains(drawerHost)) return drawerHost;
  drawerHost = overlayRoot.querySelector('.plaza-filter-drawer-host');
  if (!drawerHost) {
    drawerHost = el('div', { className: 'plaza-filter-drawer-host', hidden: true });
    overlayRoot.appendChild(drawerHost);
  }
  return drawerHost;
}

function buildFilterDrawer() {
  const host = ensureDrawerHost();
  if (!host) return null;
  if (drawerRefs) return drawerRefs;

  const tree = buildFacetTree(false);
  const titleEl = el('h2', { className: 'plaza-drawer-title', id: 'plaza-filter-drawer-title' });
  const closeBtn = el('button', {
    className: 'plaza-drawer-close',
    type: 'button',
    text: '×',
    onClick: () => closeOverlay(),
  });
  const resetBtn = el('button', {
    className: 'plaza-btn-ghost',
    type: 'button',
    onClick: () => resetFilters(),
  });
  const applyBtn = el('button', {
    className: 'plaza-btn-run',
    type: 'button',
    onClick: () => closeOverlay(),
  });

  const backdrop = el('div', {
    className: 'plaza-drawer-backdrop',
    onClick: () => closeOverlay(),
  });

  const panel = el(
    'aside',
    {
      className: 'plaza-filter-drawer',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'plaza-filter-drawer-title',
      tabindex: '-1',
    },
    el('div', { className: 'plaza-drawer-head' }, titleEl, closeBtn),
    el('div', { className: 'plaza-drawer-body plaza-facets' }, ...tree.sections),
    el('div', { className: 'plaza-drawer-foot' }, resetBtn, applyBtn)
  );

  clearNode(host);
  host.appendChild(backdrop);
  host.appendChild(panel);

  drawerRefs = {
    host,
    panel,
    titleEl,
    closeBtn,
    resetBtn,
    applyBtn,
    tree,
  };
  return drawerRefs;
}

function syncFilterDrawer(models, queryRes, state) {
  const isOpen = state.activeOverlay === 'filter-drawer';
  const lang = state.lang === 'en' ? 'en' : 'zh';
  if (!isOpen) {
    if (drawerFocusTrapCleanup) {
      drawerFocusTrapCleanup();
      drawerFocusTrapCleanup = null;
    }
    if (drawerHost) {
      drawerHost.classList.remove('is-open');
      drawerHost.hidden = true;
    }
    return;
  }

  const dRefs = buildFilterDrawer();
  if (!dRefs) return;

  const wasHidden = dRefs.host.hidden;
  dRefs.host.hidden = false;
  dRefs.host.classList.add('is-open');
  dRefs.titleEl.textContent = pl('filter_drawer_title', lang);
  dRefs.closeBtn.setAttribute('aria-label', pl('filter_drawer_close', lang));
  dRefs.resetBtn.textContent = pl('filters_reset', lang);
  const shownCount = queryRes && Array.isArray(queryRes.items) ? queryRes.items.length : 0;
  dRefs.applyBtn.textContent = pl('filter_drawer_apply', lang).replace('{n}', String(shownCount));

  patchFacetTree(dRefs.tree, models, queryRes, state);

  if (wasHidden) {
    if (drawerFocusTrapCleanup) drawerFocusTrapCleanup();
    drawerFocusTrapCleanup = bindFocusTrap(dRefs.panel, () => closeOverlay());
    window.requestAnimationFrame(() => {
      try {
        dRefs.closeBtn.focus({ preventScroll: true });
      } catch {
        dRefs.closeBtn.focus();
      }
    });
  }
}

function updateSortOptions(selectEl, lang, currentSort) {
  if (lastLang !== lang || selectEl.options.length !== SORT_OPTIONS.length) {
    clearNode(selectEl);
    SORT_OPTIONS.forEach((opt) => {
      selectEl.appendChild(el('option', { value: opt.value, text: pl(opt.key, lang) }));
    });
  }
  const desired = SORT_OPTIONS.some((o) => o.value === currentSort) ? currentSort : 'era_hot';
  if (selectEl.value !== desired) {
    selectEl.value = desired;
  }
}

export function mountPlaza(containerEl) {
  if (!containerEl) return;
  if (mountedContainer === containerEl && refs) {
    updatePlaza(getState());
    return;
  }
  mountedContainer = containerEl;
  lastLang = null;

  // (a) Mission strip (36px)
  const heroSubtitle = el('span', { id: 'hero-subtitle', className: 'plaza-mission-subtitle' });
  const missionSep = el('span', { className: 'plaza-mission-sep', 'aria-hidden': 'true', text: '·' });
  const missionStats = el('span', { className: 'plaza-mission-stats tabular-nums' });
  const missionLink = el('button', {
    className: 'plaza-mission-link',
    type: 'button',
    onClick: () => navigateView('firewall'),
  });
  const mission = el(
    'div',
    { className: 'plaza-mission' },
    el('div', { className: 'plaza-mission-main' }, heroSubtitle, missionSep, missionStats),
    missionLink
  );

  // (b) Left desktop facets (240px sticky)
  const desktopFacetTree = buildFacetTree(true);
  const desktopFacets = el(
    'aside',
    { className: 'plaza-facets plaza-facets-desktop', 'aria-label': '模型筛选' },
    ...desktopFacetTree.sections
  );

  // (c) Right main column: single-row 44px toolbar
  const searchLabel = el('label', { className: 'sr-only', for: 'catalog-search' });
  const searchInput = el('input', {
    id: 'catalog-search',
    className: 'plaza-search-input',
    type: 'search',
    autocomplete: 'off',
    spellcheck: 'false',
    onInput: () => {
      if (isComposing) return;
      lastSyncedQuery = searchInput.value;
      updateFilters({ q: searchInput.value });
    },
  });
  searchInput.addEventListener('compositionstart', () => {
    isComposing = true;
  });
  searchInput.addEventListener('compositionend', () => {
    isComposing = false;
    lastSyncedQuery = searchInput.value;
    updateFilters({ q: searchInput.value });
  });

  const searchKbd = el('kbd', { className: 'plaza-search-kbd', 'aria-hidden': 'true', text: '/' });
  const searchClear = el('button', {
    id: 'search-clear',
    className: 'plaza-search-clear',
    type: 'button',
    hidden: true,
    text: '×',
    onClick: () => {
      searchInput.value = '';
      lastSyncedQuery = '';
      updateFilters({ q: '' });
      searchInput.focus();
    },
  });
  const searchWrap = el('div', { className: 'plaza-search-wrap' }, searchLabel, makeSearchIcon(), searchInput, searchKbd, searchClear);

  // Max 3 crisp 4px segmented presets (no L1/L2 duplication here)
  const presetAll = el('button', {
    className: 'plaza-preset-btn',
    type: 'button',
    'data-preset': 'all',
    onClick: () => updateFilters({ tier: 'all', runnableOnly: false, era: 'all', savedOnly: false }),
  });
  const presetRunnableLabel = el('span');
  const presetRunnableCount = el('span', { className: 'plaza-preset-count tabular-nums' });
  const presetRunnable = el(
    'button',
    {
      className: 'plaza-preset-btn',
      type: 'button',
      'data-preset': 'runnable',
      onClick: () => {
        const cur = getState().filters;
        updateFilters({ runnableOnly: !cur.runnableOnly });
      },
    },
    presetRunnableLabel,
    presetRunnableCount
  );
  const presetGen3Label = el('span');
  const presetGen3Count = el('span', { className: 'plaza-preset-count tabular-nums' });
  const presetGen3 = el(
    'button',
    {
      className: 'plaza-preset-btn',
      type: 'button',
      'data-preset': 'gen3_2026',
      onClick: () => {
        const cur = getState().filters;
        updateFilters({ era: cur.era === 'gen3_2026' ? 'all' : 'gen3_2026' });
      },
    },
    presetGen3Label,
    presetGen3Count
  );
  const presets = el('div', { className: 'plaza-presets', role: 'group' }, presetAll, presetRunnable, presetGen3);

  const savedGlyph = el('span', { 'aria-hidden': 'true', text: '☆' });
  const savedLabel = el('span');
  const savedBadge = el('span', { id: 'saved-count-badge', className: 'plaza-saved-badge tabular-nums', text: '0' });
  const savedToggle = el(
    'button',
    {
      id: 'filter-saved-toggle',
      className: 'plaza-saved-toggle',
      type: 'button',
      onClick: () => {
        const cur = getState().filters;
        updateFilters({ savedOnly: !cur.savedOnly });
      },
    },
    savedGlyph,
    savedLabel,
    savedBadge
  );

  const filterTriggerLabel = el('span');
  const filterTriggerDot = el('span', { className: 'plaza-trigger-dot tabular-nums', hidden: true });
  const filterTrigger = el(
    'button',
    {
      className: 'plaza-filter-trigger',
      type: 'button',
      onClick: (e) => openOverlay('filter-drawer', e.currentTarget),
    },
    makeFilterIcon(),
    filterTriggerLabel,
    filterTriggerDot
  );

  const statusEl = el('span', {
    id: 'catalog-status',
    className: 'plaza-status tabular-nums',
    'aria-live': 'polite',
  });

  const sortLabel = el('label', { className: 'sr-only', for: 'filter-sort' });
  const sortSelect = el('select', {
    id: 'filter-sort',
    className: 'plaza-sort-select',
    onChange: () => updateFilters({ sort: sortSelect.value || 'era_hot' }),
  });
  const sortWrap = el('div', { className: 'plaza-sort-wrap' }, sortLabel, sortSelect);

  const viewMatrixBtn = el(
    'button',
    {
      id: 'view-matrix',
      className: 'plaza-view-btn',
      type: 'button',
      onClick: () => setViewMode('matrix'),
    },
    makeGridIcon()
  );
  const viewListBtn = el(
    'button',
    {
      id: 'view-list',
      className: 'plaza-view-btn',
      type: 'button',
      onClick: () => setViewMode('list'),
    },
    makeListIcon()
  );
  const viewSwitch = el('div', { className: 'plaza-view-switch', role: 'group' }, viewMatrixBtn, viewListBtn);

  const toolbar = el(
    'div',
    { className: 'plaza-toolbar' },
    searchWrap,
    presets,
    el('div', { className: 'plaza-toolbar-right' }, savedToggle, filterTrigger, statusEl, sortWrap, viewSwitch)
  );

  // Active filter strip
  const activeLabel = el('span', { className: 'plaza-active-label' });
  const activeChips = el('div', { className: 'plaza-active-chips' });
  const resetBtn = el('button', {
    id: 'filters-reset',
    className: 'plaza-btn-reset',
    type: 'button',
    onClick: () => resetFilters(),
  });
  const activeBar = el('div', { className: 'plaza-active-bar', hidden: true }, activeLabel, activeChips, resetBtn);

  // Collection export bar
  const collectionInfo = el('span', { className: 'plaza-collection-info tabular-nums' });
  const copyScriptBtn = el('button', {
    id: 'copy-collection-script',
    className: 'plaza-btn-ghost',
    type: 'button',
    onClick: (e) => {
      const st = getState();
      const map = new Map(getModels().map((m) => [m.id, m]));
      const savedModels = (st.savedIds || []).map((id) => map.get(id)).filter(Boolean);
      if (savedModels.length === 0) return;
      const script = buildCollectionBashScript(savedModels);
      const lang = st.lang === 'en' ? 'en' : 'zh';
      copyText(
        script,
        e.currentTarget,
        pl('copy_script_toast', lang).replace('{n}', String(savedModels.length)),
        lang === 'en' ? '✓ Copied' : '✓ 已复制'
      );
    },
  });
  const exportJsonBtn = el('button', {
    id: 'export-collection-json',
    className: 'plaza-btn-ghost',
    type: 'button',
    onClick: () => {
      const st = getState();
      const map = new Map(getModels().map((m) => [m.id, m]));
      const savedModels = (st.savedIds || []).map((id) => map.get(id)).filter(Boolean);
      downloadCollectionJson(savedModels, st.lang === 'en' ? 'en' : 'zh');
    },
  });
  const clearCollectionBtn = el('button', {
    id: 'clear-collection',
    className: 'plaza-btn-ghost plaza-btn-danger-text',
    type: 'button',
    onClick: () => {
      const lang = getState().lang === 'en' ? 'en' : 'zh';
      clearSaved();
      showToast(pl('clear_saved_toast', lang));
    },
  });
  const collectionBar = el(
    'div',
    { className: 'plaza-collection-bar', hidden: true },
    collectionInfo,
    el('div', { className: 'plaza-collection-actions' }, copyScriptBtn, exportJsonBtn, clearCollectionBtn)
  );

  // Loading / error box
  const stateTitle = el('h2', { className: 'plaza-state-title' });
  const stateBody = el('p', { className: 'plaza-state-body' });
  const stateBox = el('div', { className: 'plaza-state', role: 'status', hidden: true }, stateTitle, stateBody);

  // Empty box
  const emptyTitle = el('h2', { className: 'plaza-empty-title' });
  const emptyBody = el('p', { className: 'plaza-empty-body' });
  const emptyResetBtn = el('button', {
    className: 'plaza-btn-reset',
    type: 'button',
    onClick: () => resetFilters(),
  });
  const emptyBox = el('div', { className: 'plaza-empty', hidden: true }, emptyTitle, emptyBody, emptyResetBtn);

  // Cards grid
  const grid = el('div', { id: 'catalog-list', className: 'plaza-grid' });

  const mainCol = el('div', { className: 'plaza-main' }, toolbar, activeBar, collectionBar, stateBox, emptyBox, grid);
  const layout = el('div', { className: 'plaza-layout' }, desktopFacets, mainCol);
  const root = el('div', { className: 'plaza-root' }, mission, layout);

  clearNode(containerEl);
  containerEl.appendChild(root);

  refs = {
    root,
    mission,
    layout,
    heroSubtitle,
    missionSep,
    missionStats,
    missionLink,
    desktopFacets,
    desktopFacetTree,
    searchWrap,
    searchLabel,
    searchInput,
    searchKbd,
    searchClear,
    presets,
    presetAll,
    presetRunnable,
    presetRunnableLabel,
    presetRunnableCount,
    presetGen3,
    presetGen3Label,
    presetGen3Count,
    savedGlyph,
    savedLabel,
    savedBadge,
    savedToggle,
    filterTrigger,
    filterTriggerLabel,
    filterTriggerDot,
    statusEl,
    sortLabel,
    sortSelect,
    viewSwitch,
    viewMatrixBtn,
    viewListBtn,
    activeBar,
    activeLabel,
    activeChips,
    resetBtn,
    collectionBar,
    collectionInfo,
    copyScriptBtn,
    exportJsonBtn,
    clearCollectionBtn,
    stateBox,
    stateTitle,
    stateBody,
    emptyBox,
    emptyTitle,
    emptyBody,
    emptyResetBtn,
    grid,
  };

  updatePlaza(getState());
}

export function updatePlaza(state) {
  if (!refs || !mountedContainer) return;
  const st = state || getState();
  const lang = st.lang === 'en' ? 'en' : 'zh';
  const f = st.filters || DEFAULT_FILTERS;
  const savedIds = Array.isArray(st.savedIds) ? st.savedIds : [];
  const models = getModels() || [];

  // (a) Mission strip
  refs.heroSubtitle.textContent = getLockedSubtitle(lang);
  refs.missionSep.textContent = pl('mission_sep', lang);
  refs.missionStats.textContent = getMissionStatsText(models, lang);
  refs.missionLink.textContent = pl('mission_boundaries', lang);
  refs.desktopFacets.setAttribute('aria-label', lang === 'en' ? 'Catalog filters' : '模型筛选');

  // Query models with live cross-facet counts
  const queryRes = queryModels(models, f, savedIds) || { items: [], total: models.length, facetCounts: {} };
  const items = Array.isArray(queryRes.items) ? queryRes.items : [];
  const total = Number.isFinite(queryRes.total) ? queryRes.total : models.length;
  const fc = queryRes.facetCounts || {};

  // (b) Toolbar controls — preserve #catalog-search DOM node & IME composition!
  refs.searchLabel.textContent = pl('search_label', lang);
  refs.searchInput.placeholder = pl('search_placeholder', lang);
  refs.searchKbd.title = pl('search_shortcut_hint', lang);
  refs.searchClear.setAttribute('aria-label', pl('search_clear', lang));

  const targetQ = f.q || '';
  if (!isComposing && (document.activeElement !== refs.searchInput || targetQ !== lastSyncedQuery)) {
    if (refs.searchInput.value !== targetQ) {
      refs.searchInput.value = targetQ;
    }
    lastSyncedQuery = targetQ;
  }
  const hasQuery = Boolean((f.q && f.q.length > 0) || refs.searchInput.value.length > 0);
  refs.searchWrap.classList.toggle('has-value', hasQuery);
  refs.searchClear.hidden = !hasQuery;
  refs.searchKbd.hidden = hasQuery;

  // Presets (max 3)
  refs.presets.setAttribute('aria-label', pl('preset_group_aria', lang));
  const isAllPreset = !f.runnableOnly && (f.era || 'all') === 'all' && (f.tier || 'all') === 'all' && !f.savedOnly;
  const isRunnablePreset = Boolean(f.runnableOnly);
  const isGen3Preset = f.era === 'gen3_2026';

  refs.presetAll.textContent = pl('preset_all', lang);
  refs.presetAll.classList.toggle('is-active', isAllPreset);
  refs.presetAll.setAttribute('aria-pressed', isAllPreset ? 'true' : 'false');

  const runnableCount = typeof fc.runnable === 'number'
    ? fc.runnable
    : countFacetFallback(models, (m) => m.runnable === true);
  refs.presetRunnableLabel.textContent = pl('preset_runnable', lang);
  refs.presetRunnableCount.textContent = `(${runnableCount})`;
  refs.presetRunnable.classList.toggle('is-active', isRunnablePreset);
  refs.presetRunnable.setAttribute('aria-pressed', isRunnablePreset ? 'true' : 'false');

  const gen3Count = fc.era && typeof fc.era.gen3_2026 === 'number'
    ? fc.era.gen3_2026
    : countFacetFallback(models, (m) => m.era === 'gen3_2026');
  refs.presetGen3Label.textContent = pl('preset_gen3', lang);
  refs.presetGen3Count.textContent = `(${gen3Count})`;
  refs.presetGen3.classList.toggle('is-active', isGen3Preset);
  refs.presetGen3.setAttribute('aria-pressed', isGen3Preset ? 'true' : 'false');

  // Saved toggle
  refs.savedGlyph.textContent = f.savedOnly || savedIds.length > 0 ? '★' : '☆';
  refs.savedLabel.textContent = pl('saved_toggle', lang);
  refs.savedBadge.textContent = String(savedIds.length);
  refs.savedToggle.classList.toggle('is-active', Boolean(f.savedOnly));
  refs.savedToggle.setAttribute('aria-pressed', f.savedOnly ? 'true' : 'false');
  refs.savedToggle.setAttribute('aria-label', `${pl('saved_toggle_aria', lang)} (${savedIds.length})`);

  // Active chips & mobile trigger dot
  const activeEntries = getActiveFilterEntries(f, lang, models);
  refs.filterTriggerLabel.textContent = pl('filter_open', lang);
  refs.filterTrigger.setAttribute('aria-label', pl('filter_open_aria', lang));
  if (activeEntries.length > 0) {
    refs.filterTriggerDot.textContent = String(activeEntries.length);
    refs.filterTriggerDot.hidden = false;
    if (!refs.filterTrigger.contains(refs.filterTriggerDot)) {
      refs.filterTrigger.appendChild(refs.filterTriggerDot);
    }
    refs.filterTrigger.classList.add('has-active');
  } else {
    refs.filterTriggerDot.hidden = true;
    if (refs.filterTrigger.contains(refs.filterTriggerDot)) {
      refs.filterTrigger.removeChild(refs.filterTriggerDot);
    }
    refs.filterTrigger.classList.remove('has-active');
  }

  // Results counter, sort, view switcher
  refs.statusEl.textContent = st.dataStatus === 'loading' ? '— / —' : `${items.length} / ${total}`;
  refs.sortLabel.textContent = pl('sort_label', lang);
  updateSortOptions(refs.sortSelect, lang, f.sort || 'era_hot');

  refs.viewSwitch.setAttribute('aria-label', pl('view_group_aria', lang));
  const isList = st.viewMode === 'list';
  refs.viewMatrixBtn.classList.toggle('is-active', !isList);
  refs.viewMatrixBtn.setAttribute('aria-pressed', isList ? 'false' : 'true');
  refs.viewMatrixBtn.setAttribute('aria-label', pl('view_matrix', lang));
  refs.viewMatrixBtn.title = pl('view_matrix', lang);

  refs.viewListBtn.classList.toggle('is-active', isList);
  refs.viewListBtn.setAttribute('aria-pressed', isList ? 'true' : 'false');
  refs.viewListBtn.setAttribute('aria-label', pl('view_list', lang));
  refs.viewListBtn.title = pl('view_list', lang);

  // (c) Patch desktop left facets (preserves <details> open/closed state)
  patchFacetTree(refs.desktopFacetTree, models, queryRes, st);

  // (d) Active filter bar
  if (activeEntries.length > 0) {
    refs.activeBar.hidden = false;
    refs.activeLabel.textContent = pl('active_label', lang);
    refs.resetBtn.textContent = pl('filters_reset', lang);
    clearNode(refs.activeChips);
    activeEntries.forEach((chip) => {
      refs.activeChips.appendChild(
        el(
          'button',
          {
            className: 'plaza-active-chip',
            type: 'button',
            'aria-label': `${pl('remove_chip_aria', lang)}${chip.label}`,
            onClick: () => updateFilters(chip.patch),
          },
          el('span', { className: 'plaza-chip-label', text: chip.label }),
          el('span', { className: 'plaza-chip-x', 'aria-hidden': 'true', text: '×' })
        )
      );
    });
  } else {
    refs.activeBar.hidden = true;
    clearNode(refs.activeChips);
  }

  // (e) Collection export bar
  const showCollectionBar = savedIds.length > 0 || Boolean(f.savedOnly);
  refs.collectionBar.hidden = !showCollectionBar;
  if (showCollectionBar) {
    refs.collectionInfo.textContent = savedIds.length > 0
      ? pl('collection_count', lang).replace('{n}', String(savedIds.length))
      : pl('collection_empty_hint', lang);
    refs.copyScriptBtn.textContent = pl('copy_script', lang);
    refs.exportJsonBtn.textContent = pl('export_json', lang);
    refs.clearCollectionBtn.textContent = pl('clear_saved', lang);
    const emptySaved = savedIds.length === 0;
    refs.copyScriptBtn.disabled = emptySaved;
    refs.exportJsonBtn.disabled = emptySaved;
    refs.clearCollectionBtn.disabled = emptySaved;
  }

  // (f) Data state / empty / cards
  refs.grid.classList.toggle('is-list', isList);

  if (st.dataStatus === 'loading' && models.length === 0) {
    refs.stateBox.hidden = false;
    refs.stateBox.classList.remove('is-error');
    refs.stateTitle.textContent = pl('loading_title', lang);
    refs.stateBody.textContent = pl('loading_body', lang);
    refs.emptyBox.hidden = true;
    clearNode(refs.grid);
  } else if (st.dataStatus === 'error') {
    refs.stateBox.hidden = false;
    refs.stateBox.classList.add('is-error');
    refs.stateTitle.textContent = pl('error_title', lang);
    refs.stateBody.textContent = pl('error_body', lang);
    refs.emptyBox.hidden = true;
    clearNode(refs.grid);
  } else if (items.length === 0) {
    refs.stateBox.hidden = true;
    refs.emptyBox.hidden = false;
    const isSavedEmpty = Boolean(f.savedOnly) && savedIds.length === 0;
    refs.emptyTitle.textContent = isSavedEmpty ? pl('saved_empty_title', lang) : pl('empty_title', lang);
    refs.emptyBody.textContent = isSavedEmpty ? pl('saved_empty_body', lang) : pl('empty_body', lang);
    refs.emptyResetBtn.textContent = pl('reset_all_btn', lang);
    clearNode(refs.grid);
  } else {
    refs.stateBox.hidden = true;
    refs.emptyBox.hidden = true;
    clearNode(refs.grid);
    const frag = document.createDocumentFragment();
    for (const m of items) {
      if (m) frag.appendChild(buildModelCard(m, st, lang));
    }
    refs.grid.appendChild(frag);
  }

  // (g) Mobile filter drawer inside owned host of #overlay-root
  syncFilterDrawer(models, queryRes, st);

  lastLang = lang;
}
