/* CodeModels v3 — Data SSOT: Catalog, Disqualified Boundaries, M1 Max Receipt & Artifact Sources
 * Zero-build ES module · Strict relative paths · Deeply frozen in-memory cache
 */

const LIVE_PATHS = Object.freeze({
  catalog: './data/catalog.json',
  disqualified: './data/disqualified.json',
  receipt: './data/m1max_receipt.json',
  sources: './data/artifact_sources.json',
});

const MOCK_FALLBACK_PATHS = Object.freeze({
  catalog: '../contracts/mock_catalog.json',
  disqualified: '../contracts/mock_disqualified.json',
  receipt: '../contracts/mock_receipt.json',
});

function deepFreeze(value) {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) {
    return value;
  }
  const keys = Reflect.ownKeys(value);
  for (let i = 0; i < keys.length; i += 1) {
    deepFreeze(value[keys[i]]);
  }
  return Object.freeze(value);
}

export const DOMAIN_DEFS = deepFreeze([
  { id: 'all', i18nKey: 'domain_all', icon: 'grid' },
  { id: 'face_visual', i18nKey: 'domain_face_visual', icon: 'face' },
  { id: 'chat_rules', i18nKey: 'domain_chat_rules', icon: 'chat' },
  { id: 'control_games', i18nKey: 'domain_control_games', icon: 'control' },
  { id: 'math_algo', i18nKey: 'domain_math_algo', icon: 'math' },
  { id: 'evo_factory', i18nKey: 'domain_evo_factory', icon: 'evo' },
  { id: 'symbolic_eq', i18nKey: 'domain_symbolic_eq', icon: 'formula' },
  { id: 'world_trace', i18nKey: 'domain_world_trace', icon: 'world' },
]);

export const BENCHMARK_DEFS = deepFreeze([
  { id: 'all', i18nKey: 'bench_all' },
  { id: 'imagenet_cifar', i18nKey: 'bench_imagenet_cifar' },
  { id: 'face_svg', i18nKey: 'bench_face_svg' },
  { id: 'smoltalk', i18nKey: 'bench_smoltalk' },
  { id: 'atari_go', i18nKey: 'bench_atari_go' },
  { id: 'mujoco_gym', i18nKey: 'bench_mujoco_gym' },
  { id: 'binpack_or', i18nKey: 'bench_binpack_or' },
  { id: 'srbench_feynman', i18nKey: 'bench_srbench_feynman' },
  { id: 'math_bounds', i18nKey: 'bench_math_bounds' },
  { id: 'llvm_bbob', i18nKey: 'bench_llvm_bbob' },
  { id: 'tabular_uci', i18nKey: 'bench_tabular_uci' },
  { id: 'world_minigrid', i18nKey: 'bench_world_minigrid' },
]);

export const ERA_DEFS = deepFreeze([
  { id: 'all', i18nKey: 'filter_all', badgeKey: 'filter_all', range: '2014.06–2026.12' },
  { id: 'gen3_2026', i18nKey: 'era_gen3_short', badgeKey: 'era_gen3_badge', range: '2026.03–2026.12' },
  { id: 'gen2_llm', i18nKey: 'era_gen2_short', badgeKey: 'era_gen2_badge', range: '2023.05–2025.11' },
  { id: 'gen1_classic', i18nKey: 'era_gen1_short', badgeKey: 'era_gen1_badge', range: '2014.06–2022.03' },
]);

const RUNNABLE_RUNNER_MAP = Object.freeze({
  funsearch: 'bin-packing',
  'pi-prl': 'cartpole',
  pysr: 'feynman',
  alphadev: 'alphadev-sort',
  'dlib-face-trees': 'explicit-rules',
});

const ARENA_TO_MODEL_ID = Object.freeze({
  online_bin_packing: 'funsearch',
  cartpole_control: 'pi-prl',
  feynman_symbolic: 'pysr',
});

// Verified exact source-line counts directly cited in catalog.json
const VERIFIED_STATIC_LOC = Object.freeze({
  'beating-neural-nets-cifar100': 525, // native/rules.c (525 lines)
  'beating-neural-nets-imagenet-go': 237, // imagenet/6.3/model/model.py (237 lines)
  'agent-humanoid-retargeter': 867, // HEAD retargeter.py (867 lines)
});

