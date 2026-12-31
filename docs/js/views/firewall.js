/* CodeModels v4 — Four-Pillar Paradigm Manifesto, Purity Redlines & Exclusion Firewall (#view-firewall)
 * Exports: mountFirewall(containerEl), updateFirewall(state)
 * Pure DOM creation (zero innerHTML) · Neutral Codex tones + Amber warning badges
 */

import { getState, openOverlay, navigateView } from '../core/state.js';
import { clearNode, el } from '../core/dom.js';
import { t } from '../data/i18n.js';
import { getDisqualified } from '../data/models.js';

const FALLBACK_I18N = Object.freeze({
  zh: {
    firewall_title: '核验红线与排除边界防火墙',
    firewall_lead: 'CodeModels 严格区分「运行期零权重纯代码模型」与「本地量化推理 / 神经网络策略」。以下 10 类项目不予收录。',
    firewall_excluded_badge: '不予收录',
    firewall_included_badge: '收录标准',
    firewall_fallback_reason: '0 云端 API 账单不等于 0 神经网络推理：运行期仍需加载数 GB 黑盒权重并执行十亿级浮点矩阵乘。',
    firewall_unavailable: '未能加载排除边界数据，请检查 ./data/disqualified.json。',
    firewall_dist_aria: 'CodeModels 与 Ollama / GGUF 架构对比',
    firewall_pure_title: 'CodeModels（编译期 AI · 运行期纯代码）',
    firewall_excl_title: 'Ollama / GGUF / Local LLM（本地运行神经网络权重）',
    firewall_matrix_aria: '目录外 10 类排除边界矩阵',
    firewall_matrix_count: '项排除边界',
    firewall_cta_submit: '+ 提交符合红线的纯代码模型',
    firewall_cta_plaza: '← 返回模型广场',

    /* v4 3-Layer Official Narrative */
    firewall_narrative_aria: 'CodeModels 三层官方叙事',
    firewall_narrative_kicker: '官方三层范式叙事',
    firewall_narr_1_role: '01 · 认知目标',
    firewall_narr_1_title: 'Model Anything',
    firewall_narr_1_desc: '用显式、可计算的模型统一表达推理决策、世界/资产与过往经验。',
    firewall_narr_2_role: '02 · 编译期动作',
    firewall_narr_2_title: 'Code Anything / Compile Anything',
    firewall_narr_2_desc: '离线阶段借 AI、搜索或测量，将知识编译为人类可审的纯代码。',
    firewall_narr_3_role: '03 · 运行期资产 SSOT',
    firewall_narr_3_title: 'CodeModels',
    firewall_narr_3_desc: '横跨四正交支柱的 0 权重 · 0 Token · 可审计纯代码资产真源。',

    /* v4 4-Pillar Taxonomy */
    firewall_pillar_aria: '四正交支柱分类矩阵',
    firewall_pillar_heading: '四正交支柱（Four-Pillar Taxonomy）',
    firewall_pillar_lead: '前三大支柱（P1–P3）是部署期 0 权重 · 0 Token 的纯代码成品；P4 是离线编译工厂，按无环 compiled_by 指向其产出的 L1 成品。',
    firewall_pillar_examples_label: '典型条目',
    firewall_pillar_boundary_label: '排除边界',

    /* v4 Purity Redlines & DLR */
    firewall_purity_aria: '反偷运纯度红线与 DLR 双阈值分档',
    firewall_purity_heading: '反偷运纯度红线与 DLR 双阈值分档',
    firewall_purity_lead: '拒绝以“无依赖代码”名义夹带权重或烘焙图像；以数据-逻辑比（DLR）与烘焙字节数联合判定纯度档位。',
    firewall_rejects_title: '三条硬拒红线（Hard Rejects）',
    firewall_dlr_title: 'DLR 数据-逻辑比与纯度分档',
    firewall_dlr_scale_label: 'DLR（baked_data_bytes / total_artifact_bytes）',
    firewall_dlr_zone_a: 'Tier-A ≤15%',
    firewall_dlr_zone_b: 'Tier-B 15–50%',
    firewall_dlr_zone_r: '>50% 硬拒',
    firewall_dlr_example_label: '披露示例',

    /* v4 Heuristic Learning Callout */
    firewall_heuristic_aria: '启发式学习范式与四支柱映射',
    firewall_heuristic_heading: '启发式学习范式（Heuristic Learning）',
    firewall_heuristic_lead: '把“学习”从黑盒权重梯度重写，拉回可压缩、可缓存、可回归测试的软件工程闭环。',

    /* v4 Section Headers */
    firewall_dist_heading: '核心边界对照：CodeModels vs Ollama / GGUF',
    firewall_dist_lead: '省掉云端 API 账单并不等于去掉神经网络权重；以下五维对照划清运行期本质差异。',
    firewall_excluded_heading: '目录外 10 类排除边界矩阵',
    firewall_excluded_lead: '以下项目即使开源、免费或可本地运行，只要在部署期仍依赖黑盒权重、逐查询 LLM 或不可审计巨型表，均不予收录。',
  },
  en: {
    firewall_title: 'Verification Redlines & Exclusion Firewall',
    firewall_lead: 'CodeModels strictly separates zero-weight pure-code models from local quantized serving and neural policies. The 10 categories below are excluded.',
    firewall_excluded_badge: 'Excluded',
    firewall_included_badge: 'Included',
    firewall_fallback_reason: '$0 cloud API bill != 0 neural weights. Local serving still loads GBs of opaque weights and executes billions of matrix ops per query.',
    firewall_unavailable: 'Could not load exclusion boundary data. Check ./data/disqualified.json.',
    firewall_dist_aria: 'Architecture comparison: CodeModels vs Ollama / GGUF',
    firewall_pure_title: 'CodeModels (Compile-Time AI · Runtime Pure Code)',
    firewall_excl_title: 'Ollama / GGUF / Local LLM (Local Neural Weights)',
    firewall_matrix_aria: '10 excluded category boundary matrix',
    firewall_matrix_count: 'excluded categories',
    firewall_cta_submit: '+ Submit a Pure-Code Model',
    firewall_cta_plaza: '← Back to Model Plaza',

    /* v4 3-Layer Official Narrative */
    firewall_narrative_aria: 'CodeModels 3-layer official narrative',
    firewall_narrative_kicker: 'Official 3-Layer Paradigm Narrative',
    firewall_narr_1_role: '01 · Epistemic Goal',
    firewall_narr_1_title: 'Model Anything',
    firewall_narr_1_desc: 'Explicit computable models for inference, worlds/assets, and experience.',
    firewall_narr_2_role: '02 · Compile-Time Action',
    firewall_narr_2_title: 'Code Anything / Compile Anything',
    firewall_narr_2_desc: 'Offline AI, search, and measurement compile knowledge into pure code.',
    firewall_narr_3_role: '03 · Runtime Asset SSOT',
    firewall_narr_3_title: 'CodeModels',
    firewall_narr_3_desc: '0-Weight · 0-Token · auditable pure code across four orthogonal pillars.',

    /* v4 4-Pillar Taxonomy */
    firewall_pillar_aria: 'Four-pillar taxonomy comparison matrix',
    firewall_pillar_heading: 'Four-Pillar Taxonomy',
    firewall_pillar_lead: 'Pillars P1–P3 are standalone 0-weight, 0-token runtime artifacts. P4 is the offline compile-time factory linked via acyclic compiled_by edges.',
    firewall_pillar_examples_label: 'Examples',
    firewall_pillar_boundary_label: 'Boundary',

    /* v4 Purity Redlines & DLR */
    firewall_purity_aria: 'Anti-smuggling purity redlines and dual-threshold DLR tiers',
    firewall_purity_heading: 'Anti-Smuggling Purity Redlines & DLR Tiers',
    firewall_purity_lead: 'Blocks weight blobs and baked rasters disguised as pure code; assigns purity tiers jointly via Data-to-Logic Ratio (DLR) and baked byte size.',
    firewall_rejects_title: 'Three Hard Rejects',
    firewall_dlr_title: 'Dual-Threshold DLR Purity Tiers',
    firewall_dlr_scale_label: 'DLR (baked_data_bytes / total_artifact_bytes)',
    firewall_dlr_zone_a: 'Tier-A ≤15%',
    firewall_dlr_zone_b: 'Tier-B 15–50%',
    firewall_dlr_zone_r: '>50% Reject',
    firewall_dlr_example_label: 'Disclosure',

    /* v4 Heuristic Learning Callout */
    firewall_heuristic_aria: 'Heuristic learning paradigm mapped to the four pillars',
    firewall_heuristic_heading: 'Heuristic Learning Paradigm',
    firewall_heuristic_lead: 'Reframes learning from opaque weight gradients into compressible, cached, regression-tested software engineering.',

    /* v4 Section Headers */
    firewall_dist_heading: 'Core Boundary: CodeModels vs Ollama / GGUF',
    firewall_dist_lead: 'Eliminating cloud API fees does not eliminate neural weights. These five runtime dimensions draw the hard line.',
    firewall_excluded_heading: '10 Excluded Categories Matrix',
    firewall_excluded_lead: 'Open-source, free, or local repos are still excluded whenever runtime execution depends on black-box weights, per-query LLMs, or oversized lookup blobs.',
  },
});

