/* CodeModels v4 — Data SSOT: Catalog, Four-Pillar Taxonomy, Disqualified Boundaries, M1 Max Receipt & Artifact Sources
 * Zero-build ES module · Strict relative paths · Deeply frozen in-memory cache
 */

const LIVE_PATHS = Object.freeze({
  catalog: './data/catalog.json',
  disqualified: './data/disqualified.json',
  receipt: './data/m1max_receipt.json',
  sources: './data/artifact_sources.json',
  colabReceipt: './data/colab_x86_receipt.json',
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

export const PILLAR_DEFS = deepFreeze([
  {
    id: 'all',
    code: 'ALL',
    i18nKey: 'pillar_all',
    shortKey: 'pillar_all_short',
    badgeKey: 'pillar_all_badge',
    descKey: 'pillar_all_desc',
  },
  {
    id: 'code-model',
    code: 'P1',
    i18nKey: 'pillar_code_model',
    shortKey: 'pillar_code_model_short',
    badgeKey: 'pillar_code_model_badge',
    descKey: 'pillar_code_model_desc',
  },
  {
    id: 'code-asset',
    code: 'P2',
    i18nKey: 'pillar_code_asset',
    shortKey: 'pillar_code_asset_short',
    badgeKey: 'pillar_code_asset_badge',
    descKey: 'pillar_code_asset_desc',
  },
  {
    id: 'memory-code',
    code: 'P3',
    i18nKey: 'pillar_memory_code',
    shortKey: 'pillar_memory_code_short',
    badgeKey: 'pillar_memory_code_badge',
    descKey: 'pillar_memory_code_desc',
  },
  {
    id: 'code-factory',
    code: 'P4',
    i18nKey: 'pillar_code_factory',
    shortKey: 'pillar_code_factory_short',
    badgeKey: 'pillar_code_factory_badge',
    descKey: 'pillar_code_factory_desc',
  },
]);

export const PURITY_DEFS = deepFreeze([
  {
    id: 'all',
    i18nKey: 'purity_all',
    shortKey: 'purity_all_short',
    badgeKey: 'purity_all_badge',
    descKey: 'purity_all_desc',
  },
  {
    id: 'tier-a-symbolic',
    i18nKey: 'purity_tier_a',
    shortKey: 'purity_tier_a_short',
    badgeKey: 'purity_tier_a_badge',
    descKey: 'purity_tier_a_desc',
  },
  {
    id: 'tier-b-measured-prior',
    i18nKey: 'purity_tier_b',
    shortKey: 'purity_tier_b_short',
    badgeKey: 'purity_tier_b_badge',
    descKey: 'purity_tier_b_desc',
  },
  {
    id: 'factory-offline',
    i18nKey: 'purity_factory',
    shortKey: 'purity_factory_short',
    badgeKey: 'purity_factory_badge',
    descKey: 'purity_factory_desc',
  },
]);

const VALID_PILLARS = new Set(['code-model', 'code-asset', 'memory-code', 'code-factory']);
const VALID_PURITY_TIERS = new Set(['tier-a-symbolic', 'tier-b-measured-prior', 'factory-offline']);
const VALID_PREVIEW_KINDS = new Set(['thumb', 'equation', 'metric-flow', 'memory-pipe']);
const VALID_ENTRY_ID_RE = /^[a-z0-9][a-z0-9-]{1,48}$/;

// Deterministic 43-entry fallback mapping strictly derived from CONTRACT.md §3.1
const ENTRY_PILLAR_MAP = Object.freeze({
  // P1 · code-model (15)
  pybot: 'code-model',
  'beating-neural-nets-cifar100': 'code-model',
  'beating-neural-nets-imagenet-go': 'code-model',
  'envpool-atari-heuristics': 'code-model',
  funsearch: 'code-model',
  alphadev: 'code-model',
  'alphaevolve-results': 'code-model',
  'interpreter-py': 'code-model',
  pirl: 'code-model',
  'pi-prl': 'code-model',
  imodels: 'code-model',
  'agent-humanoid-retargeter': 'code-model',
  'interpretml-interpret': 'code-model',
  'dlib-face-trees': 'code-model',
  'formula-ai-pilots': 'code-model',
  // P2 · code-asset (4)
  'nobody-webgpu': 'code-asset',
  'mote-living-planet': 'code-asset',
  'let-me-paper-world': 'code-asset',
  'makehuman-parametric-face': 'code-asset',
  // P3 · memory-code (5)
  worldcoder: 'memory-code',
  'poe-world': 'memory-code',
  autocompile: 'memory-code',
  dreamcoder: 'memory-code',
  'evolution-kernel': 'memory-code',
  // P4 · code-factory (19)
  'photoskin-skill': 'code-factory',
  openevolve: 'code-factory',
  shinkaevolve: 'code-factory',
  'openalpha-evolve': 'code-factory',
  llm4ad: 'code-factory',
  'llm4ad-next': 'code-factory',
  eoh: 'code-factory',
  reevo: 'code-factory',
  llamea: 'code-factory',
  thetaevolve: 'code-factory',
  quantevolve: 'code-factory',
  pysr: 'code-factory',
  symtorch: 'code-factory',
  'llm-sr': 'code-factory',
  dso: 'code-factory',
  gplearn: 'code-factory',
  pyoperon: 'code-factory',
  'pictor-visual-program': 'code-factory',
  'live-svg-vectorization': 'code-factory',
});

// Deterministic purity-tier fallback mapping strictly derived from CONTRACT.md §3.2
const ENTRY_PURITY_MAP = Object.freeze({
  'nobody-webgpu': 'tier-b-measured-prior',
  'beating-neural-nets-cifar100': 'tier-b-measured-prior',
  'beating-neural-nets-imagenet-go': 'tier-b-measured-prior',
  'dlib-face-trees': 'tier-b-measured-prior',
  'makehuman-parametric-face': 'tier-b-measured-prior',
});

// Public live demos strictly from CONTRACT.md §3.3
const ENTRY_LIVE_DEMO_MAP = Object.freeze({
  'nobody-webgpu': 'https://lab.edizegemercan.com/play/nobody/?lang=en',
  'photoskin-skill': 'https://lab.edizegemercan.com/play/photoskin/?lang=en',
  'mote-living-planet': 'https://lab.edizegemercan.com/play/mote/?lang=en',
  'let-me-paper-world': 'https://lab.edizegemercan.com/play/let-me/?lang=en',
  'formula-ai-pilots': 'https://lab.edizegemercan.com/posts/formula-ai-season/',
});

// Disclosed dual-ledger fallbacks anchored to CONTRACT.md §3.3 & catalog.json static_lookup_note
const ENTRY_LEDGER_FALLBACKS = deepFreeze({
  'nobody-webgpu': {
    compile_origin: 'Gemini 9-view measured tables + procedural WebGPU/TS skin engine',
    compile_badge: 'Measured Prior · DLR ~0.33',
    runtime_bytes: 3460300,
    runtime_label: '~3.3 MB single-HTML (0 weights · 0 images)',
    dlr_ratio: 0.33,
    baked_data_bytes: 1141899,
    prior_schema:
      '84 lines (~1/3 of 3.3 MB build): 12,000 creases, 17,196 spots, 104x104 coarse color grid, 31 cross-age facial measurements; 165K-vertex mesh + 51,855 480Hz soft-tissue units + 34,800 water particles + blood/melanin optics; zero neural weights, zero image/audio files, zero 3D scans.',
    intrinsic_edit_axes: [
      'age_8_to_90',
      'temperature_-15_to_45C',
      'soft_tissue_cheek_pull',
      'flashlight_subsurface_scatter',
      'water_splash_and_hair_dryer',
    ],
    audit_ref: 'EddizEge/nobody@285b40c',
  },
  'photoskin-skill': {
    compile_origin: 'Offline portrait-to-procedural-skin compiler (Python / WGSL)',
    compile_badge: 'Offline Factory · WGSL',
    runtime_bytes: null,
    runtime_label: 'WGSL shader + parametric skin rig (0 weights)',
    dlr_ratio: null,
    baked_data_bytes: null,
    prior_schema: null,
    intrinsic_edit_axes: ['albedo_melanin_tone', 'pore_wrinkle_scale', 'subsurface_scatter'],
    audit_ref: 'EddizEge/photoskin@907570d',
  },
  'mote-living-planet': {
    compile_origin: 'Procedural WebGL/TypeScript living-planet generator',
    compile_badge: 'Symbolic Pure Code',
    runtime_bytes: null,
    runtime_label: 'WebGL/TS (0 weights · 0 assets)',
    dlr_ratio: 0,
    baked_data_bytes: 0,
    prior_schema: null,
    intrinsic_edit_axes: ['orbital_time_season', 'terrain_climate_seed'],
    audit_ref: 'EddizEge/mote@a59f7c6',
  },
  'let-me-paper-world': {
    compile_origin: 'Procedural WebGL/TypeScript paper-world scene engine',
    compile_badge: 'Symbolic Pure Code',
    runtime_bytes: null,
    runtime_label: 'WebGL/TS (0 weights · 0 assets)',
    dlr_ratio: 0,
    baked_data_bytes: 0,
    prior_schema: null,
    intrinsic_edit_axes: ['paper_fold_layout', 'lighting_mood'],
    audit_ref: 'EddizEge/let-me@5de5fb7',
  },
  'formula-ai-pilots': {
    compile_origin: 'Pure TypeScript autonomous racing pilots (0 weights)',
    compile_badge: 'Symbolic Pure Code',
    runtime_bytes: null,
    runtime_label: 'TypeScript pilot scripts (0 weights)',
    dlr_ratio: 0,
    baked_data_bytes: 0,
    prior_schema: null,
    intrinsic_edit_axes: [],
    audit_ref: 'EddizEge/formula-ai@5c33bc7',
  },
  'beating-neural-nets-cifar100': {
    compile_origin: 'Offline Heuristic Learning -> standalone C rules + vote table',
    compile_badge: 'Measured Prior · Vote Table',
    runtime_bytes: 1624148,
    runtime_label: '1.62 MB native C (py42: 1.7 KB)',
    dlr_ratio: 'unmeasured',
    baked_data_bytes: 1616308,
    prior_schema:
      'weights/rules (1,616,308 B vote table) paired with native/rules.c (525 lines); zero training photos in rules/py/wasm builds.',
    intrinsic_edit_axes: ['class_threshold_scaling', 'rule_pruning_budget'],
    audit_ref: 'Trinkle23897/beating-neural-nets@5f1ed96',
  },
  'beating-neural-nets-imagenet-go': {
    compile_origin: 'Offline Fisher-vector + closed-form Ridge / Go pattern discovery',
    compile_badge: 'Measured Prior · Linear/Table',
    runtime_bytes: null,
    runtime_label: '62.18 MiB ImageNet ridge + 34.86 MiB Go policy',
    dlr_ratio: null,
    baked_data_bytes: 65197749,
    prior_schema:
      'ImageNet 6.3 data.pt (65,197,749 B closed-form linear ridge weights, zero gradient descent) and Go 6.3 policy.bin (36,548,684 B pattern/policy tables).',
    intrinsic_edit_axes: ['ridge_regularization_scale', 'mcts_search_budget'],
    audit_ref: 'Trinkle23897/beating-neural-nets@5f1ed96',
  },
  'dlib-face-trees': {
    compile_origin: 'Offline gradient-boosted pixel-difference regression trees (CVPR 2014)',
    compile_badge: 'Measured Prior · Tree Table',
    runtime_bytes: null,
    runtime_label: 'C++ HOG + static regression-tree table',
    dlr_ratio: null,
    baked_data_bytes: null,
    prior_schema:
      'Explicit ensemble of shallow pixel-difference regression trees loaded from a static split-node table (zero neural matrix multiplications).',
    intrinsic_edit_axes: ['shape_smile_curvature', 'shape_brow_raise', 'shape_jaw_open'],
    audit_ref: 'davisking/dlib@659430b',
  },
  'makehuman-parametric-face': {
    compile_origin: 'Explicit anatomical morph-target rules & parametric topology',
    compile_badge: 'Measured Prior · Morph Deltas',
    runtime_bytes: null,
    runtime_label: 'Pure Python parametric mesh & morph targets',
    dlr_ratio: null,
    baked_data_bytes: null,
    prior_schema:
      'Explicit anatomical morph-target interpolation deltas and parametric topology tables rather than neural generative weights.',
    intrinsic_edit_axes: ['age_expression_morph', 'cranial_proportion', 'body_anthropometry'],
    audit_ref: 'makehumancommunity/makehuman@a8bc2d5',
  },
});

const RUNNABLE_RUNNER_MAP = Object.freeze({
  funsearch: 'bin-packing',
  'pi-prl': 'cartpole',
  pysr: 'feynman',
  alphadev: 'alphadev-sort',
  'dlib-face-trees': 'explicit-rules',
  'nobody-webgpu': 'parametric-asset',
  worldcoder: 'memory-reflex',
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
  'nobody-webgpu': { zh: '165K 顶点参数人脸 · 480Hz 软组织', en: '165K-vtx WebGPU face · 480Hz tissue' },
  'photoskin-skill': { zh: '照片→程序化皮肤 WGSL 工厂', en: 'Photo-to-WGSL skin rig compiler' },
  'mote-living-planet': { zh: 'WebGL 程序化活体星球', en: 'Procedural WebGL living planet' },
  'let-me-paper-world': { zh: 'WebGL 程序化折纸世界', en: 'Procedural WebGL paper world' },
  'formula-ai-pilots': { zh: '纯 TS 赛车自主驾驶策略', en: 'Pure-TS autonomous racing pilots' },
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
  'nobody-webgpu': ['face_svg'],
  'photoskin-skill': ['face_svg', 'world_minigrid'],
  'mote-living-planet': ['world_minigrid'],
  'let-me-paper-world': ['world_minigrid'],
  'formula-ai-pilots': ['mujoco_gym'],
});

const ENTRY_TIMELINE = deepFreeze({
  'nobody-webgpu': { debut: '2026-12', era: 'gen3_2026' },
  'photoskin-skill': { debut: '2026-12', era: 'gen3_2026' },
  'mote-living-planet': { debut: '2026-12', era: 'gen3_2026' },
  'let-me-paper-world': { debut: '2026-12', era: 'gen3_2026' },
  'formula-ai-pilots': { debut: '2026-12', era: 'gen3_2026' },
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
      'nobody-webgpu',
      'photoskin-skill',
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
      'nobody-webgpu',
      'mote-living-planet',
      'let-me-paper-world',
      'formula-ai-pilots',
    ],
  },
  runnable_5: {
    id: 'runnable_5',
    i18nKey: 'pack_runnable_5',
    label_zh: '可直跑 7 项体验包',
    label_en: '7 Live Browser Runners',
    ids: [
      'funsearch',
      'pi-prl',
      'pysr',
      'alphadev',
      'dlib-face-trees',
      'nobody-webgpu',
      'worldcoder',
    ],
  },
  four_pillars: {
    id: 'four_pillars',
    i18nKey: 'pack_four_pillars',
    label_zh: '四柱旗舰体验包',
    label_en: '4-Pillar Flagships',
    ids: ['beating-neural-nets-cifar100', 'nobody-webgpu', 'worldcoder', 'photoskin-skill'],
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
    id === 'nobody-webgpu' ||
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

function resolveEntryPillar(entry) {
  if (entry && typeof entry.pillar === 'string' && VALID_PILLARS.has(entry.pillar)) {
    return entry.pillar;
  }
  const id = String((entry && entry.id) || '');
  if (Object.prototype.hasOwnProperty.call(ENTRY_PILLAR_MAP, id)) {
    return ENTRY_PILLAR_MAP[id];
  }
  return entry && entry.tier === 'L2_factory' ? 'code-factory' : 'code-model';
}

function resolveEntryPurityTier(entry, pillar) {
  if (entry && typeof entry.purity_tier === 'string' && VALID_PURITY_TIERS.has(entry.purity_tier)) {
    return entry.purity_tier;
  }
  const id = String((entry && entry.id) || '');
  if (Object.prototype.hasOwnProperty.call(ENTRY_PURITY_MAP, id)) {
    return ENTRY_PURITY_MAP[id];
  }
  if (pillar === 'code-factory' || (entry && entry.tier === 'L2_factory')) {
    return 'factory-offline';
  }
  return 'tier-a-symbolic';
}

function resolveCompiledBy(entry) {
  const id = String((entry && entry.id) || '');
  const raw = entry && typeof entry.compiled_by === 'string' ? entry.compiled_by.trim() : '';
  if (raw && raw !== id && VALID_ENTRY_ID_RE.test(raw)) {
    return raw;
  }
  return null;
}

function resolveLiveDemoUrl(entry) {
  const raw = entry && typeof entry.live_demo_url === 'string' ? entry.live_demo_url.trim() : '';
  if (raw && raw.startsWith('https://')) {
    return raw;
  }
  const id = String((entry && entry.id) || '');
  if (Object.prototype.hasOwnProperty.call(ENTRY_LIVE_DEMO_MAP, id)) {
    return ENTRY_LIVE_DEMO_MAP[id];
  }
  return null;
}

function formatLatencyBadge(latencyUs) {
  if (typeof latencyUs !== 'number' || !Number.isFinite(latencyUs)) return null;
  if (latencyUs < 1) return `${latencyUs.toFixed(2)} us`;
  if (latencyUs < 1000) return `${latencyUs.toFixed(latencyUs < 10 ? 2 : 1)} us`;
  return `${(latencyUs / 1000).toFixed(latencyUs < 10000 ? 2 : 1)} ms`;
}

function extractEntrypointName(entry) {
  const url = entry && typeof entry.artifact_entrypoint_url === 'string'
    ? entry.artifact_entrypoint_url
    : '';
  const tail = url.split('/').pop() || '';
  return tail || String((entry && entry.language) || 'pure-code');
}

function normalizeLedger(entry, pillar, purityTier, locEstimate) {
  const id = String((entry && entry.id) || '');
  const raw = entry && entry.ledger && typeof entry.ledger === 'object' ? entry.ledger : null;
  const fb = Object.prototype.hasOwnProperty.call(ENTRY_LEDGER_FALLBACKS, id)
    ? ENTRY_LEDGER_FALLBACKS[id]
    : null;

  const defaultOrigin =
    pillar === 'code-factory'
      ? 'Offline AI / search / symbolic compiler (0 runtime weights)'
      : pillar === 'memory-code'
        ? 'Trajectory / trace compiled into deterministic pure code'
        : pillar === 'code-asset'
          ? 'Procedural parametric asset module (0 weights)'
          : 'Offline discovery / distillation -> standalone code';

  const defaultBadge =
    purityTier === 'factory-offline'
      ? 'Offline Factory'
      : purityTier === 'tier-b-measured-prior'
        ? 'Measured Prior'
        : 'Symbolic Pure Code';

  const lang = (entry && entry.language) || (entry && entry.artifact_format) || 'Pure code';
  const defaultRuntimeLabel =
    locEstimate !== null ? `${lang} · ${locEstimate} LOC (0 weights)` : `${lang} · 0 weights`;

  const shortCommit = String((entry && entry.verified_commit) || '').slice(0, 7);
  const defaultAuditRef =
    entry && entry.repo_full_name && shortCommit
      ? `${entry.repo_full_name}@${shortCommit}`
      : shortCommit || null;

  const pickNonEmptyStr = (candidate, fallback) => {
    if (typeof candidate === 'string' && candidate.trim().length > 0) return candidate.trim();
    return fallback !== undefined ? fallback : null;
  };

  const pickByteCount = (candidate, fallback) => {
    if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate >= 0) {
      return Math.round(candidate);
    }
    return fallback !== undefined ? fallback : null;
  };

  const pickDlr = (candidate, fallback) => {
    if (typeof candidate === 'number' && Number.isFinite(candidate)) return candidate;
    if (typeof candidate === 'string' && candidate.trim().length > 0) return candidate.trim();
    return fallback !== undefined ? fallback : null;
  };

  const pickAxes = (candidate, fallback) => {
    if (Array.isArray(candidate) && candidate.length > 0) {
      return candidate.filter((item) => typeof item === 'string' && item.trim().length > 0);
    }
    return Array.isArray(fallback) ? [...fallback] : [];
  };

  const staticNote =
    entry && typeof entry.static_lookup_note === 'string' && entry.static_lookup_note.trim().length > 0
      ? entry.static_lookup_note.trim()
      : null;

  return {
    compile_origin: pickNonEmptyStr(raw && raw.compile_origin, (fb && fb.compile_origin) || defaultOrigin),
    compile_badge: pickNonEmptyStr(raw && raw.compile_badge, (fb && fb.compile_badge) || defaultBadge),
    runtime_bytes: pickByteCount(raw && raw.runtime_bytes, fb ? fb.runtime_bytes : null),
    runtime_label: pickNonEmptyStr(raw && raw.runtime_label, (fb && fb.runtime_label) || defaultRuntimeLabel),
    dlr_ratio: pickDlr(raw && raw.dlr_ratio, fb ? fb.dlr_ratio : null),
    baked_data_bytes: pickByteCount(raw && raw.baked_data_bytes, fb ? fb.baked_data_bytes : null),
    prior_schema: pickNonEmptyStr(raw && raw.prior_schema, (fb && fb.prior_schema) || staticNote),
    intrinsic_edit_axes: pickAxes(raw && raw.intrinsic_edit_axes, fb ? fb.intrinsic_edit_axes : []),
    audit_ref: pickNonEmptyStr(raw && raw.audit_ref, (fb && fb.audit_ref) || defaultAuditRef),
  };
}

function isSafeRelativeThumb(src) {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed || !trimmed.startsWith('./')) return false;
  if (trimmed.includes('..') || trimmed.includes(':')) return false;
  return true;
}

function normalizePreview(entry, highlight, locEstimate, latencyUs) {
  const id = String((entry && entry.id) || '');
  const name = String((entry && entry.name) || id || 'CodeModel');
  const raw = entry && entry.preview && typeof entry.preview === 'object' ? entry.preview : null;

  const latText = formatLatencyBadge(latencyUs);
  let defaultMetricLabel = 'Stars';
  let defaultMetricValue = `${typeof entry.stars === 'number' ? entry.stars.toLocaleString('en-US') : 0} ★`;
  if (latText !== null) {
    defaultMetricLabel = 'M1 Max';
    defaultMetricValue = latText;
  } else if (locEstimate !== null) {
    defaultMetricLabel = 'LOC';
    defaultMetricValue = `${locEstimate} LOC`;
  }

  const pickStr = (candidate, fallback) => {
    if (typeof candidate === 'string' && candidate.trim().length > 0) return candidate.trim();
    return fallback;
  };

  const kind =
    raw && typeof raw.kind === 'string' && VALID_PREVIEW_KINDS.has(raw.kind.trim())
      ? raw.kind.trim()
      : 'thumb';
  const defaultSrc = kind === 'thumb' ? `./assets/thumbs/${id}.svg` : '';
  const src = raw && isSafeRelativeThumb(raw.src) ? raw.src.trim() : defaultSrc;

  return {
    kind,
    src,
    alt: pickStr(raw && raw.alt, `${name} architecture preview`),
    caption_zh: pickStr(raw && raw.caption_zh, (highlight && highlight.zh) || String(entry.summary_zh || name)),
    caption_en: pickStr(raw && raw.caption_en, (highlight && highlight.en) || String(entry.summary_en || name)),
    credit_zh: raw && typeof raw.credit_zh === 'string' && raw.credit_zh.trim() ? raw.credit_zh.trim() : '',
    credit_en: raw && typeof raw.credit_en === 'string' && raw.credit_en.trim() ? raw.credit_en.trim() : '',
    snippet: pickStr(raw && raw.snippet, extractEntrypointName(entry)),
    metric_label: pickStr(raw && raw.metric_label, defaultMetricLabel),
    metric_value: pickStr(raw && raw.metric_value, defaultMetricValue),
  };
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
  const pillar = resolveEntryPillar(entry);
  const purityTier = resolveEntryPurityTier(entry, pillar);
  const compiledBy = resolveCompiledBy(entry);
  const liveDemoUrl = resolveLiveDemoUrl(entry);
  const ledger = normalizeLedger(entry, pillar, purityTier, locEstimate);
  const preview = normalizePreview(entry, highlight, locEstimate, latencyUs);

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
    pillar,
    purity_tier: purityTier,
    compiled_by: compiledBy,
    live_demo_url: liveDemoUrl,
    ledger,
    preview,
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

function normalizeColabReceipt(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.entries)) {
    return null;
  }
  const entries = raw.entries
    .filter((item) => item && typeof item === 'object' && typeof item.id === 'string' && item.id.trim().length > 0)
    .map((item) => ({
      ...item,
      id: item.id.trim(),
    }));
  const hw = raw.hardware && typeof raw.hardware === 'object' ? { ...raw.hardware } : {};
  const rawSummary = raw.summary && typeof raw.summary === 'object' ? raw.summary : {};
  const passed = Number.isFinite(rawSummary.passed)
    ? rawSummary.passed
    : entries.filter((e) => e.status === 'passed').length;
  const partial = Number.isFinite(rawSummary.partial)
    ? rawSummary.partial
    : entries.filter((e) => e.status === 'partial').length;
  const blocked = Number.isFinite(rawSummary.blocked)
    ? rawSummary.blocked
    : entries.filter((e) => e.status === 'blocked').length;
  const l1Entries = entries.filter((e) => e.tier === 'L1_artifact');
  const l2Entries = entries.filter((e) => e.tier === 'L2_factory');

  return {
    schema: typeof raw.schema === 'string' ? raw.schema : 'codemodels.colab_x86_receipt.v1',
    is_mock: Boolean(raw.is_mock),
    generated_at: typeof raw.generated_at === 'string' ? raw.generated_at : '',
    session_name: typeof raw.session_name === 'string' ? raw.session_name : '',
    keep_alive: Boolean(raw.keep_alive),
    hardware: hw,
    summary: {
      target_count: Number.isFinite(rawSummary.target_count) ? rawSummary.target_count : entries.length,
      passed,
      partial,
      blocked,
      l1_passed: Number.isFinite(rawSummary.l1_passed)
        ? rawSummary.l1_passed
        : l1Entries.filter((e) => e.status === 'passed').length,
      l1_total: Number.isFinite(rawSummary.l1_total) ? rawSummary.l1_total : l1Entries.length,
      l2_passed: Number.isFinite(rawSummary.l2_passed)
        ? rawSummary.l2_passed
        : l2Entries.filter((e) => e.status === 'passed').length,
      l2_total: Number.isFinite(rawSummary.l2_total) ? rawSummary.l2_total : l2Entries.length,
    },
    entries,
  };
}