const ENTRY_HIGHLIGHTS = deepFreeze({
  pybot: { zh: '624ms 单轮 · 64万行纯规则', en: '624ms reply · 640K LOC rules' },
  funsearch: { zh: '0.26 µs · 较 NN 快 64.9×', en: '0.26 µs · 64.9× vs PyTorch' },
  'dlib-face-trees': { zh: '~1ms 单核 CPU 68点对齐', en: '~1ms CPU 68-pt landmarks' },
  'makehuman-parametric-face': { zh: '三维参数化人脸与解剖拓扑', en: 'Parametric 3D face & body' },
  'pictor-visual-program': { zh: '编译为原生 JS/Canvas/SVG', en: 'Compiles to JS/Canvas/SVG' },
  'live-svg-vectorization': { zh: 'CVPR 2022 分层矢量 SVG 编译', en: 'CVPR 2022 layerwise SVG' },
  'beating-neural-nets-cifar100': { zh: '72.07% 准确率 · 超 ResNet-20', en: '72.07% acc · beats ResNet-20' },
  'beating-neural-nets-imagenet-go': { zh: '66.0% ImageNet · 超 AlexNet', en: '66.0% ImageNet · > AlexNet' },
  alphadev: { zh: 'Nature 2023 无分支 x86 汇编', en: 'Nature 2023 branchless x86' },
  'alphaevolve-results': { zh: '2025 数学最优界突破', en: '2025 new math SOTA bounds' },
  'agent-humanoid-retargeter': { zh: '380 FPS 单核 CPU 重定向', en: '380 FPS single-core CPU' },
  'envpool-atari-heuristics': { zh: '104 款 Atari 纯代码控制器', en: '104 Atari pure-code policies' },
  'interpretml-interpret': { zh: 'EBM 分箱查表白盒推理', en: 'EBM additive lookup inference' },
  openevolve: { zh: 'MAP-Elites 多语言进化引擎', en: 'MAP-Elites multi-lang search' },
  pysr: { zh: '导出闭式 SymPy / LaTeX 公式', en: 'Exports SymPy / LaTeX formulas' },
});

const ENTRY_BENCHMARKS = deepFreeze({
  pybot: ['smoltalk'],
  'beating-neural-nets-cifar100': ['imagenet_cifar'],
  'beating-neural-nets-imagenet-go': ['imagenet_cifar', 'atari_go'],
  'envpool-atari-heuristics': ['atari_go'],
  funsearch: ['binpack_or', 'math_bounds'],
  alphadev: ['llvm_bbob'],
  'alphaevolve-results': ['math_bounds', 'binpack_or'],
  'interpreter-py': ['mujoco_gym'],
  pirl: ['mujoco_gym'],
  'pi-prl': ['mujoco_gym'],
  imodels: ['tabular_uci'],
  'agent-humanoid-retargeter': ['mujoco_gym'],
  'interpretml-interpret': ['tabular_uci'],
  openevolve: ['binpack_or', 'math_bounds', 'llvm_bbob'],
  shinkaevolve: ['binpack_or', 'math_bounds'],
  'openalpha-evolve': ['binpack_or', 'math_bounds'],
  llm4ad: ['binpack_or', 'llvm_bbob'],
  'llm4ad-next': ['binpack_or', 'llvm_bbob'],
  eoh: ['binpack_or'],
  reevo: ['binpack_or'],
  llamea: ['llvm_bbob'],
  'evolution-kernel': ['llvm_bbob'],
  thetaevolve: ['math_bounds'],
  quantevolve: ['tabular_uci'],
  pysr: ['srbench_feynman'],
  symtorch: ['srbench_feynman'],
  'llm-sr': ['srbench_feynman'],
  dso: ['srbench_feynman', 'mujoco_gym'],
  gplearn: ['srbench_feynman', 'tabular_uci'],
  pyoperon: ['srbench_feynman'],
  dreamcoder: ['srbench_feynman', 'world_minigrid'],
  worldcoder: ['world_minigrid'],
  'poe-world': ['atari_go', 'world_minigrid'],
  autocompile: ['world_minigrid'],
  'dlib-face-trees': ['face_svg'],
  'makehuman-parametric-face': ['face_svg'],
  'pictor-visual-program': ['face_svg'],
  'live-svg-vectorization': ['face_svg'],
});