const NARRATIVE_STEPS = Object.freeze([
  {
    roleKey: 'firewall_narr_1_role',
    titleKey: 'firewall_narr_1_title',
    descKey: 'firewall_narr_1_desc',
    isFinal: false,
  },
  {
    roleKey: 'firewall_narr_2_role',
    titleKey: 'firewall_narr_2_title',
    descKey: 'firewall_narr_2_desc',
    isFinal: false,
  },
  {
    roleKey: 'firewall_narr_3_role',
    titleKey: 'firewall_narr_3_title',
    descKey: 'firewall_narr_3_desc',
    isFinal: true,
  },
]);

const PILLAR_ITEMS = Object.freeze([
  {
    code: 'P1',
    slug: 'code-model',
    badgeClass: 'sec-badge sec-badge-ink',
    isFactory: false,
    titleZh: 'Code-as-Model · 代码即模型',
    titleEn: 'Code-as-Model',
    sig: 'Obs x → Pred / Action y',
    roleZh: '运行期 0 权重 / 0 Token 推理、分类、检测、控制与 5KB 机器人启发式。',
    roleEn: '0-weight, 0-token runtime inference, classification, detection, control, and 5KB robot heuristics.',
    examples: 'beating-neural-nets-cifar100, dlib-face-trees, envpool-atari-heuristics, pybot, formula-ai-pilots, alphadev, funsearch',
    boundaryZh: '≠ 神经网络预测器：运行期 0 权重、人类逐行可审控制流与规则，而非黑盒矩阵前向推理。',
    boundaryEn: '≠ NN predictors: 0 weights and line-by-line auditable logic, not a black-box forward pass over weight matrices.',
  },
  {
    code: 'P2',
    slug: 'code-asset',
    badgeClass: 'sec-badge sec-badge-ink',
    isFactory: false,
    titleZh: 'Code-as-Asset · 代码即资产',
    titleEn: 'Code-as-Asset',
    sig: 'Intrinsic Params θ × t → Editable Mesh / Shader / Scene',
    roleZh: '自带 ≥ 2 条内在语义编辑轴的独立参数化网格、物理与着色器代码模块。',
    roleEn: 'Standalone parametric mesh, physics, and shader code modules with ≥ 2 intrinsic semantic edit axes.',
    examples: 'nobody-webgpu, mote-living-planet, let-me-paper-world, makehuman-parametric-face',
    boundaryZh: '≠ 单体 DCC 桌面软件（如完整版 Blender）、静态位图 / 3D 扫描件，或神经网络视频 / 3D 生成器。',
    boundaryEn: '≠ Monolithic DCC desktop apps (like full Blender), static raster/3D scans, or neural video/3D generators.',
  },
  {
    code: 'P3',
    slug: 'memory-code',
    badgeClass: 'sec-badge sec-badge-ink',
    isFactory: false,
    titleZh: 'Memory-as-Code · 记忆即代码',
    titleEn: 'Memory-as-Code',
    sig: '(Trajectory τ_t, M_t) → M_{t+1}',
    roleZh: '将历史轨迹编译为 0 Token 确定性条件反射、程序化世界模型与可复用技能库。',
    roleEn: 'Compiles trajectories into 0-token deterministic reflexes, programmatic world models, and skill libraries.',
    examples: 'worldcoder, poe-world, autocompile, dreamcoder, evolution-kernel',
    boundaryZh: '≠ 运行期依赖 LLM 的原始 SKILL.md / 提示词包：未编译为可执行纯代码的文本编排不予收录。',
    boundaryEn: '≠ Raw runtime-LLM SKILL.md / prompt packs: uncompiled text instructions tied to live LLM calls are excluded.',
  },
  {
    code: 'P4',
    slug: 'code-factory',
    badgeClass: 'sec-badge sec-badge-slate',
    isFactory: true,
    titleZh: 'Code-Factory · 离线代码工厂',
    titleEn: 'Code-Factory',
    sig: 'Offline (Data / VLM / Search) ⇒ L1 Code ∈ {P1, P2, P3}',
    roleZh: '离线借 AI、视觉测量、进化搜索或符号回归生成 L1 产物，通过无环 compiled_by 关联。',
    roleEn: 'Offline AI, VLM measurement, evolutionary search, or symbolic regression emitting L1 code via acyclic compiled_by.',
    examples: 'openevolve, pysr, photoskin-skill, live-svg-vectorization, pictor-visual-program',
    boundaryZh: '≠ 逐查询在线代码生成：允许编译期调用 AI，但导出并部署上线的运行期产物必须是独立纯代码。',
    boundaryEn: '≠ Per-query online codegen: compile-time AI is allowed, yet the deployed runtime artifact must be standalone pure code.',
  },
]);