async function fetchOptionalColabReceipt(fetchFn, livePath) {
  try {
    const res = await fetchFn(livePath, { cache: 'no-cache' });
    if (!res || !res.ok) {
      return null;
    }
    const data = await res.json();
    return normalizeColabReceipt(data);
  } catch {
    return null;
  }
}

let cachedBundle = null;
let cachedModels = Object.freeze([]);
let cachedModelMap = new Map();
let cachedDisqualified = null;
let cachedReceipt = null;
let cachedColabReceipt = null;
let cachedColabEntryMap = new Map();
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
    const [catRes, disRes, recRes, rawSources, rawColabReceipt] = await Promise.all([
      fetchJsonWithFallback(fetchFn, LIVE_PATHS.catalog, MOCK_FALLBACK_PATHS.catalog),
      fetchJsonWithFallback(fetchFn, LIVE_PATHS.disqualified, MOCK_FALLBACK_PATHS.disqualified),
      fetchJsonWithFallback(fetchFn, LIVE_PATHS.receipt, MOCK_FALLBACK_PATHS.receipt),
      fetchOptionalSources(fetchFn, LIVE_PATHS.sources),
      fetchOptionalColabReceipt(fetchFn, LIVE_PATHS.colabReceipt),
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
    const frozenColabReceipt = rawColabReceipt ? deepFreeze(rawColabReceipt) : null;
    const frozenSources = deepFreeze(rawSources);

    const usedFallback = Boolean(catRes.fromFallback || disRes.fromFallback || recRes.fromFallback);
    const anyMockFlag =
      hasMockFlag(catRes.data) || hasMockFlag(disRes.data) || hasMockFlag(recRes.data);
    const dataSource = usedFallback || anyMockFlag ? 'mock' : 'live';

    const bundle = deepFreeze({
      models: frozenModels,
      disqualified: frozenDisqualified,
      receipt: frozenReceipt,
      colabReceipt: frozenColabReceipt,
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

    const nextColabMap = new Map();
    if (frozenColabReceipt && Array.isArray(frozenColabReceipt.entries)) {
      for (const entry of frozenColabReceipt.entries) {
        if (entry && entry.id) {
          nextColabMap.set(entry.id, entry);
        }
      }
    }

    cachedModels = frozenModels;
    cachedModelMap = nextMap;
    cachedDisqualified = frozenDisqualified;
    cachedReceipt = frozenReceipt;
    cachedColabReceipt = frozenColabReceipt;
    cachedColabEntryMap = nextColabMap;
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

export function getColabReceipt() {
  return cachedColabReceipt;
}

export function getColabEntryById(id) {
  if (typeof id !== 'string' || !id) return null;
  return cachedColabEntryMap.get(id) || null;
}