const ENTRY_TIMELINE = deepFreeze({
  'agent-humanoid-retargeter': { debut: '2026-12', era: 'gen3_2026' },
  'beating-neural-nets-imagenet-go': { debut: '2026-12', era: 'gen3_2026' },
  'beating-neural-nets-cifar100': { debut: '2026-12', era: 'gen3_2026' },
  'pictor-visual-program': { debut: '2026-12', era: 'gen3_2026' },
  pybot: { debut: '2026-11', era: 'gen3_2026' },
  'llm4ad-next': { debut: '2026-06', era: 'gen3_2026' },
  'envpool-atari-heuristics': { debut: '2026-05', era: 'gen3_2026' },
  'evolution-kernel': { debut: '2026-04', era: 'gen3_2026' },
  autocompile: { debut: '2026-03', era: 'gen3_2026' },
  thetaevolve: { debut: '2025-11', era: 'gen2_llm' },
  shinkaevolve: { debut: '2025-09', era: 'gen2_llm' },
  symtorch: { debut: '2025-07', era: 'gen2_llm' },
  quantevolve: { debut: '2025-05', era: 'gen2_llm' },
  'openalpha-evolve': { debut: '2025-05', era: 'gen2_llm' },
  openevolve: { debut: '2025-05', era: 'gen2_llm' },
  'poe-world': { debut: '2025-05', era: 'gen2_llm' },
  'alphaevolve-results': { debut: '2025-05', era: 'gen2_llm' },
  worldcoder: { debut: '2024-12', era: 'gen2_llm' },
  llm4ad: { debut: '2024-11', era: 'gen2_llm' },
  'interpreter-py': { debut: '2024-07', era: 'gen2_llm' },
  llamea: { debut: '2024-06', era: 'gen2_llm' },
  'llm-sr': { debut: '2024-04', era: 'gen2_llm' },
  eoh: { debut: '2024-03', era: 'gen2_llm' },
  funsearch: { debut: '2023-11', era: 'gen2_llm' },
  reevo: { debut: '2023-11', era: 'gen2_llm' },
  alphadev: { debut: '2023-05', era: 'gen2_llm' },
  'live-svg-vectorization': { debut: '2022-03', era: 'gen1_classic' },
  'pi-prl': { debut: '2022-03', era: 'gen1_classic' },
  pyoperon: { debut: '2021-12', era: 'gen1_classic' },
  pirl: { debut: '2021-05', era: 'gen1_classic' },
  pysr: { debut: '2020-09', era: 'gen1_classic' },
  dso: { debut: '2020-02', era: 'gen1_classic' },
  imodels: { debut: '2019-07', era: 'gen1_classic' },
  'interpretml-interpret': { debut: '2019-05', era: 'gen1_classic' },
  dreamcoder: { debut: '2018-01', era: 'gen1_classic' },
  'makehuman-parametric-face': { debut: '2017-04', era: 'gen1_classic' },
  gplearn: { debut: '2015-03', era: 'gen1_classic' },
  'dlib-face-trees': { debut: '2014-06', era: 'gen1_classic' },
});