const HARD_REJECTS = Object.freeze([
  {
    num: '01',
    titleZh: '零神经网络权重 / 禁展开 MLP',
    titleEn: 'Zero neural weights / unrolled >32 MLP',
    detailZh: '严禁夹带 .pt / .onnx / .gguf / .npz 权重，或将超过 32 维的 MLP 硬编码展开为浮点乘加循环。',
    detailEn: 'Blocks .pt/.onnx/.gguf/.npz blobs and unrolled >32-unit MLP dot-product loops disguised as plain code.',
  },
  {
    num: '02',
    titleZh: '零 Base64 / 位图 / 顶点 RGB 偷运',
    titleEn: 'Zero Base64 / raster / vertex-RGB smuggling',
    detailZh: '禁止内嵌照片、Base64 贴图、巨型像素数组或烘焙顶点色扫描件冒充程序化生成资产。',
    detailEn: 'Blocks embedded photos, Base64 textures, giant pixel arrays, or baked vertex-RGB scans posing as procedural assets.',
  },
  {
    num: '03',
    titleZh: '≥ 2 条内在语义编辑轴',
    titleEn: '≥ 2 intrinsic semantic edit axes',
    detailZh: '参数化资产与实测先验条目必须暴露至少 2 条真实可编辑语义参数轴，而非不可改动的冻结数据块。',
    detailEn: 'Parametric assets and measured priors must expose at least 2 real semantic edit axes rather than frozen blobs.',
  },
]);

const DLR_TIERS = Object.freeze([
  {
    id: 'tier-a-symbolic',
    badgeZh: 'Tier-A · 纯符号',
    badgeEn: 'Tier-A · Pure Symbolic',
    badgeClass: 'sec-badge sec-badge-ink',
    thresholdZh: 'DLR ≤ 15% 或 baked_data_bytes ≤ 16 KB',
    thresholdEn: 'DLR ≤ 15% OR baked_data_bytes ≤ 16 KB',
    descZh: '纯算法、闭式数学公式、紧凑显式规则树与无大表程序化代码。',
    descEn: 'Pure algorithms, closed-form equations, compact rule trees, and procedural code without heavy baked tables.',
    exampleZh: '',
    exampleEn: '',
  },
  {
    id: 'tier-b-measured-prior',
    badgeZh: 'Tier-B · 实测先验',
    badgeEn: 'Tier-B · Measured Priors',
    badgeClass: 'sec-badge sec-badge-amber',
    thresholdZh: '15% < DLR ≤ 50% 且 baked_data_bytes > 16 KB',
    thresholdEn: '15% < DLR ≤ 50% AND baked_data_bytes > 16 KB',
    descZh: '必须诚实披露 prior_schema、compile_origin 与 ≥ 2 条 intrinsic_edit_axes。',
    descEn: 'MUST honestly disclose prior_schema, compile_origin, and ≥ 2 intrinsic_edit_axes.',
    exampleZh: 'nobody-webgpu（约 33% DLR，84 行实测表驱动 165K 顶点网格 + 480Hz 软组织物理）。',
    exampleEn: 'nobody-webgpu (~33% DLR across 84 measured-table lines driving 165K-vertex mesh + 480Hz physics).',
  },
  {
    id: 'factory-offline',
    badgeZh: '离线工厂',
    badgeEn: 'Factory Offline',
    badgeClass: 'sec-badge sec-badge-slate',
    thresholdZh: 'P4 / L2_factory 编译期生成器与技能',
    thresholdEn: 'P4 / L2_factory compile-time generator or skill',
    descZh: '自身不作运行期推理模型；按其导出的 L1 纯代码产物独立核验 DLR 与零权重门禁。',
    descEn: 'Not a runtime inference artifact itself; gated by the DLR and zero-weight purity of the L1 code it emits.',
    exampleZh: '',
    exampleEn: '',
  },
]);