export const STARTER_PACKS = deepFreeze({
  m1max: {
    id: 'm1max',
    i18nKey: 'pack_m1max',
    label_zh: 'M1 Max 实测包',
    label_en: 'M1 Max Benchmarked',
    ids: ['pybot', 'funsearch'],
  },
  face_visual: {
    id: 'face_visual',
    i18nKey: 'pack_face',
    label_zh: '人脸与视觉代码包',
    label_en: 'Face & Vision Code',
    ids: [
      'beating-neural-nets-cifar100',
      'beating-neural-nets-imagenet-go',
      'dlib-face-trees',
      'makehuman-parametric-face',
      'pictor-visual-program',
      'live-svg-vectorization',
    ],
  },
  l1_ready: {
    id: 'l1_ready',
    i18nKey: 'pack_l1',
    label_zh: 'L1 直装零依赖包',
    label_en: 'L1 Ready-to-Run',
    ids: [
      'pybot',
      'beating-neural-nets-cifar100',
      'beating-neural-nets-imagenet-go',
      'envpool-atari-heuristics',
      'funsearch',
      'alphadev',
      'alphaevolve-results',
      'interpreter-py',
      'pirl',
      'pi-prl',
      'imodels',
      'agent-humanoid-retargeter',
      'interpretml-interpret',
      'dlib-face-trees',
      'makehuman-parametric-face',
    ],
  },
  runnable_5: {
    id: 'runnable_5',
    i18nKey: 'pack_runnable_5',
    label_zh: '可直跑 5 项体验包',
    label_en: '5 Live Browser Runners',
    ids: ['funsearch', 'pi-prl', 'pysr', 'alphadev', 'dlib-face-trees'],
  },
});

function resolveEntryDomain(entry) {
  if (!entry) return 'math_algo';
  const id = String(entry.id || '');
  const sub = String(entry.subcategory || '');
  const tags = Array.isArray(entry.tags) ? entry.tags.join(' ').toLowerCase() : '';

  if (
    id === 'dlib-face-trees' ||
    id === 'makehuman-parametric-face' ||
    id === 'pictor-visual-program' ||
    id === 'live-svg-vectorization' ||
    id === 'beating-neural-nets-cifar100' ||
    id === 'beating-neural-nets-imagenet-go' ||
    /face|portrait|visual-program|image-to-svg|cifar|imagenet/.test(tags)
  ) {
    return 'face_visual';
  }
  if (sub === '1A_chat_nlp_rules' || id === 'interpretml-interpret') {
    return 'chat_rules';
  }
  if (sub === '1B_vision_control_games') {
    return 'control_games';
  }
  if (sub === '1C_systems_math_heuristics') {
    return 'math_algo';
  }
  if (sub === '2A_evolutionary_llm') {
    return 'evo_factory';
  }
  if (sub === '2B_symbolic_tree_distill') {
    return 'symbolic_eq';
  }
  if (sub === '2C_world_trace_compiler') {
    return 'world_trace';
  }
  return 'math_algo';
}

function resolveEntryBenchmarks(entry, domainId) {
  const id = String((entry && entry.id) || '');
  if (Object.prototype.hasOwnProperty.call(ENTRY_BENCHMARKS, id)) {
    return [...ENTRY_BENCHMARKS[id]];
  }
  if (domainId === 'face_visual') return ['face_svg'];
  if (domainId === 'chat_rules') return ['smoltalk'];
  if (domainId === 'control_games') return ['mujoco_gym'];
  if (domainId === 'symbolic_eq') return ['srbench_feynman'];
  if (domainId === 'world_trace') return ['world_minigrid'];
  return ['binpack_or'];
}

function resolveEntryTimeline(entry) {
  const id = String((entry && entry.id) || '');
  if (Object.prototype.hasOwnProperty.call(ENTRY_TIMELINE, id)) {
    return ENTRY_TIMELINE[id];
  }
  const pushed = String((entry && entry.pushed_at) || '').slice(0, 7);
  if (pushed >= '2026-01') return { debut: pushed, era: 'gen3_2026' };
  if (pushed >= '2023-01') return { debut: pushed, era: 'gen2_llm' };
  return { debut: pushed || '2022-01', era: 'gen1_classic' };
}