const HEURISTIC_POINTS = Object.freeze([
  {
    num: '01',
    pillars: 'P1 / P2',
    titleZh: '代码即压缩模型',
    titleEn: 'Code as compressed model',
    bodyZh: '用紧凑的物理规律、几何拓扑与显式控制流，替代冗余的数十亿黑盒浮点权重。',
    bodyEn: 'Explicit programs replace redundant billions of weights with compact laws, geometry, and control flow.',
  },
  {
    num: '02',
    pillars: 'P3',
    titleZh: '条件反射即缓存智能',
    titleEn: 'Conditioned reflex as cached intelligence',
    bodyZh: '把昂贵的 System-2 慢思考与搜索轨迹，离线编译沉淀为 0 Token 的 System-1 可执行反射。',
    bodyEn: 'Expensive System-2 deliberation and search compile down to 0-token System-1 executable reflexes.',
  },
  {
    num: '03',
    pillars: 'P4 + P1–P3',
    titleZh: '持续学习即重构与回归测试',
    titleEn: 'Continual learning as refactoring + regression tests',
    bodyZh: '新观测通过可审查的 diff 与回归门禁增量更新代码模块，告别灾难性权重覆盖。',
    bodyEn: 'New observations update code modules via verified diffs and regression gates instead of catastrophic weight overwriting.',
  },
]);

const DISTINCTION_ROWS = Object.freeze([
  {
    keyZh: '运行期权重',
    keyEn: 'Runtime Weights',
    pureZh: '0 B — 无 .gguf / .pt / .npz 权重文件',
    pureEn: '0 B — no .gguf / .pt / .npz weight blobs',
    exclZh: '数 GB 量化浮点权重（.gguf / .safetensors / .bin）',
    exclEn: 'GBs of quantized weights (.gguf / .safetensors / .bin)',
  },
  {
    keyZh: '单次计算',
    keyEn: 'Compute / Call',
    pureZh: '显式控制流、闭式公式或浅层可审规则树',
    pureEn: 'Explicit control flow, closed-form math, or shallow rule trees',
    exclZh: '十亿级浮点矩阵乘（Transformer / MLP 前向推理）',
    exclEn: 'Billions of floating-point matmuls (neural forward pass)',
  },
  {
    keyZh: 'Token 与网络',
    keyEn: 'Tokens / Network',
    pureZh: '0 Tokens · 编译后完全断网离线执行',
    pureEn: '0 Tokens · fully air-gapped offline execution',
    exclZh: '$0 云端 API 账单 ≠ 0 神经网络推理算力',
    exclEn: '$0 cloud API bill ≠ 0 neural compute',
  },
  {
    keyZh: '可审计性',
    keyEn: 'Auditability',
    pureZh: '人类逐行可读、AST 断网校验、确定性复现',
    pureEn: 'Human line-by-line review, AST verified, deterministic',
    exclZh: '黑盒参数矩阵，无法逐行解释或静态证明',
    exclEn: 'Opaque parameter matrices; not line-by-line auditable',
  },
  {
    keyZh: '冷启动 / RSS',
    keyEn: 'Cold Start / RSS',
    pureZh: '~41–48 ms · ~9.9–10.0 MB（M1 Max 实测）',
    pureEn: '~41–48 ms · ~9.9–10.0 MB (M1 Max measured)',
    exclZh: '数秒冷启动 · 数百 MB 至数 GB 内存/显存占用',
    exclEn: 'Multi-second startup · hundreds of MBs to GBs of RAM/VRAM',
  },
]);

function tr(key, lang) {
  const safeLang = lang === 'en' ? 'en' : 'zh';
  const resolved = t(key, safeLang);
  if (typeof resolved === 'string' && resolved !== key) {
    return resolved;
  }
  const dict = FALLBACK_I18N[safeLang];
  return Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : (FALLBACK_I18N.zh[key] || key);
}

let refs = null;

function buildSectionHead(titleText, leadText, headingId, countChipText) {
  const titleRow = el('div', { className: 'sec-section-title-row' },
    el('h2', { id: headingId, className: 'sec-section-title', text: titleText }),
    countChipText ? el('span', { className: 'sec-badge sec-badge-slate tabular-nums', text: countChipText }) : null
  );
  return el('div', { className: 'sec-section-head' },
    titleRow,
    leadText ? el('p', { className: 'sec-section-lead', text: leadText }) : null
  );
}

function buildNarrativeBlock(lang) {
  const track = el('ol', { className: 'sec-narrative-track' });

  NARRATIVE_STEPS.forEach((step, idx) => {
    const item = el('li', { className: `sec-narrative-step${step.isFinal ? ' is-final' : ''}` },
      el('span', { className: 'sec-narrative-role tabular-nums', text: tr(step.roleKey, lang) }),
      el('strong', { className: 'sec-narrative-title', text: tr(step.titleKey, lang) }),
      el('span', { className: 'sec-narrative-desc', text: tr(step.descKey, lang) })
    );
    track.appendChild(item);

    if (idx < NARRATIVE_STEPS.length - 1) {
      track.appendChild(el('li', {
        className: 'sec-narrative-arrow',
        'aria-hidden': 'true',
        text: '→',
      }));
    }
  });

  return el('div', { className: 'sec-narrative-inner' },
    el('span', { className: 'sec-narrative-kicker', text: tr('firewall_narrative_kicker', lang) }),
    track
  );
}

function buildPillarCard(pillar, lang) {
  return el('article', { className: `sec-pillar-card${pillar.isFactory ? ' is-factory' : ''}` },
    el('div', { className: 'sec-pillar-top' },
      el('span', { className: pillar.badgeClass, text: pillar.code }),
      el('code', { className: 'sec-pillar-slug', text: pillar.slug })
    ),
    el('h3', { className: 'sec-pillar-title', text: lang === 'en' ? pillar.titleEn : pillar.titleZh }),
    el('div', { className: 'sec-pillar-sig', text: pillar.sig }),
    el('p', { className: 'sec-pillar-role', text: lang === 'en' ? pillar.roleEn : pillar.roleZh }),
    el('div', { className: 'sec-pillar-examples' },
      el('span', { className: 'sec-pillar-label', text: tr('firewall_pillar_examples_label', lang) }),
      el('code', { className: 'sec-pillar-example-list', text: pillar.examples })
    ),
    el('p', { className: 'sec-pillar-boundary' },
      el('span', { className: 'sec-pillar-boundary-label', text: tr('firewall_pillar_boundary_label', lang) }),
      lang === 'en' ? pillar.boundaryEn : pillar.boundaryZh
    )
  );
}

function buildPurityStrip(lang) {
  const rejectList = el('ol', { className: 'sec-reject-list' });
  for (const item of HARD_REJECTS) {
    rejectList.appendChild(el('li', { className: 'sec-reject-item' },
      el('span', { className: 'sec-reject-num tabular-nums', text: item.num }),
      el('div', { className: 'sec-reject-body' },
        el('strong', { className: 'sec-reject-title', text: lang === 'en' ? item.titleEn : item.titleZh }),
        el('p', { className: 'sec-reject-detail', text: lang === 'en' ? item.detailEn : item.detailZh })
      )
    ));
  }

  const rejectsCol = el('div', { className: 'sec-purity-col is-rejects' },
    el('h3', { className: 'sec-purity-subhead', text: tr('firewall_rejects_title', lang) }),
    rejectList
  );

  const scaleBar = el('div', { className: 'sec-dlr-scale', 'aria-label': tr('firewall_dlr_scale_label', lang) },
    el('div', { className: 'sec-dlr-bar', role: 'img', 'aria-label': 'DLR 0–15% Tier-A, 15–50% Tier-B, >50% Hard Reject' },
      el('span', { className: 'sec-dlr-seg is-tier-a' }),
      el('span', { className: 'sec-dlr-seg is-tier-b' }),
      el('span', { className: 'sec-dlr-seg is-reject' })
    ),
    el('div', { className: 'sec-dlr-legend tabular-nums' },
      el('span', { text: tr('firewall_dlr_zone_a', lang) }),
      el('span', { text: tr('firewall_dlr_zone_b', lang) }),
      el('span', { className: 'is-reject', text: tr('firewall_dlr_zone_r', lang) })
    )
  );

  const tierList = el('ul', { className: 'sec-dlr-list' });
  for (const tier of DLR_TIERS) {
    const exampleText = lang === 'en' ? tier.exampleEn : tier.exampleZh;
    tierList.appendChild(el('li', { className: 'sec-dlr-item' },
      el('div', { className: 'sec-dlr-item-head' },
        el('span', { className: tier.badgeClass, text: lang === 'en' ? tier.badgeEn : tier.badgeZh }),
        el('code', { className: 'sec-dlr-id', text: tier.id })
      ),
      el('p', { className: 'sec-dlr-threshold tabular-nums', text: lang === 'en' ? tier.thresholdEn : tier.thresholdZh }),
      el('p', { className: 'sec-dlr-desc', text: lang === 'en' ? tier.descEn : tier.descZh }),
      exampleText ? el('p', { className: 'sec-dlr-example' },
        el('strong', { text: `${tr('firewall_dlr_example_label', lang)}: ` }),
        exampleText
      ) : null
    ));
  }

  const dlrCol = el('div', { className: 'sec-purity-col is-dlr' },
    el('h3', { className: 'sec-purity-subhead', text: tr('firewall_dlr_title', lang) }),
    scaleBar,
    tierList
  );

  return [
    buildSectionHead(
      tr('firewall_purity_heading', lang),
      tr('firewall_purity_lead', lang),
      'firewall-purity-heading'
    ),
    el('div', { className: 'sec-purity-grid' }, rejectsCol, dlrCol),
  ];
}