function buildReceiptLookup(receipt) {
  const metrics = Object.create(null);
  if (!receipt || typeof receipt !== 'object') {
    return metrics;
  }

  if (Array.isArray(receipt.arenas)) {
    for (const arena of receipt.arenas) {
      if (!arena || typeof arena !== 'object') continue;
      const modelId = ARENA_TO_MODEL_ID[arena.arena_id];
      if (!modelId) continue;
      const pureLat = arena.pure_code && arena.pure_code.latency_p50_us;
      const loc = arena.artifact_loc;
      metrics[modelId] = {
        latencyUs: typeof pureLat === 'number' && Number.isFinite(pureLat) ? pureLat : null,
        loc: typeof loc === 'number' && Number.isInteger(loc) && loc > 0 ? loc : null,
      };
    }
  }

  if (Array.isArray(receipt.flagship_repo_probes)) {
    for (const probe of receipt.flagship_repo_probes) {
      if (!probe || typeof probe !== 'object' || !probe.id) continue;
      const latMs = probe.latency_p50_ms;
      const latencyUs =
        typeof latMs === 'number' && Number.isFinite(latMs)
          ? Math.round(latMs * 1000 * 10000) / 10000
          : null;
      const loc = probe.loc;
      metrics[probe.id] = {
        latencyUs,
        loc: typeof loc === 'number' && Number.isInteger(loc) && loc > 0 ? loc : null,
      };
    }
  }

  return metrics;
}

function normalizeSources(rawPayload) {
  const out = {};
  const map =
    rawPayload &&
    typeof rawPayload === 'object' &&
    rawPayload.artifacts &&
    typeof rawPayload.artifacts === 'object'
      ? rawPayload.artifacts
      : null;
  if (!map) return out;

  for (const [modelId, rec] of Object.entries(map)) {
    if (!rec || typeof rec !== 'object') continue;
    out[modelId] = {
      runner: typeof rec.runner === 'string' ? rec.runner : null,
      path: typeof rec.path === 'string' ? rec.path : null,
      language: typeof rec.language === 'string' ? rec.language : null,
      loc: typeof rec.loc === 'number' && Number.isFinite(rec.loc) ? rec.loc : null,
      source: typeof rec.source === 'string' ? rec.source : '',
    };
  }
  return out;
}

function enrichModel(entry, receiptMetrics) {
  const id = String(entry.id || '');
  const domain = resolveEntryDomain(entry);
  const benchmarks = resolveEntryBenchmarks(entry, domain);
  const timeline = resolveEntryTimeline(entry);
  const highlight = Object.prototype.hasOwnProperty.call(ENTRY_HIGHLIGHTS, id)
    ? ENTRY_HIGHLIGHTS[id]
    : null;
  const runnerId = Object.prototype.hasOwnProperty.call(RUNNABLE_RUNNER_MAP, id)
    ? RUNNABLE_RUNNER_MAP[id]
    : null;
  const measured = receiptMetrics[id] || null;
  const staticLoc = Object.prototype.hasOwnProperty.call(VERIFIED_STATIC_LOC, id)
    ? VERIFIED_STATIC_LOC[id]
    : null;
  const locEstimate = measured && measured.loc !== null ? measured.loc : staticLoc;
  const latencyUs = measured && measured.latencyUs !== null ? measured.latencyUs : null;

  return {
    ...entry,
    tags: Array.isArray(entry.tags) ? [...entry.tags] : [],
    runtime_caveat: entry.runtime_caveat !== undefined ? entry.runtime_caveat : null,
    static_lookup_note: entry.static_lookup_note !== undefined ? entry.static_lookup_note : null,
    domain,
    benchmarks,
    debut: timeline.debut,
    era: timeline.era,
    highlight_zh: highlight ? highlight.zh : null,
    highlight_en: highlight ? highlight.en : null,
    runnable: runnerId !== null,
    runner_id: runnerId,
    loc_estimate: locEstimate,
    m1max_latency_us: latencyUs,
  };
}

function hasMockFlag(payload) {
  if (!payload || typeof payload !== 'object') return false;
  return payload.is_mock === true || payload.mock === true || payload.synthetic === true;
}

async function fetchJsonWithFallback(fetchFn, livePath, fallbackPath) {
  const res = await fetchFn(livePath, { cache: 'no-cache' });
  if (res && res.ok) {
    const data = await res.json();
    return { data, fromFallback: false };
  }
  if (res && res.status === 404) {
    const fbRes = await fetchFn(fallbackPath, { cache: 'no-cache' });
    if (!fbRes || !fbRes.ok) {
      throw new Error(`Fallback HTTP ${fbRes ? fbRes.status : 'unknown'} for ${fallbackPath}`);
    }
    const data = await fbRes.json();
    return { data, fromFallback: true };
  }
  throw new Error(`HTTP ${res ? res.status : 'unknown'} for ${livePath}`);
}