function buildHeuristicCallout(lang) {
  const grid = el('ol', { className: 'sec-heuristic-grid' });
  for (const pt of HEURISTIC_POINTS) {
    grid.appendChild(el('li', { className: 'sec-heuristic-item' },
      el('div', { className: 'sec-heuristic-meta' },
        el('span', { className: 'sec-heuristic-num tabular-nums', text: pt.num }),
        el('code', { className: 'sec-heuristic-pillars', text: pt.pillars })
      ),
      el('h3', { className: 'sec-heuristic-title', text: lang === 'en' ? pt.titleEn : pt.titleZh }),
      el('p', { className: 'sec-heuristic-body', text: lang === 'en' ? pt.bodyEn : pt.bodyZh })
    ));
  }

  return [
    buildSectionHead(
      tr('firewall_heuristic_heading', lang),
      tr('firewall_heuristic_lead', lang),
      'firewall-heuristic-heading'
    ),
    grid,
  ];
}

function buildDistinctionCard(isPure, lang) {
  const badgeClass = isPure ? 'sec-badge sec-badge-ink' : 'sec-badge sec-badge-amber';
  const badgeText = tr(isPure ? 'firewall_included_badge' : 'firewall_excluded_badge', lang);
  const titleText = tr(isPure ? 'firewall_pure_title' : 'firewall_excl_title', lang);

  const listEl = el('dl', { className: 'sec-dist-list' });
  for (const row of DISTINCTION_ROWS) {
    listEl.appendChild(el('div', { className: 'sec-dist-row' },
      el('dt', { text: lang === 'en' ? row.keyEn : row.keyZh }),
      el('dd', { className: 'tabular-nums', text: lang === 'en' ? (isPure ? row.pureEn : row.exclEn) : (isPure ? row.pureZh : row.exclZh) })
    ));
  }

  return el('article', { className: `sec-dist-card ${isPure ? 'is-pure' : 'is-excluded'}` },
    el('div', { className: 'sec-firewall-meta' },
      el('span', { className: badgeClass, text: badgeText })
    ),
    el('h3', { className: 'sec-dist-title', text: titleText }),
    listEl
  );
}

function buildFirewallItem(item, isFeatured, lang) {
  const reason = lang === 'en'
    ? (item.reason_en || item.reason_zh || tr('firewall_fallback_reason', lang))
    : (item.reason_zh || item.reason_en || tr('firewall_fallback_reason', lang));

  return el('article', { className: `sec-firewall-item${isFeatured ? ' is-featured' : ''}` },
    el('div', { className: 'sec-firewall-meta' },
      el('span', { className: 'sec-badge sec-badge-amber', text: tr('firewall_excluded_badge', lang) }),
      item.category ? el('span', { className: 'sec-firewall-category', text: item.category }) : null
    ),
    el('h3', { className: 'sec-firewall-examples', text: item.examples || item.id || '' }),
    el('p', { className: 'sec-firewall-reason', text: reason })
  );
}

export function mountFirewall(containerEl) {
  if (!containerEl) return;
  clearNode(containerEl);

  refs = {
    container: containerEl,
    heading: el('h1', { id: 'firewall-heading', className: 'sec-title' }),
    subtitle: el('p', { className: 'sec-subtitle' }),
    metaRow: el('div', { className: 'sec-meta-row' }),
    narrative: el('section', { className: 'sec-narrative' }),
    pillarsSection: el('section', { className: 'sec-pillar-section', 'aria-labelledby': 'firewall-pillars-heading' }),
    purityStrip: el('section', { className: 'sec-purity-strip', 'aria-labelledby': 'firewall-purity-heading' }),
    heuristicCallout: el('section', { className: 'sec-heuristic-callout', 'aria-labelledby': 'firewall-heuristic-heading' }),
    distHead: el('div', { className: 'sec-section-head sec-divider-top' }),
    distinction: el('section', { className: 'sec-distinction' }),
    matrixHead: el('div', { className: 'sec-section-head sec-divider-top' }),
    grid: el('div', { id: 'firewall-list', className: 'sec-firewall-grid' }),
    submitBtn: null,
    plazaBtn: null,
  };

  refs.submitBtn = el('button', {
    className: 'sec-btn-primary',
    type: 'button',
    onClick: () => openOverlay('submit-drawer', refs.submitBtn),
  });
  refs.plazaBtn = el('button', {
    className: 'sec-btn-ghost',
    type: 'button',
    onClick: () => navigateView('plaza'),
  });

  const head = el('header', { className: 'sec-head' }, refs.heading, refs.subtitle, refs.metaRow);

  const ctaBar = el('div', { className: 'sec-cta-bar' }, refs.submitBtn, refs.plazaBtn);

  const section = el('section', { className: 'sec-view sec-firewall', 'aria-labelledby': 'firewall-heading' },
    head,
    refs.narrative,
    refs.pillarsSection,
    refs.purityStrip,
    refs.heuristicCallout,
    refs.distHead,
    refs.distinction,
    refs.matrixHead,
    refs.grid,
    ctaBar
  );

  containerEl.appendChild(section);
  updateFirewall(getState());
}

export function updateFirewall(state) {
  if (!refs || !refs.container) return;
  const st = state || getState();
  const lang = st.lang === 'en' ? 'en' : 'zh';

  refs.heading.textContent = tr('firewall_title', lang);
  refs.subtitle.textContent = tr('firewall_lead', lang);
  refs.narrative.setAttribute('aria-label', tr('firewall_narrative_aria', lang));
  refs.pillarsSection.setAttribute('aria-label', tr('firewall_pillar_aria', lang));
  refs.purityStrip.setAttribute('aria-label', tr('firewall_purity_aria', lang));
  refs.heuristicCallout.setAttribute('aria-label', tr('firewall_heuristic_aria', lang));
  refs.distinction.setAttribute('aria-label', tr('firewall_dist_aria', lang));
  refs.grid.setAttribute('aria-label', tr('firewall_matrix_aria', lang));
  refs.submitBtn.textContent = tr('firewall_cta_submit', lang);
  refs.plazaBtn.textContent = tr('firewall_cta_plaza', lang);

  // 1. 3-Layer Official Narrative Header
  clearNode(refs.narrative);
  refs.narrative.appendChild(buildNarrativeBlock(lang));

  // 2. 4-Pillar Taxonomy Matrix
  clearNode(refs.pillarsSection);
  refs.pillarsSection.appendChild(buildSectionHead(
    tr('firewall_pillar_heading', lang),
    tr('firewall_pillar_lead', lang),
    'firewall-pillars-heading'
  ));
  const pillarGrid = el('div', { className: 'sec-pillar-grid' });
  for (const pillar of PILLAR_ITEMS) {
    pillarGrid.appendChild(buildPillarCard(pillar, lang));
  }
  refs.pillarsSection.appendChild(pillarGrid);

  // 3. Anti-Smuggling Purity Redlines & DLR Tier Strip
  clearNode(refs.purityStrip);
  for (const node of buildPurityStrip(lang)) {
    refs.purityStrip.appendChild(node);
  }

  // 4. Heuristic Learning Paradigm Callout
  clearNode(refs.heuristicCallout);
  for (const node of buildHeuristicCallout(lang)) {
    refs.heuristicCallout.appendChild(node);
  }

  // 5. Anti-confusion panel: CodeModels vs Ollama / GGUF
  clearNode(refs.distHead);
  refs.distHead.appendChild(buildSectionHead(
    tr('firewall_dist_heading', lang),
    tr('firewall_dist_lead', lang),
    'firewall-dist-heading'
  ));
  clearNode(refs.distinction);
  refs.distinction.appendChild(buildDistinctionCard(true, lang));
  refs.distinction.appendChild(buildDistinctionCard(false, lang));

  // 6. Disqualified category matrix (#firewall-list)
  clearNode(refs.metaRow);
  clearNode(refs.matrixHead);
  clearNode(refs.grid);

  const data = getDisqualified();
  const items = data && Array.isArray(data.items) ? data.items : null;

  refs.matrixHead.appendChild(buildSectionHead(
    tr('firewall_excluded_heading', lang),
    tr('firewall_excluded_lead', lang),
    'firewall-excluded-heading',
    items && items.length > 0 ? `${items.length} ${tr('firewall_matrix_count', lang)}` : null
  ));

  if (!items || items.length === 0) {
    refs.grid.appendChild(el('p', { className: 'sec-fallback', text: tr('firewall_unavailable', lang) }));
    return;
  }

  refs.metaRow.appendChild(el('span', {
    className: 'sec-meta-chip tabular-nums',
    text: `${items.length} ${tr('firewall_matrix_count', lang)}`,
  }));
  if (data.schema) {
    refs.metaRow.appendChild(el('span', {
      className: 'sec-meta-chip',
      text: data.schema,
    }));
  }

  const isOdd = items.length % 2 === 1;
  items.forEach((item, idx) => {
    refs.grid.appendChild(buildFirewallItem(item, isOdd && idx === 0, lang));
  });
}