async function fetchOptionalSources(fetchFn, livePath) {
  try {
    const res = await fetchFn(livePath, { cache: 'no-cache' });
    if (!res || !res.ok) {
      return {};
    }
    const data = await res.json();
    return normalizeSources(data);
  } catch {
    return {};
  }
}

let cachedBundle = null;
let cachedModels = Object.freeze([]);
let cachedModelMap = new Map();
let cachedDisqualified = null;
let cachedReceipt = null;
let cachedSources = Object.freeze({});
let inflightLoad = null;

export async function loadAllData(options = {}) {
  const force = Boolean(options && options.force);
  if (cachedBundle && !force) {
    return cachedBundle;
  }
  if (inflightLoad && !force) {
    return inflightLoad;
  }

  const fetchFn = typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null;
  if (!fetchFn) {
    throw new Error('fetch is not available in this runtime');
  }

  const task = (async () => {
    const [catRes, disRes, recRes, rawSources] = await Promise.all([
      fetchJsonWithFallback(fetchFn, LIVE_PATHS.catalog, MOCK_FALLBACK_PATHS.catalog),
      fetchJsonWithFallback(fetchFn, LIVE_PATHS.disqualified, MOCK_FALLBACK_PATHS.disqualified),
      fetchJsonWithFallback(fetchFn, LIVE_PATHS.receipt, MOCK_FALLBACK_PATHS.receipt),
      fetchOptionalSources(fetchFn, LIVE_PATHS.sources),
    ]);

    if (!catRes.data || !Array.isArray(catRes.data.entries)) {
      throw new Error('Invalid catalog payload: expected entries array');
    }
    if (!disRes.data || !Array.isArray(disRes.data.items)) {
      throw new Error('Invalid disqualified payload: expected items array');
    }
    if (!recRes.data || !Array.isArray(recRes.data.arenas)) {
      throw new Error('Invalid receipt payload: expected arenas array');
    }

    const receiptMetrics = buildReceiptLookup(recRes.data);
    const enrichedModels = catRes.data.entries.map((entry) => enrichModel(entry, receiptMetrics));
    const frozenModels = deepFreeze(enrichedModels);
    const frozenDisqualified = deepFreeze(disRes.data);
    const frozenReceipt = deepFreeze(recRes.data);
    const frozenSources = deepFreeze(rawSources);

    const usedFallback = Boolean(catRes.fromFallback || disRes.fromFallback || recRes.fromFallback);
    const anyMockFlag =
      hasMockFlag(catRes.data) || hasMockFlag(disRes.data) || hasMockFlag(recRes.data);
    const dataSource = usedFallback || anyMockFlag ? 'mock' : 'live';

    const bundle = deepFreeze({
      models: frozenModels,
      disqualified: frozenDisqualified,
      receipt: frozenReceipt,
      sources: frozenSources,
      dataSource,
      usedFallback,
      anyMockFlag,
    });

    const nextMap = new Map();
    for (const model of frozenModels) {
      if (model && model.id) {
        nextMap.set(model.id, model);
      }
    }

    cachedModels = frozenModels;
    cachedModelMap = nextMap;
    cachedDisqualified = frozenDisqualified;
    cachedReceipt = frozenReceipt;
    cachedSources = frozenSources;
    cachedBundle = bundle;
    return bundle;
  })();

  inflightLoad = task;
  try {
    return await task;
  } finally {
    if (inflightLoad === task) {
      inflightLoad = null;
    }
  }
}

export function getModels() {
  return cachedModels;
}

export function getModelById(id) {
  if (typeof id !== 'string' || !id) return null;
  return cachedModelMap.get(id) || null;
}

export function getArtifactSource(modelId) {
  if (typeof modelId !== 'string' || !modelId) return null;
  return Object.prototype.hasOwnProperty.call(cachedSources, modelId)
    ? cachedSources[modelId]
    : null;
}

export function getDisqualified() {
  return cachedDisqualified;
}

export function getReceipt() {
  return cachedReceipt;
}
