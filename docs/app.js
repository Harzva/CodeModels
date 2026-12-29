/* CodeModels — Vanilla Zero-Build Portal Controller
 * Zero external CDNs · Pure DOM creation (zero raw HTML injection) · Strictly relative data loading
 */
(function () {
  'use strict';

  var LOCKED_COPY = {
    zh: {
      subtitle: '离线借 AI 炼出纯代码模型，上线 0 权重 · 0 Token 推理',
      tagline: '去 Hugging Face 下的是黑盒权重模型；来 CodeModels 下的是纯代码模型——离线借 AI 搜索或蒸馏，部署期 0 权重、0 Token、人类可逐行审计。'
    },
    en: {
      subtitle: 'Compile-Time AI, Runtime Pure Code — 0 Weights · 0 API Tokens',
      tagline: 'Hugging Face hosts weight models; CodeModels indexes, verifies, and benchmarks pure-code models running with 0 neural weights and 0 API tokens.'
    }
  };

  var I18N = {
    zh: {
      skip_to_content: '跳至主内容',
      theme_dark: '深色',
      theme_light: '浅色',
      theme_to_dark_aria: '切换深色模式',
      theme_to_light_aria: '切换浅色模式',
      search_label: '检索收录仓库',
      search_placeholder: '名称、格式、标签…',
      search_clear_aria: '清除搜索',
      nav_overview: '总览',
      nav_arena: 'M1 Max 实测',
      nav_roi: '回本测算',
      nav_catalog: '已核验目录',
      nav_firewall: '排除边界',
      sidebar_aria: '主导航',
      sidebar_nav_aria: '页面分区',
      controls_aria: '显示设置',
      lang_group_aria: '语言切换',
      sidebar_note: '断网 AST 校验 · 零运行时权重',
      mock_badge: '预览数据',
      mock_banner_text: '预览模拟数据 · Wave-1 Mock Fallback — 等待同步真实导出数据（./data/*.json）。',
      mock_banner_flag: '预览模拟数据（is_mock: true）— 等待同步真实导出数据（./data/*.json）。',
      hero_eyebrow: 'Harzva / CodeModels',
      cta_github: '查看 GitHub 仓库',
      cta_firewall: '为什么 ≠ Ollama / GGUF',
      kpi_repos_label: '已核验仓库',
      kpi_tokens_label: '运行期 Token',
      kpi_speedup_label: '最高加速（vs NN）',
      kpi_rss_label: '最低纯代码 RSS',
      quickstart_label: '快速校验',
      copy_cmd: '复制命令',
      copied_short: '✓ 已复制',
      copy_failed: '复制失败',
      copied_toast: '已复制命令',
      copied_deploy_toast: '已复制部署命令',
      arch_1_title: '编译期 AI',
      arch_1_desc: 'LLM 搜索 / 进化 / 符号蒸馏',
      arch_2_title: '纯代码导出',
      arch_2_desc: '断网 AST 与沙箱复核',
      arch_3_title: '0-Token 运行期',
      arch_3_desc: '无权重 · 无外网 · 确定性执行',
      anti_confusion_title: 'CodeModels ≠ Ollama / GGUF',
      anti_confusion_body: '本地量化模型只是省去云端 API 账单，运行期仍需加载数 GB 黑盒权重并执行十亿级矩阵乘。',
      open_firewall_drawer: '展开边界清单',
      arena_title: 'Apple M1 Max 三方实测擂台',
      arena_lead: '对比纯代码产物、PyTorch CPU、PyTorch MPS 与云端 LLM API 的冷启动、单次延迟、隔离峰值 RSS 与质量指标。',
      arena_meta_loading: '正在读取硬件与 64MB RSS 校准记录…',
      arena_loading_tab: '实测数据加载中',
      arena_fallback: '正在加载三方实测对比数据（Pure Code · PyTorch CPU · PyTorch MPS · Cloud LLM API）。如脚本未启用，请直接查看仓库中的 m1max_receipt.json。',
      arena_unavailable: '未能加载实测回执数据，请检查 ./data/m1max_receipt.json 或本地契约文件。',
      arena_tabs_aria: '实测项目切换',
      arena_pybot_tab: 'PyBot 实测探针',
      arena_load_roi: '导入回本测算器',
      arena_roi_loaded: '已导入当前擂台参数至回本测算器',
      arena_fastest_nn: '最快 NN',
      arena_scale_log: '对数刻度',
      arena_scale_linear: '线性刻度',
      arena_latency_title: '单次延迟 P50',
      arena_cold_title: '冷启动 P50（ms）',
      arena_rss_title: '隔离峰值 RSS（MB）',
      arena_cost_title: '每 10,000 次调用成本',
      arena_pure_label: 'Pure Code（L1 纯代码）',
      arena_cpu_label: 'PyTorch CPU',
      arena_mps_label: 'PyTorch MPS',
      arena_cloud_label: 'Cloud LLM API',
      arena_col_variant: '方案',
      arena_col_cold: '冷启动 P50',
      arena_col_lat: '延迟 P50 / P95 / P99',
      arena_col_rss: '峰值 RSS',
      arena_col_quality: '任务质量',
      arena_col_cost10k: '10k 次成本 / Token',
      arena_offline_proven: '离线校验通过 ✓',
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
      arena_probe_det_ok: '3 种子确定性 ✓',
      arena_probe_det_warn: '确定性未确认',
      meta_hardware: '硬件',
      meta_stdlib: 'Stdlib',
      meta_torch: 'Torch',
      meta_mps: 'MPS',
      meta_mps_on: '可用 ✓',
      meta_mps_off: '不可用',
      meta_rss_cal: '64MB RSS 校准',
      meta_err: '误差',
      meta_passed: '通过 ✓',
      meta_failed: '未通过',
      roi_title: '离线编译回本测算器',
      roi_lead: '输入业务调用量与一次性离线编译成本，实时估算回本调用次数、回本周期及首年净节省。',
      preset_side: '个人工具 · 1k/日',
      preset_startup: '成长产品 · 50k/日',
      preset_prod: '高并发生产 · 2M/日',
      preset_arena: '同步当前擂台数据',
      roi_daily_calls_label: '日均调用次数',
      roi_daily_calls_range_aria: '日均调用次数滑块',
      roi_tokens_label: '单次平均 Token 数',
      roi_tokens_range_aria: '单次平均 Token 数滑块',
      roi_price_label: '云端 API 单价（$/1M Tokens）',
      roi_price_range_aria: '云端 API 单价滑块',
      roi_compile_label: '一次性离线编译成本（$）',
      roi_compile_range_aria: '一次性离线编译成本滑块',
      roi_breakeven_calls_label: '回本调用次数',
      roi_breakeven_time_label: '预计回本周期',
      roi_annual_savings_label: '首年净节省',
      roi_annual_tokens_label: '年节省 Token',
      roi_bars_fallback: '正在计算首年离线编译成本与云端 API 成本对比…',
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
      catalog_title: '代码模型与技能矩阵库',
      catalog_lead: '对标 Hugging Face / ModelScope 的纯代码模型卡片矩阵：按任务技能浏览、一键星标收藏并导出批量部署脚本，点击任一模型卡可审阅入口源码与边界说明。',
      catalog_view_toolbar_aria: '目录视图切换',
      view_toggle_aria: '矩阵与列表视图',
      view_matrix: '矩阵卡片',
      view_list: '紧凑列表',
      collection_shelf_aria: '模型收藏夹',
      collection_packs_aria: '快捷收藏包',
      saved_shelf_label: '我的收藏夹',
      collection_pack_hint: '一键收藏技能包：',
      pack_m1max: '+ M1 Max 实测包',
      pack_face: '+ 人脸与视觉代码包',
      pack_l1: '+ L1 直装零依赖包',
      copy_collection_script: '复制批量部署脚本',
      export_collection_json: '导出 JSON 清单',
      clear_collection: '清空',
      domain_matrix_aria: '模型技能与任务领域矩阵',
      domain_all: '全部模型',
      domain_face_visual: '人脸与视觉图像',
      domain_chat_rules: '对话与显式规则',
      domain_control_games: '游戏与机器人控制',
      domain_math_algo: '数学与系统算法',
      domain_evo_factory: '离线代码进化',
      domain_symbolic_eq: '符号方程与树蒸馏',
      domain_world_trace: '世界与轨迹编译',
      benchmark_matrix_aria: '横跨公开榜单筛选',
      bench_strip_label: '横跨榜单：',
      bench_all: '全部榜单',
      bench_imagenet_cifar: 'ImageNet / CIFAR-100',
      bench_face_svg: '300-W 人脸 / 矢量图形',
      bench_smoltalk: 'SmolTalkBench 对话',
      bench_atari_go: 'Atari-104 / 19路围棋',
      bench_mujoco_gym: 'MuJoCo / Gym / 人形控制',
      bench_binpack_or: 'OR-Lib 装箱 / TSP 组合优化',
      bench_srbench_feynman: 'SRBench / 费曼物理方程',
      bench_math_bounds: 'Cap-Set / 开放数学极值界',
      bench_llvm_bbob: 'LLVM Sort / BBOB 算法',
      bench_tabular_uci: 'UCI / OpenML 表格与量化',
      bench_world_minigrid: 'MiniGrid / Sokoban 世界规划',
      drawer_kv_benchmarks: '覆盖公开榜单',
      drawer_kv_release: '首发时间 / 代际',
      filter_era_label: '代际',
      filter_era_aria: '代际演进筛选',
      era_gen3_short: '2026 Agent 无限拟合 (9)',
      era_gen2_short: '2023–25 LLM 函数进化 (17)',
      era_gen1_short: '2014–22 经典白盒基石 (12)',
      era_gen3_badge: 'Agent 无限拟合',
      era_gen2_badge: 'LLM 代码进化',
      era_gen1_badge: '经典白盒基石',
      sort_era_hot: '2026 Agent 新范式优先',
      sort_release: '按首发时间（新→旧）',
      bookmark_add: '收藏',
      bookmark_saved: '已收藏',
      bookmark_add_aria: '收藏模型 ',
      bookmark_remove_aria: '取消收藏 ',
      bookmark_added_toast: '已加入收藏夹：',
      bookmark_removed_toast: '已移出收藏夹：',
      pack_added_toast: '已收藏技能包（共 {count} 项）',
      collection_copied_toast: '已复制 {count} 个代码模型的批量部署脚本',
      collection_exported_toast: '已导出 codemodels-collection.json（{count} 项）',
      collection_cleared_toast: '已清空模型收藏夹',
      saved_empty_title: '收藏夹暂为空',
      saved_empty_body: '点击任意模型卡片右上角的「☆ 收藏」，或使用上方「一键收藏技能包」组建你的零 Token 代码模型库。',
      card_copy_short: '复制',
      card_detail_btn: '模型卡 →',
      card_has_caveat: '含边界说明',
      model_drawer_close_aria: '关闭模型卡片',
      drawer_kv_domain: '能力领域',
      drawer_kv_tier: '收录层级',
      drawer_kv_verify: '核验状态',
      drawer_kv_format: '产物格式 / 语言',
      drawer_kv_license: '许可证 / Star',
      drawer_kv_commit: '锁定 Commit',
      drawer_sec_summary: '模型能力与技能说明',
      drawer_sec_tags: '能力标签（Skill Tags）',
      drawer_sec_deploy: '一键部署 / 试用命令',
      drawer_sec_verify: '断网 AST 与零权重门禁校验',
      drawer_sec_notes: '运行边界与静态查表透明披露',
      filter_tier_label: '层级',
      filter_all: '全部',
      tier_l1_short: 'L1 纯代码成品',
      tier_l2_short: 'L2 离线工厂',
      tier_l1_badge: 'L1 · 纯代码',
      tier_l2_badge: 'L2 · 离线工厂',
      filter_verify_label: '核验',
      verify_m1max_short: 'M1 Max 实测',
      verify_smoke_short: '冒烟复现',
      verify_audit_short: '代码审计',
      verify_m1max_badge: '✓ M1 Max 实测',
      verify_smoke_badge: '冒烟复现',
      verify_audit_badge: '代码审计',
      filter_format_label: '格式',
      filter_sort_label: '排序',
      sort_stars: '按 Star 降序',
      sort_pushed: '按最近更新',
      sort_verify: '按核验等级',
      sort_name: '按名称 A–Z',
      catalog_loading: '正在加载目录…',
      catalog_status_fmt: '显示 {shown} / {total} 项',
      catalog_status_active: ' · 已筛选 {count} 项',
      filters_reset: '清除筛选',
      catalog_error_title: '目录数据加载失败',
      catalog_error_body: '无法读取 ./data/*.json 与本地 Mock 契约数据，请检查静态服务挂载路径。',
      catalog_empty_title: '未找到匹配仓库',
      catalog_empty_body: '尝试放宽领域、层级、核验等级筛选，或清空左侧检索关键词。',
      catalog_fallback: '正在加载已核验 CodeModels 代码模型条目…',
      catalog_zero_inv: '0 Token · 0 Weights',
      catalog_artifact_link: '产物源码',
      catalog_repo_link: 'GitHub 仓库',
      catalog_copy_deploy: '复制部署命令',
      catalog_caveat_prefix: '运行说明：',
      catalog_lookup_prefix: '静态查表说明：',
      firewall_title: '为什么这些项目被排除？边界防火墙',
      firewall_lead: 'CodeModels 严格区分「运行期零权重纯代码模型」与「本地量化推理 / 神经网络策略」。以下类别不予收录。',
      firewall_excluded_badge: '不予收录',
      firewall_fallback_reason: '0 云端 API 账单不等于 0 神经网络推理：运行期仍需加载数 GB 黑盒权重并执行十亿级浮点矩阵乘。',
      firewall_unavailable: '未能加载排除边界数据。',
      footer_repo: 'GitHub 仓库',
      footer_pages: 'GitHub Pages',
      footer_boundary: '收录边界',
      footer_meta_default: 'CodeModels · 离线编译、纯代码部署、0 权重 · 0 Token',
      footer_meta_live: '数据源：实时导出（./data/）',
      footer_meta_mock: '数据源：本地 Mock 预览',
      drawer_eyebrow: '收录边界说明',
      drawer_title: '为什么 CodeModels ≠ 本地大模型',
      drawer_close_aria: '关闭边界说明',
      drawer_intro: '本地量化模型（Ollama / llama.cpp / GGUF / MLX）确实把云端 API 费用降到了 $0，但部署期依然要搬运数 GB 黑盒浮点权重并执行神经前向计算。CodeModels 只收录能在编译期结束后导出独立纯代码、解析公式或浅层显式规则树的系统。',
      format_python: 'Python',
      format_c_cpp: 'C / C++',
      format_assembly: '汇编 (Assembly)',
      format_symbolic_formula: '符号公式',
      format_rule_tree: '显式规则树',
      format_asp_logic: 'ASP 逻辑程序',
      format_multi_lang: '多语言'
    },
    en: {
      skip_to_content: 'Skip to main content',
      theme_dark: 'Dark',
      theme_light: 'Light',
      theme_to_dark_aria: 'Switch to dark mode',
      theme_to_light_aria: 'Switch to light mode',
      search_label: 'Search verified repos',
      search_placeholder: 'Name, format, tag…',
      search_clear_aria: 'Clear search',
      nav_overview: 'Overview',
      nav_arena: 'M1 Max Arena',
      nav_roi: 'ROI Calculator',
      nav_catalog: 'Catalog',
      nav_firewall: 'Boundaries',
      sidebar_aria: 'Primary navigation',
      sidebar_nav_aria: 'Page sections',
      controls_aria: 'Display settings',
      lang_group_aria: 'Language switcher',
      sidebar_note: 'Air-gapped AST check · 0 runtime weights',
      mock_badge: 'Mock Preview',
      mock_banner_text: 'Preview Mock Data — awaiting live export (./data/*.json).',
      mock_banner_flag: 'Preview Mock Data (is_mock: true) — awaiting live export (./data/*.json).',
      hero_eyebrow: 'Harzva / CodeModels',
      cta_github: 'View on GitHub',
      cta_firewall: 'Why ≠ Ollama / GGUF',
      kpi_repos_label: 'Verified Repos',
      kpi_tokens_label: 'Runtime Tokens',
      kpi_speedup_label: 'Peak Speedup (vs NN)',
      kpi_rss_label: 'Lowest Pure RSS',
      quickstart_label: 'Quick Verify',
      copy_cmd: 'Copy command',
      copied_short: '✓ Copied',
      copy_failed: 'Copy failed',
      copied_toast: 'Command copied',
      copied_deploy_toast: 'Deploy command copied',
      arch_1_title: 'Compile-Time AI',
      arch_1_desc: 'LLM search / evolution / distillation',
      arch_2_title: 'Pure Code Export',
      arch_2_desc: 'Air-gapped AST & sandbox audit',
      arch_3_title: '0-Token Runtime',
      arch_3_desc: 'No weights · No net · Deterministic',
      anti_confusion_title: 'CodeModels ≠ Ollama / GGUF',
      anti_confusion_body: 'Local quantized models only remove the cloud API bill; at runtime they still load GBs of black-box weights and run billions of matrix ops.',
      open_firewall_drawer: 'Open boundary list',
      arena_title: 'Apple M1 Max 3-Way Benchmark Arena',
      arena_lead: 'Comparing pure-code artifacts, PyTorch CPU, PyTorch MPS, and Cloud LLM APIs on cold start, latency, isolated peak RSS, and task quality.',
      arena_meta_loading: 'Loading hardware specs and 64MB RSS calibration…',
      arena_loading_tab: 'Loading benchmarks',
      arena_fallback: 'Loading 3-way benchmark comparisons (Pure Code · PyTorch CPU · PyTorch MPS · Cloud LLM API). If scripts are disabled, inspect m1max_receipt.json in the repository.',
      arena_unavailable: 'Could not load benchmark receipt. Check ./data/m1max_receipt.json or local contracts.',
      arena_tabs_aria: 'Benchmark arenas',
      arena_pybot_tab: 'PyBot Probe',
      arena_load_roi: 'Load into ROI Calculator',
      arena_roi_loaded: 'Loaded active arena parameters into ROI calculator',
      arena_fastest_nn: 'fastest NN',
      arena_scale_log: 'Log scale',
      arena_scale_linear: 'Linear scale',
      arena_latency_title: 'Single-Call Latency P50',
      arena_cold_title: 'Cold Start P50 (ms)',
      arena_rss_title: 'Isolated Peak RSS (MB)',
      arena_cost_title: 'Cost per 10,000 Calls',
      arena_pure_label: 'Pure Code (L1)',
      arena_cpu_label: 'PyTorch CPU',
      arena_mps_label: 'PyTorch MPS',
      arena_cloud_label: 'Cloud LLM API',
      arena_col_variant: 'Variant',
      arena_col_cold: 'Cold Start P50',
      arena_col_lat: 'Latency P50 / P95 / P99',
      arena_col_rss: 'Peak RSS',
      arena_col_quality: 'Task Quality',
      arena_col_cost10k: '10k Calls Cost / Tokens',
      arena_offline_proven: 'Offline proven ✓',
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
      arena_probe_det_ok: '3-seed deterministic ✓',
      arena_probe_det_warn: 'Determinism unverified',
      meta_hardware: 'Hardware',
      meta_stdlib: 'Stdlib',
      meta_torch: 'Torch',
      meta_mps: 'MPS',
      meta_mps_on: 'available ✓',
      meta_mps_off: 'unavailable',
      meta_rss_cal: '64MB RSS probe',
      meta_err: 'err',
      meta_passed: 'passed ✓',
      meta_failed: 'failed',
      roi_title: 'Offline Compile Break-Even Calculator',
      roi_lead: 'Adjust call volume and one-time offline compile cost to estimate break-even calls, payback time, and Year-1 net savings.',
      preset_side: 'Side tool · 1k/day',
      preset_startup: 'Growth app · 50k/day',
      preset_prod: 'Production · 2M/day',
      preset_arena: 'Sync active arena',
      roi_daily_calls_label: 'Daily Calls',
      roi_daily_calls_range_aria: 'Daily calls slider',
      roi_tokens_label: 'Avg Tokens / Call',
      roi_tokens_range_aria: 'Average tokens per call slider',
      roi_price_label: 'Cloud API Price ($/1M Tokens)',
      roi_price_range_aria: 'Cloud API price slider',
      roi_compile_label: 'One-Time Compile Cost ($)',
      roi_compile_range_aria: 'One-time compile cost slider',
      roi_breakeven_calls_label: 'Break-Even Calls',
      roi_breakeven_time_label: 'Payback Time',
      roi_annual_savings_label: 'Year-1 Net Savings',
      roi_annual_tokens_label: 'Annual Tokens Saved',
      roi_bars_fallback: 'Computing Year-1 compile cost vs Cloud API cost…',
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
      catalog_title: 'Code Model & Skill Matrix Hub',
      catalog_lead: 'Hugging Face / ModelScope-style matrix cards for zero-weight pure-code models: browse by skill domain, bookmark into your collection, export batch install scripts, and inspect full Model Cards.',
      catalog_view_toolbar_aria: 'Catalog view controls',
      view_toggle_aria: 'Matrix or list view',
      view_matrix: 'Matrix',
      view_list: 'List',
      collection_shelf_aria: 'Saved model collection',
      collection_packs_aria: 'Quick starter packs',
      saved_shelf_label: 'My Collection',
      collection_pack_hint: 'Starter Packs:',
      pack_m1max: '+ M1 Max Benchmarked',
      pack_face: '+ Face & Vision Code',
      pack_l1: '+ L1 Ready-to-Run',
      copy_collection_script: 'Copy Batch Script',
      export_collection_json: 'Export JSON',
      clear_collection: 'Clear',
      domain_matrix_aria: 'Model skill & capability domains',
      domain_all: 'All Models',
      domain_face_visual: 'Face & Vision Code',
      domain_chat_rules: 'Chat & Explicit Rules',
      domain_control_games: 'Games & Robotics Control',
      domain_math_algo: 'Math & Systems Algos',
      domain_evo_factory: 'Evolutionary Codegen',
      domain_symbolic_eq: 'Symbolic & Tree Distill',
      domain_world_trace: 'World & Trace Compilers',
      benchmark_matrix_aria: 'Filter by public benchmark leaderboard',
      bench_strip_label: 'Benchmarks:',
      bench_all: 'All Benchmarks',
      bench_imagenet_cifar: 'ImageNet / CIFAR-100',
      bench_face_svg: '300-W Face / Vector SVG',
      bench_smoltalk: 'SmolTalkBench Chat',
      bench_atari_go: 'Atari-104 / 19x19 Go',
      bench_mujoco_gym: 'MuJoCo / Gym / Humanoid',
      bench_binpack_or: 'OR-Lib BinPack / TSP',
      bench_srbench_feynman: 'SRBench / AI Feynman',
      bench_math_bounds: 'Cap-Set / Open Math SOTA',
      bench_llvm_bbob: 'LLVM Sort / BBOB',
      bench_tabular_uci: 'UCI / OpenML Tabular & Quant',
      bench_world_minigrid: 'MiniGrid / Sokoban Planning',
      drawer_kv_benchmarks: 'Public Benchmarks',
      drawer_kv_release: 'Debut / Era',
      filter_era_label: 'Era',
      filter_era_aria: 'Filter by evolution era',
      era_gen3_short: '2026 Agent Infinite-Fit (9)',
      era_gen2_short: '2023–25 LLM Code Evolution (17)',
      era_gen1_short: '2014–22 Classic White-Box (12)',
      era_gen3_badge: 'Agent Infinite-Fit',
      era_gen2_badge: 'LLM Evolution',
      era_gen1_badge: 'Classic White-Box',
      sort_era_hot: '2026 Agent Wave First',
      sort_release: 'Debut Date (Newest)',
      bookmark_add: 'Save',
      bookmark_saved: 'Saved',
      bookmark_add_aria: 'Save model ',
      bookmark_remove_aria: 'Remove saved model ',
      bookmark_added_toast: 'Saved to collection: ',
      bookmark_removed_toast: 'Removed from collection: ',
      pack_added_toast: 'Saved starter pack ({count} models total)',
      collection_copied_toast: 'Copied batch deploy script for {count} models',
      collection_exported_toast: 'Exported codemodels-collection.json ({count} models)',
      collection_cleared_toast: 'Cleared saved collection',
      saved_empty_title: 'Your collection is empty',
      saved_empty_body: 'Click "☆ Save" on any model card or pick a Starter Pack above to build your zero-token code model bundle.',
      card_copy_short: 'Copy',
      card_detail_btn: 'Model Card →',
      card_has_caveat: 'Audit Notes',
      model_drawer_close_aria: 'Close model card',
      drawer_kv_domain: 'Skill Domain',
      drawer_kv_tier: 'Catalog Tier',
      drawer_kv_verify: 'Verification',
      drawer_kv_format: 'Format / Language',
      drawer_kv_license: 'License / Stars',
      drawer_kv_commit: 'Pinned Commit',
      drawer_sec_summary: 'Capabilities & Skill Overview',
      drawer_sec_tags: 'Skill Tags',
      drawer_sec_deploy: 'Quick Deploy / Run Command',
      drawer_sec_verify: 'Air-Gapped AST & Zero-Weight Audit',
      drawer_sec_notes: 'Runtime Caveats & Static Lookup Transparency',
      filter_tier_label: 'Tier',
      filter_all: 'All',
      tier_l1_short: 'L1 Pure Code',
      tier_l2_short: 'L2 Factories',
      tier_l1_badge: 'L1 · Pure Code',
      tier_l2_badge: 'L2 · Factory',
      filter_verify_label: 'Status',
      verify_m1max_short: 'M1 Max Benchmarked',
      verify_smoke_short: 'Smoke Reproduced',
      verify_audit_short: 'Code Audited',
      verify_m1max_badge: '✓ M1 Max Benchmarked',
      verify_smoke_badge: 'Smoke Reproduced',
      verify_audit_badge: 'Code Audited',
      filter_format_label: 'Format',
      filter_sort_label: 'Sort',
      sort_stars: 'Stars (High–Low)',
      sort_pushed: 'Recently Updated',
      sort_verify: 'Verification Tier',
      sort_name: 'Name (A–Z)',
      catalog_loading: 'Loading catalog…',
      catalog_status_fmt: 'Showing {shown} of {total}',
      catalog_status_active: ' · {count} active',
      filters_reset: 'Clear filters',
      catalog_error_title: 'Failed to load catalog data',
      catalog_error_body: 'Could not read ./data/*.json or local mock contract fallbacks. Check static server mounts.',
      catalog_empty_title: 'No matching repositories',
      catalog_empty_body: 'Relax the domain, tier, status, or format filter, or clear your search query.',
      catalog_fallback: 'Loading verified CodeModels entries…',
      catalog_zero_inv: '0 Token · 0 Weights',
      catalog_artifact_link: 'Artifact Source',
      catalog_repo_link: 'GitHub Repo',
      catalog_copy_deploy: 'Copy deploy command',
      catalog_caveat_prefix: 'Runtime caveat: ',
      catalog_lookup_prefix: 'Static lookup note: ',
      firewall_title: 'Why Disqualified? Boundary Firewall',
      firewall_lead: 'CodeModels separates zero-weight pure-code models from local quantized inference and neural policies. These categories are excluded.',
      firewall_excluded_badge: 'Excluded',
      firewall_fallback_reason: '$0 cloud API bill ≠ 0 neural weights. Runtime still loads GBs of black-box weights and executes billions of matrix multiplications.',
      firewall_unavailable: 'Could not load disqualified boundary list.',
      footer_repo: 'GitHub Repo',
      footer_pages: 'GitHub Pages',
      footer_boundary: 'Boundaries',
      footer_meta_default: 'CodeModels · Compile-Time AI, Runtime Pure Code, 0 Weights · 0 Tokens',
      footer_meta_live: 'Source: live export (./data/)',
      footer_meta_mock: 'Source: local mock preview',
      drawer_eyebrow: 'Inclusion Boundary',
      drawer_title: 'Why CodeModels ≠ Local LLMs',
      drawer_close_aria: 'Close boundary drawer',
      drawer_intro: 'Local quantized models (Ollama / llama.cpp / GGUF / MLX) drop cloud API fees to $0, yet still ship GBs of black-box floating-point weights and run neural forward passes at runtime. CodeModels only accepts systems that export standalone pure code, closed-form formulas, or shallow explicit rule trees.',
      format_python: 'Python',
      format_c_cpp: 'C / C++',
      format_assembly: 'Assembly',
      format_symbolic_formula: 'Symbolic Formula',
      format_rule_tree: 'Rule Tree',
      format_asp_logic: 'ASP Logic',
      format_multi_lang: 'Multi-language'
    }
  };

  var VERIFY_RANK = {
    benchmarked_m1max: 3,
    smoke_reproduced: 2,
    code_audited: 1
  };

  var ROI_LIMITS = {
    callsMin: 1000,
    callsMax: 10000000,
    tokensMin: 100,
    tokensMax: 4000,
    priceMin: 0.05,
    priceMax: 30,
    compileMin: 0.05,
    compileMax: 50
  };

  var ROI_PRESETS = {
    side: { dailyCalls: 1000, tokens: 220, price: 0.30, compile: 0.18 },
    startup: { dailyCalls: 50000, tokens: 220, price: 0.30, compile: 0.18 },
    prod: { dailyCalls: 2000000, tokens: 220, price: 0.30, compile: 0.18 }
  };

  var DOMAIN_DEFS = [
    { id: 'all', i18nKey: 'domain_all', icon: 'grid' },
    { id: 'face_visual', i18nKey: 'domain_face_visual', icon: 'face' },
    { id: 'chat_rules', i18nKey: 'domain_chat_rules', icon: 'chat' },
    { id: 'control_games', i18nKey: 'domain_control_games', icon: 'control' },
    { id: 'math_algo', i18nKey: 'domain_math_algo', icon: 'math' },
    { id: 'evo_factory', i18nKey: 'domain_evo_factory', icon: 'evo' },
    { id: 'symbolic_eq', i18nKey: 'domain_symbolic_eq', icon: 'formula' },
    { id: 'world_trace', i18nKey: 'domain_world_trace', icon: 'world' }
  ];

  var ENTRY_HIGHLIGHTS = {
    'pybot': { zh: '624ms 单轮 · 64万行纯规则', en: '624ms reply · 640K LOC rules' },
    'funsearch': { zh: '0.26 µs · 较 NN 快 64.9×', en: '0.26 µs · 64.9× vs PyTorch' },
    'dlib-face-trees': { zh: '~1ms 单核 CPU 68点对齐', en: '~1ms CPU 68-pt landmarks' },
    'makehuman-parametric-face': { zh: '三维参数化人脸与解剖拓扑', en: 'Parametric 3D face & body' },
    'pictor-visual-program': { zh: '编译为原生 JS/Canvas/SVG', en: 'Compiles to JS/Canvas/SVG' },
    'live-svg-vectorization': { zh: 'CVPR 2022 分层矢量 SVG 编译', en: 'CVPR 2022 layerwise SVG' },
    'beating-neural-nets-cifar100': { zh: '72.07% 准确率 · 超 ResNet-20', en: '72.07% acc · beats ResNet-20' },
    'beating-neural-nets-imagenet-go': { zh: '66.0% ImageNet · 超 AlexNet', en: '66.0% ImageNet · > AlexNet' },
    'alphadev': { zh: 'Nature 2023 无分支 x86 汇编', en: 'Nature 2023 branchless x86' },
    'alphaevolve-results': { zh: '2025 数学最优界突破', en: '2025 new math SOTA bounds' },
    'agent-humanoid-retargeter': { zh: '380 FPS 单核 CPU 重定向', en: '380 FPS single-core CPU' },
    'envpool-atari-heuristics': { zh: '104 款 Atari 纯代码控制器', en: '104 Atari pure-code policies' },
    'interpretml-interpret': { zh: 'EBM 分箱查表白盒推理', en: 'EBM additive lookup inference' },
    'openevolve': { zh: 'MAP-Elites 多语言进化引擎', en: 'MAP-Elites multi-lang search' },
    'pysr': { zh: '导出闭式 SymPy / LaTeX 公式', en: 'Exports SymPy / LaTeX formulas' }
  };

  var BENCHMARK_DEFS = [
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
    { id: 'world_minigrid', i18nKey: 'bench_world_minigrid' }
  ];

  var ENTRY_BENCHMARKS = {
    'pybot': ['smoltalk'],
    'beating-neural-nets-cifar100': ['imagenet_cifar'],
    'beating-neural-nets-imagenet-go': ['imagenet_cifar', 'atari_go'],
    'envpool-atari-heuristics': ['atari_go'],
    'funsearch': ['binpack_or', 'math_bounds'],
    'alphadev': ['llvm_bbob'],
    'alphaevolve-results': ['math_bounds', 'binpack_or'],
    'interpreter-py': ['mujoco_gym'],
    'pirl': ['mujoco_gym'],
    'pi-prl': ['mujoco_gym'],
    'imodels': ['tabular_uci'],
    'agent-humanoid-retargeter': ['mujoco_gym'],
    'interpretml-interpret': ['tabular_uci'],
    'openevolve': ['binpack_or', 'math_bounds', 'llvm_bbob'],
    'shinkaevolve': ['binpack_or', 'math_bounds'],
    'openalpha-evolve': ['binpack_or', 'math_bounds'],
    'llm4ad': ['binpack_or', 'llvm_bbob'],
    'llm4ad-next': ['binpack_or', 'llvm_bbob'],
    'eoh': ['binpack_or'],
    'reevo': ['binpack_or'],
    'llamea': ['llvm_bbob'],
    'evolution-kernel': ['llvm_bbob'],
    'thetaevolve': ['math_bounds'],
    'quantevolve': ['tabular_uci'],
    'pysr': ['srbench_feynman'],
    'symtorch': ['srbench_feynman'],
    'llm-sr': ['srbench_feynman'],
    'dso': ['srbench_feynman', 'mujoco_gym'],
    'gplearn': ['srbench_feynman', 'tabular_uci'],
    'pyoperon': ['srbench_feynman'],
    'dreamcoder': ['srbench_feynman', 'world_minigrid'],
    'worldcoder': ['world_minigrid'],
    'poe-world': ['atari_go', 'world_minigrid'],
    'autocompile': ['world_minigrid'],
    'dlib-face-trees': ['face_svg'],
    'makehuman-parametric-face': ['face_svg'],
    'pictor-visual-program': ['face_svg'],
    'live-svg-vectorization': ['face_svg']
  };

  var ENTRY_TIMELINE = {
    'agent-humanoid-retargeter': { debut: '2026-12', era: 'gen3_2026' },
    'beating-neural-nets-imagenet-go': { debut: '2026-12', era: 'gen3_2026' },
    'beating-neural-nets-cifar100': { debut: '2026-12', era: 'gen3_2026' },
    'pictor-visual-program': { debut: '2026-12', era: 'gen3_2026' },
    'pybot': { debut: '2026-11', era: 'gen3_2026' },
    'llm4ad-next': { debut: '2026-06', era: 'gen3_2026' },
    'envpool-atari-heuristics': { debut: '2026-05', era: 'gen3_2026' },
    'evolution-kernel': { debut: '2026-04', era: 'gen3_2026' },
    'autocompile': { debut: '2026-03', era: 'gen3_2026' },
    'thetaevolve': { debut: '2025-11', era: 'gen2_llm' },
    'shinkaevolve': { debut: '2025-09', era: 'gen2_llm' },
    'symtorch': { debut: '2025-07', era: 'gen2_llm' },
    'quantevolve': { debut: '2025-05', era: 'gen2_llm' },
    'openalpha-evolve': { debut: '2025-05', era: 'gen2_llm' },
    'openevolve': { debut: '2025-05', era: 'gen2_llm' },
    'poe-world': { debut: '2025-05', era: 'gen2_llm' },
    'alphaevolve-results': { debut: '2025-05', era: 'gen2_llm' },
    'worldcoder': { debut: '2024-12', era: 'gen2_llm' },
    'llm4ad': { debut: '2024-11', era: 'gen2_llm' },
    'interpreter-py': { debut: '2024-07', era: 'gen2_llm' },
    'llamea': { debut: '2024-06', era: 'gen2_llm' },
    'llm-sr': { debut: '2024-04', era: 'gen2_llm' },
    'eoh': { debut: '2024-03', era: 'gen2_llm' },
    'funsearch': { debut: '2023-11', era: 'gen2_llm' },
    'reevo': { debut: '2023-11', era: 'gen2_llm' },
    'alphadev': { debut: '2023-05', era: 'gen2_llm' },
    'live-svg-vectorization': { debut: '2022-03', era: 'gen1_classic' },
    'pi-prl': { debut: '2022-03', era: 'gen1_classic' },
    'pyoperon': { debut: '2021-12', era: 'gen1_classic' },
    'pirl': { debut: '2021-05', era: 'gen1_classic' },
    'pysr': { debut: '2020-09', era: 'gen1_classic' },
    'dso': { debut: '2020-02', era: 'gen1_classic' },
    'imodels': { debut: '2019-07', era: 'gen1_classic' },
    'interpretml-interpret': { debut: '2019-05', era: 'gen1_classic' },
    'dreamcoder': { debut: '2018-01', era: 'gen1_classic' },
    'makehuman-parametric-face': { debut: '2017-04', era: 'gen1_classic' },
    'gplearn': { debut: '2015-03', era: 'gen1_classic' },
    'dlib-face-trees': { debut: '2014-06', era: 'gen1_classic' }
  };

  var ERA_RANK = {
    gen3_2026: 3,
    gen2_llm: 2,
    gen1_classic: 1
  };

  var state = {
    lang: 'zh',
    theme: 'light',
    viewMode: 'matrix',
    savedIds: [],
    activeModelId: null,
    dataSource: 'mock',
    usedFallback: false,
    anyMockFlag: false,
    loadError: false,
    catalog: null,
    disqualified: null,
    receipt: null,
    activeArenaTab: 0,
    activePreset: 'startup',
    filters: {
      search: '',
      era: 'all',
      domain: 'all',
      benchmark: 'all',
      savedOnly: false,
      tier: 'all',
      verify: 'all',
      format: 'all',
      sort: 'era_hot'
    },
    roi: {
      dailyCalls: 50000,
      tokens: 220,
      price: 0.30,
      compile: 0.18
    },
    lastDrawerTrigger: null,
    lastModelTrigger: null,
    toastTimer: null
  };

  var dom = {};

  function $(id) {
    return document.getElementById(id);
  }

  function t(key) {
    var dict = I18N[state.lang] || I18N.zh;
    if (Object.prototype.hasOwnProperty.call(dict, key)) {
      return dict[key];
    }
    return Object.prototype.hasOwnProperty.call(I18N.zh, key) ? I18N.zh[key] : key;
  }

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function safeUrl(raw) {
    if (typeof raw !== 'string') {
      return null;
    }
    var trimmed = raw.trim();
    if (!trimmed) {
      return null;
    }
    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch (err) {
      return null;
    }
    return null;
  }

  function clearNode(node) {
    if (!node) {
      return;
    }
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var val = attrs[k];
        if (val === undefined || val === null || val === false) {
          return;
        }
        if (k === 'className') {
          node.className = val;
        } else if (k === 'text') {
          node.textContent = String(val);
        } else if (k === 'hidden') {
          node.hidden = Boolean(val);
        } else if (k.indexOf('data-') === 0 || k.indexOf('aria-') === 0 || k === 'role' || k === 'tabindex' || k === 'type' || k === 'href' || k === 'target' || k === 'rel' || k === 'title' || k === 'id' || k === 'scope' || k === 'value') {
          node.setAttribute(k, String(val));
        } else if (k === 'onClick' && typeof val === 'function') {
          node.addEventListener('click', val);
        } else {
          node.setAttribute(k, String(val));
        }
      });
    }
    for (var i = 2; i < arguments.length; i += 1) {
      var child = arguments[i];
      if (child === undefined || child === null || child === false) {
        continue;
      }
      if (Array.isArray(child)) {
        child.forEach(function (sub) {
          if (sub !== undefined && sub !== null && sub !== false) {
            node.appendChild(typeof sub === 'string' || typeof sub === 'number' ? document.createTextNode(String(sub)) : sub);
          }
        });
      } else {
        node.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
      }
    }
    return node;
  }

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function storageSet(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (err) {
      // Ignore storage failures in restricted contexts
    }
  }

  function resolveInitialLang() {
    try {
      var q = new URLSearchParams(window.location.search).get('lang');
      if (q === 'en' || q === 'zh') {
        return q;
      }
    } catch (err) {
      // Ignore URLSearchParams errors
    }
    var stored = storageGet('zth-lang');
    if (stored === 'en' || stored === 'zh') {
      return stored;
    }
    return 'zh';
  }

  function resolveInitialTheme() {
    var attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') {
      return attr;
    }
    var stored = storageGet('zth-theme');
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* Formatters */
  function formatInt(n) {
    if (!isFiniteNum(n)) {
      return '—';
    }
    return Math.round(n).toLocaleString('en-US');
  }

  function formatCompactTokens(n) {
    if (!isFiniteNum(n)) {
      return '—';
    }
    var abs = Math.abs(n);
    if (abs >= 1e12) {
      return (n / 1e12).toFixed(2) + 'T';
    }
    if (abs >= 1e9) {
      return (n / 1e9).toFixed(2) + 'B';
    }
    if (abs >= 1e6) {
      return (n / 1e6).toFixed(2) + 'M';
    }
    if (abs >= 1e3) {
      return (n / 1e3).toFixed(1) + 'K';
    }
    return Math.round(n).toLocaleString('en-US');
  }

  function formatUsd(n) {
    if (!isFiniteNum(n)) {
      return '—';
    }
    var abs = Math.abs(n);
    var sign = n < 0 ? '-' : '';
    var decimals = abs >= 10000 ? 0 : (abs >= 100 ? 2 : (abs >= 0.01 || abs === 0 ? 2 : 4));
    return sign + '$' + abs.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function formatUnitCostUsd(n) {
    if (!isFiniteNum(n)) {
      return '—';
    }
    var abs = Math.abs(n);
    if (abs === 0 || abs >= 0.01) {
      return formatUsd(n);
    }
    var sign = n < 0 ? '-' : '';
    var formatted = abs.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
    if (!/[1-9]/.test(formatted)) {
      return sign + '<$0.000001';
    }
    return sign + '$' + formatted;
  }

  function formatLatencyUs(us) {
    if (!isFiniteNum(us)) {
      return '—';
    }
    if (us < 1000) {
      return (us < 10 ? us.toFixed(1) : Math.round(us).toString()) + ' µs';
    }
    if (us < 1000000) {
      var ms = us / 1000;
      return (ms < 10 ? ms.toFixed(2) : ms.toFixed(1)) + ' ms';
    }
    return (us / 1000000).toFixed(2) + ' s';
  }

  function formatMs(ms) {
    if (!isFiniteNum(ms)) {
      return '—';
    }
    return (ms < 100 ? ms.toFixed(1) : Math.round(ms).toLocaleString('en-US')) + ' ms';
  }

  function formatMb(mb) {
    if (!isFiniteNum(mb)) {
      return '—';
    }
    return mb.toFixed(1) + ' MB';
  }

  function formatLabel(fmt) {
    if (!fmt) {
      return '—';
    }
    var key = 'format_' + fmt;
    return Object.prototype.hasOwnProperty.call(I18N[state.lang], key) ? t(key) : fmt;
  }

  function callsToSlider(calls) {
    var safe = clamp(calls, ROI_LIMITS.callsMin, ROI_LIMITS.callsMax);
    var ratio = (Math.log10(safe) - 3) / 4;
    return clamp(Math.round(ratio * 1000), 0, 1000);
  }

  function sliderToCalls(sliderVal) {
    var s = clamp(Number(sliderVal) || 0, 0, 1000);
    var raw = Math.pow(10, 3 + 4 * (s / 1000));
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

  /* Toast & Clipboard */
  function showToast(msg) {
    if (!dom.toast) {
      return;
    }
    if (state.toastTimer) {
      window.clearTimeout(state.toastTimer);
    }
    dom.toast.textContent = msg;
    dom.toast.hidden = false;
    state.toastTimer = window.setTimeout(function () {
      dom.toast.hidden = true;
      state.toastTimer = null;
    }, 2200);
  }

  function fallbackCopy(text) {
    var prevFocus = document.activeElement;
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(ta);
    if (prevFocus && typeof prevFocus.focus === 'function') {
      try {
        prevFocus.focus({ preventScroll: true });
      } catch (err) {
        prevFocus.focus();
      }
    }
    return ok;
  }

  function flashButtonCopied(btn, ok) {
    if (!btn) {
      return;
    }
    var labelTarget = btn.querySelector('[data-i18n]') || btn;
    if (!btn.dataset.origLabel) {
      btn.dataset.origLabel = labelTarget.textContent;
    }
    if (btn._copyResetTimer) {
      window.clearTimeout(btn._copyResetTimer);
    }
    labelTarget.textContent = ok ? t('copied_short') : t('copy_failed');
    btn._copyResetTimer = window.setTimeout(function () {
      var i18nKey = labelTarget.getAttribute('data-i18n');
      labelTarget.textContent = i18nKey ? t(i18nKey) : (btn.dataset.origLabel || '');
      delete btn.dataset.origLabel;
      btn._copyResetTimer = null;
    }, 1800);
  }

  function copyText(text, btn, toastMsg) {
    if (!text) {
      return;
    }
    function finish(ok) {
      flashButtonCopied(btn, ok);
      showToast(ok ? (toastMsg || t('copied_toast')) : t('copy_failed'));
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(
        function () { finish(true); },
        function () { finish(fallbackCopy(text)); }
      );
      return;
    }
    finish(fallbackCopy(text));
  }

  /* Data Loading — strictly relative ./data/* with 404-only mock fallback */
  function fetchJsonWithFallback(livePath, fallbackPath) {
    return fetch(livePath, { cache: 'no-cache' }).then(function (res) {
      if (res.ok) {
        return res.json().then(function (data) {
          return { data: data, fromFallback: false };
        });
      }
      if (res.status === 404) {
        return fetch(fallbackPath, { cache: 'no-cache' }).then(function (fbRes) {
          if (!fbRes.ok) {
            throw new Error('Fallback HTTP ' + fbRes.status + ' for ' + fallbackPath);
          }
          return fbRes.json().then(function (data) {
            return { data: data, fromFallback: true };
          });
        });
      }
      throw new Error('HTTP ' + res.status + ' for ' + livePath);
    });
  }

  function loadAllData() {
    return Promise.all([
      fetchJsonWithFallback('./data/catalog.json', '../contracts/mock_catalog.json'),
      fetchJsonWithFallback('./data/disqualified.json', '../contracts/mock_disqualified.json'),
      fetchJsonWithFallback('./data/m1max_receipt.json', '../contracts/mock_receipt.json')
    ]).then(function (results) {
      var catRes = results[0];
      var disRes = results[1];
      var recRes = results[2];

      if (!catRes.data || !Array.isArray(catRes.data.entries)) {
        throw new Error('Invalid catalog payload');
      }
      if (!disRes.data || !Array.isArray(disRes.data.items)) {
        throw new Error('Invalid disqualified payload');
      }
      if (!recRes.data || !Array.isArray(recRes.data.arenas)) {
        throw new Error('Invalid receipt payload');
      }

      state.catalog = catRes.data;
      state.disqualified = disRes.data;
      state.receipt = recRes.data;
      state.usedFallback = catRes.fromFallback || disRes.fromFallback || recRes.fromFallback;
      state.anyMockFlag = Boolean(catRes.data.is_mock) || Boolean(disRes.data.is_mock) || Boolean(recRes.data.is_mock);
      state.dataSource = (state.usedFallback || state.anyMockFlag) ? 'mock' : 'live';
      state.loadError = false;
    }).catch(function () {
      state.loadError = true;
      state.catalog = null;
      state.disqualified = null;
      state.receipt = null;
      state.dataSource = 'mock';
    });
  }

  /* Theme & Language Sync */
  function syncThemeUI() {
    document.documentElement.setAttribute('data-theme', state.theme);
    if (!dom.themeToggle) {
      return;
    }
    var isDark = state.theme === 'dark';
    dom.themeToggle.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    dom.themeToggle.setAttribute('aria-label', isDark ? t('theme_to_light_aria') : t('theme_to_dark_aria'));
    var textEl = dom.themeToggle.querySelector('.theme-toggle-text');
    if (textEl) {
      textEl.textContent = isDark ? t('theme_light') : t('theme_dark');
    }
  }

  function applyI18n() {
    var langCode = state.lang === 'en' ? 'en' : 'zh-CN';
    document.documentElement.lang = langCode;
    var locked = LOCKED_COPY[state.lang] || LOCKED_COPY.zh;
    document.title = 'CodeModels — ' + locked.subtitle;

    if (dom.heroSubtitle) {
      dom.heroSubtitle.textContent = locked.subtitle;
    }
    if (dom.heroTagline) {
      dom.heroTagline.textContent = locked.tagline;
    }

    var textNodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < textNodes.length; i += 1) {
      var node = textNodes[i];
      var key = node.getAttribute('data-i18n');
      if (key) {
        node.textContent = t(key);
      }
    }

    var placeholders = document.querySelectorAll('[data-i18n-placeholder]');
    for (var p = 0; p < placeholders.length; p += 1) {
      var pNode = placeholders[p];
      var pKey = pNode.getAttribute('data-i18n-placeholder');
      if (pKey) {
        pNode.setAttribute('placeholder', t(pKey));
      }
    }

    var ariaNodes = document.querySelectorAll('[data-i18n-aria]');
    for (var a = 0; a < ariaNodes.length; a += 1) {
      var aNode = ariaNodes[a];
      var aKey = aNode.getAttribute('data-i18n-aria');
      if (aKey) {
        aNode.setAttribute('aria-label', t(aKey));
      }
    }

    // Localized landmark aria-labels
    if (dom.sidebar) {
      dom.sidebar.setAttribute('aria-label', t('sidebar_aria'));
    }
    var sidebarNav = document.querySelector('.sidebar-nav');
    if (sidebarNav) {
      sidebarNav.setAttribute('aria-label', t('sidebar_nav_aria'));
    }
    var compactControls = document.querySelector('.compact-controls');
    if (compactControls) {
      compactControls.setAttribute('aria-label', t('controls_aria'));
    }
    if (dom.langToggle) {
      dom.langToggle.setAttribute('aria-label', t('lang_group_aria'));
    }
    if (dom.arenaTabs) {
      dom.arenaTabs.setAttribute('aria-label', t('arena_tabs_aria'));
    }

    if (dom.langZh && dom.langEn) {
      var isEn = state.lang === 'en';
      dom.langZh.classList.toggle('is-active', !isEn);
      dom.langZh.setAttribute('aria-pressed', isEn ? 'false' : 'true');
      dom.langEn.classList.toggle('is-active', isEn);
      dom.langEn.setAttribute('aria-pressed', isEn ? 'true' : 'false');
    }

    syncThemeUI();
  }

  function setLanguage(nextLang) {
    if (nextLang !== 'zh' && nextLang !== 'en') {
      return;
    }
    state.lang = nextLang;
    storageSet('zth-lang', nextLang);
    applyI18n();
    renderAllDynamic();
  }

  /* Banner, KPIs, Footer */
  function renderDataSourceBanner() {
    if (!dom.dataSourceBanner || !dom.dataSourceBannerText) {
      return;
    }
    if (state.loadError) {
      dom.dataSourceBanner.hidden = true;
      return;
    }
    if (state.dataSource === 'mock') {
      dom.dataSourceBanner.hidden = false;
      dom.dataSourceBannerText.textContent = state.usedFallback ? t('mock_banner_text') : t('mock_banner_flag');
    } else {
      dom.dataSourceBanner.hidden = true;
    }
  }

  function renderKPIs() {
    if (dom.statRepos) {
      dom.statRepos.textContent = state.catalog && Array.isArray(state.catalog.entries)
        ? String(state.catalog.entries.length)
        : '—';
    }
    if (dom.statTokens) {
      dom.statTokens.textContent = '0';
    }
    var maxSpeedup = null;
    var minRss = null;
    if (state.receipt && Array.isArray(state.receipt.arenas)) {
      state.receipt.arenas.forEach(function (arena) {
        if (isFiniteNum(arena.speedup_vs_fastest_nn_x) && arena.speedup_vs_fastest_nn_x > 0) {
          maxSpeedup = maxSpeedup === null ? arena.speedup_vs_fastest_nn_x : Math.max(maxSpeedup, arena.speedup_vs_fastest_nn_x);
        }
        var pureRss = arena.pure_code && arena.pure_code.peak_rss_mb;
        if (isFiniteNum(pureRss) && pureRss > 0) {
          minRss = minRss === null ? pureRss : Math.min(minRss, pureRss);
        }
      });
    }
    if (dom.statSpeedup) {
      dom.statSpeedup.textContent = maxSpeedup !== null ? maxSpeedup.toFixed(1) + '×' : '—';
    }
    if (dom.statRss) {
      dom.statRss.textContent = minRss !== null ? minRss.toFixed(1) + ' MB' : '—';
    }
  }

  function renderFooterMeta() {
    if (!dom.footerMeta) {
      return;
    }
    var parts = ['CodeModels', 'Harzva/CodeModels'];
    if (state.catalog && state.catalog.generated_at) {
      parts.push(String(state.catalog.generated_at).slice(0, 10));
    }
    if (!state.loadError) {
      parts.push(state.dataSource === 'live' ? t('footer_meta_live') : t('footer_meta_mock'));
    }
    dom.footerMeta.textContent = parts.join(' · ');
  }

  /* Apple M1 Max 3-Way Arena & Flagship PyBot Probe */
  function buildBarGroup(title, items, formatter) {
    var positives = items.filter(function (it) {
      return isFiniteNum(it.value) && it.value > 0;
    }).map(function (it) {
      return it.value;
    });
    var minPos = positives.length ? Math.min.apply(null, positives) : 0;
    var maxPos = positives.length ? Math.max.apply(null, positives) : 0;
    var useLog = minPos > 0 && maxPos > 0 && (maxPos / minPos) > 20;

    var head = el('div', { className: 'bar-group-head' },
      el('h3', { className: 'bar-group-title', text: title }),
      el('span', { className: 'bar-scale-note', text: positives.length > 1 ? (useLog ? t('arena_scale_log') : t('arena_scale_linear')) : '' })
    );

    var group = el('div', { className: 'bar-group' }, head);

    items.forEach(function (it) {
      var pct = 0;
      if (isFiniteNum(it.value) && it.value > 0 && maxPos > 0) {
        if (useLog) {
          var denom = Math.log10(maxPos / minPos);
          pct = denom > 0 ? 12 + 88 * (Math.log10(it.value / minPos) / denom) : 100;
        } else {
          pct = (it.value / maxPos) * 100;
        }
      }
      var fill = el('div', { className: 'bar-fill ' + (it.cls || '') });
      fill.style.width = (it.value === 0 ? 0 : clamp(pct, 2, 100)).toFixed(2) + '%';
      if (it.value === 0) {
        fill.style.minWidth = '0';
      }

      var labelChildren = [it.label];
      if (it.tag) {
        labelChildren.push(' ');
        labelChildren.push(el('span', { className: 'badge badge-slate', text: it.tag }));
      }

      var displayVal = it.display !== undefined ? it.display : (isFiniteNum(it.value) ? formatter(it.value) : '—');
      var row = el('div', { className: 'bar-row' },
        el('div', { className: 'bar-label-line' },
          el('span', { className: 'bar-label' }, labelChildren),
          el('span', { className: 'bar-value tabular-nums', text: displayVal })
        ),
        el('div', { className: 'bar-track' }, fill)
      );
      group.appendChild(row);
    });

    return group;
  }

  function renderArenaMeta() {
    if (!dom.arenaMeta) {
      return;
    }
    clearNode(dom.arenaMeta);
    if (state.loadError || !state.receipt) {
      dom.arenaMeta.appendChild(el('span', { className: 'meta-chip', text: t('arena_unavailable') }));
      return;
    }

    var hw = state.receipt.hardware || {};
    var cal = state.receipt.rss_calibration || {};

    var chipText = [hw.chip, hw.arch, isFiniteNum(hw.ram_gb) ? hw.ram_gb.toFixed(0) + ' GB' : ''].filter(Boolean).join(' · ');
    dom.arenaMeta.appendChild(el('span', { className: 'meta-chip' },
      el('span', { text: t('meta_hardware') + ':' }),
      el('strong', { text: chipText || '—' })
    ));

    if (hw.python_stdlib) {
      dom.arenaMeta.appendChild(el('span', { className: 'meta-chip' },
        el('span', { text: t('meta_stdlib') + ':' }),
        el('strong', { text: 'Python ' + hw.python_stdlib })
      ));
    }

    if (hw.torch_version || hw.python_torch) {
      var torchDesc = [hw.torch_version ? hw.torch_version : '', hw.python_torch ? 'Py ' + hw.python_torch : ''].filter(Boolean).join(' · ');
      dom.arenaMeta.appendChild(el('span', { className: 'meta-chip' },
        el('span', { text: t('meta_torch') + ':' }),
        el('strong', { text: torchDesc })
      ));
    }

    dom.arenaMeta.appendChild(el('span', { className: 'meta-chip' },
      el('span', { text: t('meta_mps') + ':' }),
      el('strong', { text: hw.mps_available ? t('meta_mps_on') : t('meta_mps_off') })
    ));

    if (isFiniteNum(cal.delta_rss_mb)) {
      var calSummary = 'Δ ' + cal.delta_rss_mb.toFixed(1) + ' MB';
      if (isFiniteNum(cal.relative_error_pct)) {
        calSummary += ' (' + cal.relative_error_pct.toFixed(2) + '% ' + t('meta_err') + ')';
      }
      calSummary += ' · ' + (cal.passed === true ? t('meta_passed') : t('meta_failed'));
      dom.arenaMeta.appendChild(el('span', { className: 'meta-chip' },
        el('span', { text: t('meta_rss_cal') + ':' }),
        el('strong', { text: calSummary })
      ));
    }
  }

  function getArenaTabCount() {
    if (!state.receipt) {
      return 0;
    }
    var arenaCount = Array.isArray(state.receipt.arenas) ? state.receipt.arenas.length : 0;
    var hasProbes = Array.isArray(state.receipt.flagship_repo_probes) && state.receipt.flagship_repo_probes.length > 0;
    return arenaCount + (hasProbes ? 1 : 0);
  }

  function renderArenaTabs() {
    if (!dom.arenaTabs) {
      return;
    }
    clearNode(dom.arenaTabs);
    if (state.loadError || !state.receipt) {
      return;
    }

    var arenas = Array.isArray(state.receipt.arenas) ? state.receipt.arenas : [];
    var probes = Array.isArray(state.receipt.flagship_repo_probes) ? state.receipt.flagship_repo_probes : [];
    var totalTabs = arenas.length + (probes.length > 0 ? 1 : 0);
    if (totalTabs === 0) {
      return;
    }
    if (state.activeArenaTab >= totalTabs) {
      state.activeArenaTab = 0;
    }

    arenas.forEach(function (arena, idx) {
      var active = state.activeArenaTab === idx;
      var label = state.lang === 'en' ? (arena.title_en || arena.arena_id) : (arena.title_zh || arena.title_en || arena.arena_id);
      var btn = el('button', {
        id: 'arena-tab-' + idx,
        className: 'tab-btn' + (active ? ' is-active' : ''),
        type: 'button',
        role: 'tab',
        'aria-selected': active ? 'true' : 'false',
        'aria-controls': 'arena-panel',
        tabindex: active ? '0' : '-1',
        text: label,
        onClick: function () {
          selectArenaTab(idx);
        }
      });
      dom.arenaTabs.appendChild(btn);
    });

    if (probes.length > 0) {
      var probeIdx = arenas.length;
      var probeActive = state.activeArenaTab === probeIdx;
      var probeBtn = el('button', {
        id: 'arena-tab-probes',
        className: 'tab-btn' + (probeActive ? ' is-active' : ''),
        type: 'button',
        role: 'tab',
        'aria-selected': probeActive ? 'true' : 'false',
        'aria-controls': 'arena-panel',
        tabindex: probeActive ? '0' : '-1',
        text: t('arena_pybot_tab'),
        onClick: function () {
          selectArenaTab(probeIdx);
        }
      });
      dom.arenaTabs.appendChild(probeBtn);
    }
  }

  function selectArenaTab(idx, shouldFocus) {
    var total = getArenaTabCount();
    if (total === 0) {
      return;
    }
    state.activeArenaTab = ((idx % total) + total) % total;
    renderArenaTabs();
    renderArenaPanel();
    if (shouldFocus && dom.arenaTabs) {
      var buttons = dom.arenaTabs.querySelectorAll('[role="tab"]');
      if (buttons[state.activeArenaTab]) {
        buttons[state.activeArenaTab].focus();
      }
    }
  }

  function renderProbePanelContent(probes) {
    clearNode(dom.arenaPanel);
    if (dom.arenaPybotPanel) {
      clearNode(dom.arenaPybotPanel);
    }

    var header = el('div', { className: 'arena-summary-row' },
      el('div', { className: 'arena-headline' },
        el('div', { className: 'arena-title-text', text: t('arena_probe_title') }),
        el('div', { className: 'arena-sub-text', text: t('arena_probe_desc') })
      )
    );
    dom.arenaPanel.appendChild(header);

    probes.forEach(function (probe) {
      var repoUrl = probe.repo_full_name ? safeUrl('https://github.com/' + probe.repo_full_name) : null;
      var titleEl = repoUrl
        ? el('a', { className: 'catalog-name', href: repoUrl, target: '_blank', rel: 'noopener noreferrer', text: probe.repo_full_name })
        : el('span', { className: 'catalog-name', text: probe.repo_full_name || probe.id || 'probe' });

      var headLine = el('div', { className: 'catalog-name-line' },
        titleEl,
        probe.verified_commit ? el('span', { className: 'badge badge-slate tabular-nums', text: String(probe.verified_commit).slice(0, 12) }) : null,
        el('span', {
          className: probe.deterministic_3seed ? 'badge badge-ink' : 'badge badge-amber',
          text: probe.deterministic_3seed ? t('arena_probe_det_ok') : t('arena_probe_det_warn')
        })
      );

      var metrics = el('div', { className: 'probe-metrics' },
        el('div', null,
          el('span', { className: 'probe-metric-label', text: t('arena_probe_cold') }),
          el('strong', { className: 'probe-metric-value tabular-nums', text: formatMs(probe.cold_start_p50_ms) })
        ),
        el('div', null,
          el('span', { className: 'probe-metric-label', text: t('arena_probe_lat') }),
          el('strong', { className: 'probe-metric-value tabular-nums', text: formatMs(probe.latency_p50_ms) })
        ),
        el('div', null,
          el('span', { className: 'probe-metric-label', text: t('arena_probe_rss') }),
          el('strong', { className: 'probe-metric-value tabular-nums', text: formatMb(probe.peak_rss_mb) })
        ),
        el('div', null,
          el('span', { className: 'probe-metric-label', text: t('arena_probe_prompts') }),
          el('strong', { className: 'probe-metric-value tabular-nums', text: formatInt(probe.prompts_tested) })
        )
      );

      dom.arenaPanel.appendChild(el('article', { className: 'probe-card' }, headLine, metrics));
    });
  }

  function renderArenaPanel() {
    if (!dom.arenaPanel) {
      return;
    }
    clearNode(dom.arenaPanel);
    if (dom.arenaPybotPanel) {
      clearNode(dom.arenaPybotPanel);
    }

    if (state.loadError || !state.receipt) {
      dom.arenaPanel.appendChild(el('p', { className: 'fallback-text', text: t('arena_unavailable') }));
      return;
    }

    var arenas = Array.isArray(state.receipt.arenas) ? state.receipt.arenas : [];
    var probes = Array.isArray(state.receipt.flagship_repo_probes) ? state.receipt.flagship_repo_probes : [];

    if (state.activeArenaTab >= arenas.length && probes.length > 0) {
      renderProbePanelContent(probes);
      return;
    }

    var arena = arenas[state.activeArenaTab];
    if (!arena) {
      return;
    }

    var pure = arena.pure_code || {};
    var cpu = arena.pytorch_cpu || {};
    var mps = arena.pytorch_mps || {};
    var cloud = arena.cloud_llm_api || null;
    var ledger = arena.compile_ledger || {};
    var fastest = String(arena.pytorch_fastest_device || '').toLowerCase();

    var title = state.lang === 'en' ? (arena.title_en || arena.arena_id) : (arena.title_zh || arena.title_en || arena.arena_id);
    var subParts = [];
    if (arena.artifact_path) {
      subParts.push(arena.artifact_path);
    }
    if (isFiniteNum(arena.artifact_loc)) {
      subParts.push(arena.artifact_loc + ' ' + t('arena_lines_unit'));
    }
    if (arena.artifact_sha256) {
      subParts.push('sha256:' + String(arena.artifact_sha256).slice(0, 8));
    }
    subParts.push(arena.offline_proven ? t('arena_offline_proven') : t('arena_offline_unproven'));

    var speedupLabel = isFiniteNum(arena.speedup_vs_fastest_nn_x)
      ? arena.speedup_vs_fastest_nn_x.toFixed(1) + '× ' + t('arena_vs_nn') + (fastest ? ' ' + fastest.toUpperCase() : '')
      : '—';

    dom.arenaPanel.appendChild(el('div', { className: 'arena-summary-row' },
      el('div', { className: 'arena-headline' },
        el('div', { className: 'arena-title-text', text: title }),
        el('div', { className: 'arena-sub-text', text: subParts.join(' · ') })
      ),
      el('span', { className: 'arena-speedup-badge tabular-nums', text: speedupLabel })
    ));

    // 4 bar groups (even 2x2 grid — zero orphan panel)
    var latencyItems = [
      { label: t('arena_pure_label'), value: pure.latency_p50_us, cls: 'is-pure' },
      { label: t('arena_cpu_label'), value: cpu.latency_p50_us, cls: 'is-cpu', tag: fastest === 'cpu' ? t('arena_fastest_nn') : '' },
      { label: t('arena_mps_label'), value: mps.latency_p50_us, cls: 'is-mps', tag: fastest === 'mps' ? t('arena_fastest_nn') : '' }
    ];
    if (cloud && isFiniteNum(cloud.latency_p50_us)) {
      latencyItems.push({ label: t('arena_cloud_label'), value: cloud.latency_p50_us, cls: 'is-cloud' });
    }

    var coldItems = [
      { label: t('arena_pure_label'), value: pure.cold_start_p50_ms, cls: 'is-pure' },
      { label: t('arena_cpu_label'), value: cpu.cold_start_p50_ms, cls: 'is-cpu', tag: fastest === 'cpu' ? t('arena_fastest_nn') : '' },
      { label: t('arena_mps_label'), value: mps.cold_start_p50_ms, cls: 'is-mps', tag: fastest === 'mps' ? t('arena_fastest_nn') : '' }
    ];

    var rssItems = [
      { label: t('arena_pure_label'), value: pure.peak_rss_mb, cls: 'is-pure' },
      { label: t('arena_cpu_label'), value: cpu.peak_rss_mb, cls: 'is-cpu', tag: fastest === 'cpu' ? t('arena_fastest_nn') : '' },
      { label: t('arena_mps_label'), value: mps.peak_rss_mb, cls: 'is-mps', tag: fastest === 'mps' ? t('arena_fastest_nn') : '' }
    ];

    var costItems = [
      {
        label: t('arena_pure_label'),
        value: isFiniteNum(pure.cost_10k_usd) ? pure.cost_10k_usd : 0,
        cls: 'is-pure',
        display: formatUsd(isFiniteNum(pure.cost_10k_usd) ? pure.cost_10k_usd : 0) + ' / 0 tok'
      }
    ];
    if (cloud && isFiniteNum(cloud.cost_10k_usd)) {
      costItems.push({
        label: t('arena_cloud_label'),
        value: cloud.cost_10k_usd,
        cls: 'is-cloud',
        display: formatUsd(cloud.cost_10k_usd) + (isFiniteNum(cloud.tokens_10k) ? ' / ' + formatCompactTokens(cloud.tokens_10k) + ' tok' : '')
      });
    }

    var barsGrid = el('div', { className: 'arena-bars-grid' },
      buildBarGroup(t('arena_latency_title'), latencyItems, formatLatencyUs),
      buildBarGroup(t('arena_cold_title'), coldItems, formatMs),
      buildBarGroup(t('arena_rss_title'), rssItems, formatMb),
      buildBarGroup(t('arena_cost_title'), costItems, formatUsd)
    );
    dom.arenaPanel.appendChild(barsGrid);

    // Full numeric table
    function latTriple(obj) {
      if (!obj) {
        return '—';
      }
      var p50 = formatLatencyUs(obj.latency_p50_us);
      var p95 = isFiniteNum(obj.latency_p95_us) ? formatLatencyUs(obj.latency_p95_us) : '—';
      var p99 = isFiniteNum(obj.latency_p99_us) ? formatLatencyUs(obj.latency_p99_us) : '—';
      return p50 + ' / ' + p95 + ' / ' + p99;
    }

    var tbody = el('tbody');
    tbody.appendChild(el('tr', null,
      el('td', { text: t('arena_pure_label') }),
      el('td', { className: 'tabular-nums', text: formatMs(pure.cold_start_p50_ms) }),
      el('td', { className: 'tabular-nums', text: latTriple(pure) }),
      el('td', { className: 'tabular-nums', text: formatMb(pure.peak_rss_mb) }),
      el('td', { text: pure.quality_display || '—' }),
      el('td', { className: 'tabular-nums', text: formatUsd(isFiniteNum(pure.cost_10k_usd) ? pure.cost_10k_usd : 0) + ' / 0' })
    ));

    tbody.appendChild(el('tr', null,
      el('td', null, t('arena_cpu_label'), fastest === 'cpu' ? ' ' : null, fastest === 'cpu' ? el('span', { className: 'badge badge-slate', text: t('arena_fastest_nn') }) : null),
      el('td', { className: 'tabular-nums', text: formatMs(cpu.cold_start_p50_ms) }),
      el('td', { className: 'tabular-nums', text: latTriple(cpu) }),
      el('td', { className: 'tabular-nums', text: formatMb(cpu.peak_rss_mb) }),
      el('td', { text: cpu.quality_display || '—' }),
      el('td', { className: 'tabular-nums', text: '—' })
    ));

    tbody.appendChild(el('tr', null,
      el('td', null, t('arena_mps_label'), fastest === 'mps' ? ' ' : null, fastest === 'mps' ? el('span', { className: 'badge badge-slate', text: t('arena_fastest_nn') }) : null),
      el('td', { className: 'tabular-nums', text: formatMs(mps.cold_start_p50_ms) }),
      el('td', { className: 'tabular-nums', text: latTriple(mps) }),
      el('td', { className: 'tabular-nums', text: formatMb(mps.peak_rss_mb) }),
      el('td', { text: mps.quality_display || '—' }),
      el('td', { className: 'tabular-nums', text: '—' })
    ));

    if (cloud) {
      var cloudLat = formatLatencyUs(cloud.latency_p50_us);
      var cloudCost = formatUsd(cloud.cost_10k_usd) + (isFiniteNum(cloud.tokens_10k) ? ' / ' + formatCompactTokens(cloud.tokens_10k) : '');
      tbody.appendChild(el('tr', null,
        el('td', { text: t('arena_cloud_label') }),
        el('td', { className: 'tabular-nums', text: '—' }),
        el('td', { className: 'tabular-nums', text: cloudLat }),
        el('td', { className: 'tabular-nums', text: '—' }),
        el('td', { text: cloud.model_reference || '—' }),
        el('td', { className: 'tabular-nums', text: cloudCost })
      ));
    }

    var table = el('table', { className: 'data-table' },
      el('thead', null,
        el('tr', null,
          el('th', { scope: 'col', text: t('arena_col_variant') }),
          el('th', { scope: 'col', text: t('arena_col_cold') }),
          el('th', { scope: 'col', text: t('arena_col_lat') }),
          el('th', { scope: 'col', text: t('arena_col_rss') }),
          el('th', { scope: 'col', text: t('arena_col_quality') }),
          el('th', { scope: 'col', text: t('arena_col_cost10k') })
        )
      ),
      tbody
    );
    dom.arenaPanel.appendChild(el('div', { className: 'table-scroll' }, table));

    // Compile ledger footer + "Load into ROI Calculator"
    var ledgerItems = el('div', { className: 'arena-ledger-items tabular-nums' });
    if (ledger.method) {
      ledgerItems.appendChild(el('span', null, t('arena_compile_method') + ': ', el('strong', { text: ledger.method })));
    }
    if (isFiniteNum(ledger.compile_tokens)) {
      ledgerItems.appendChild(el('span', null, t('arena_compile_tokens') + ': ', el('strong', { text: formatInt(ledger.compile_tokens) })));
    }
    if (isFiniteNum(ledger.compile_cost_usd)) {
      ledgerItems.appendChild(el('span', null, t('arena_compile_cost') + ': ', el('strong', { text: formatUsd(ledger.compile_cost_usd) })));
    }
    if (isFiniteNum(ledger.breakeven_calls)) {
      ledgerItems.appendChild(el('span', null, t('arena_breakeven') + ': ', el('strong', { text: formatInt(ledger.breakeven_calls) + ' ' + t('arena_calls_unit') })));
    }
    if (isFiniteNum(arena.artifact_loc)) {
      ledgerItems.appendChild(el('span', null, t('arena_loc') + ': ', el('strong', { text: formatInt(arena.artifact_loc) + ' ' + t('arena_lines_unit') })));
    }

    var syncBtn = el('button', {
      className: 'text-btn copy-btn',
      type: 'button',
      text: t('arena_load_roi'),
      onClick: function () {
        applyArenaToRoi(true);
      }
    });

    dom.arenaPanel.appendChild(el('div', { className: 'arena-ledger-foot' }, ledgerItems, syncBtn));
  }

  /* Interactive Break-Even ROI Calculator */
  function syncRoiInputsFromState() {
    if (dom.roiCalls) {
      dom.roiCalls.value = String(Math.round(state.roi.dailyCalls));
    }
    if (dom.roiCallsRange) {
      dom.roiCallsRange.value = String(callsToSlider(state.roi.dailyCalls));
    }
    if (dom.roiTokens) {
      dom.roiTokens.value = String(Math.round(state.roi.tokens));
    }
    if (dom.roiTokensRange) {
      dom.roiTokensRange.value = String(clamp(state.roi.tokens, ROI_LIMITS.tokensMin, ROI_LIMITS.tokensMax));
    }
    if (dom.roiPrice) {
      dom.roiPrice.value = Number(state.roi.price).toFixed(2);
    }
    if (dom.roiPriceRange) {
      dom.roiPriceRange.value = String(clamp(state.roi.price, ROI_LIMITS.priceMin, ROI_LIMITS.priceMax));
    }
    if (dom.roiCompile) {
      dom.roiCompile.value = Number(state.roi.compile).toFixed(2);
    }
    if (dom.roiCompileRange) {
      dom.roiCompileRange.value = String(clamp(state.roi.compile, ROI_LIMITS.compileMin, ROI_LIMITS.compileMax));
    }
    syncPresetButtons();
  }

  function syncPresetButtons() {
    if (!dom.roiPresets) {
      return;
    }
    var buttons = dom.roiPresets.querySelectorAll('[data-preset]');
    for (var i = 0; i < buttons.length; i += 1) {
      var btn = buttons[i];
      var match = state.activePreset && btn.getAttribute('data-preset') === state.activePreset;
      btn.classList.toggle('is-active', Boolean(match));
      btn.setAttribute('aria-pressed', match ? 'true' : 'false');
    }
  }

  function applyArenaToRoi(scrollToRoi) {
    if (!state.receipt || !Array.isArray(state.receipt.arenas) || state.receipt.arenas.length === 0) {
      return;
    }
    var idx = state.activeArenaTab < state.receipt.arenas.length ? state.activeArenaTab : 0;
    var arena = state.receipt.arenas[idx];
    if (!arena) {
      return;
    }
    var ledger = arena.compile_ledger || {};
    var cloud = arena.cloud_llm_api || {};

    if (isFiniteNum(ledger.compile_cost_usd) && ledger.compile_cost_usd > 0) {
      state.roi.compile = clamp(ledger.compile_cost_usd, ROI_LIMITS.compileMin, ROI_LIMITS.compileMax);
    }
    if (isFiniteNum(cloud.tokens_per_call) && cloud.tokens_per_call > 0) {
      state.roi.tokens = clamp(Math.round(cloud.tokens_per_call), ROI_LIMITS.tokensMin, ROI_LIMITS.tokensMax);
    }
    if (isFiniteNum(cloud.cost_10k_usd) && isFiniteNum(cloud.tokens_10k) && cloud.tokens_10k > 0) {
      var impliedPrice = cloud.cost_10k_usd / (cloud.tokens_10k / 1000000);
      if (isFiniteNum(impliedPrice) && impliedPrice > 0) {
        state.roi.price = clamp(Number(impliedPrice.toFixed(2)), ROI_LIMITS.priceMin, ROI_LIMITS.priceMax);
      }
    }
    state.activePreset = 'arena';
    syncRoiInputsFromState();
    renderROI();
    showToast(t('arena_roi_loaded'));

    if (scrollToRoi && dom.roiSection) {
      dom.roiSection.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function formatPaybackDuration(days) {
    if (!isFiniteNum(days) || days <= 0) {
      return '—';
    }
    if (days < 1 / 1440) {
      return Math.max(1, Math.round(days * 86400)) + ' ' + t('roi_unit_sec');
    }
    if (days < 1 / 24) {
      return (days * 1440).toFixed(1) + ' ' + t('roi_unit_min');
    }
    if (days < 1) {
      return (days * 24).toFixed(1) + ' ' + t('roi_unit_hr');
    }
    if (days < 365) {
      return days.toFixed(1) + ' ' + t('roi_unit_day');
    }
    return (days / 365).toFixed(2) + ' ' + t('roi_unit_yr');
  }

  function renderROI() {
    var dailyCalls = Math.max(1, Number(state.roi.dailyCalls) || 0);
    var tokensPerCall = Math.max(0, Number(state.roi.tokens) || 0);
    var pricePer1M = Math.max(0, Number(state.roi.price) || 0);
    var compileCost = Math.max(0, Number(state.roi.compile) || 0);

    var costPerCall = (tokensPerCall / 1000000) * pricePer1M;
    var annualCalls = dailyCalls * 365;
    var annualCloudUsd = annualCalls * costPerCall;
    var annualNetSavingsUsd = annualCloudUsd - compileCost;
    var annualTokensSaved = annualCalls * tokensPerCall;

    var breakevenCalls = costPerCall > 0 ? Math.ceil(compileCost / costPerCall) : Infinity;
    var daysToBreakeven = Number.isFinite(breakevenCalls) ? breakevenCalls / dailyCalls : Infinity;
    var paybackOverYear = !Number.isFinite(daysToBreakeven) || daysToBreakeven > 365 || annualNetSavingsUsd < 0;

    if (dom.roiBreakevenCalls) {
      dom.roiBreakevenCalls.textContent = Number.isFinite(breakevenCalls) ? formatInt(breakevenCalls) : '∞';
      dom.roiBreakevenCalls.classList.toggle('is-warning', !Number.isFinite(breakevenCalls));
    }
    if (dom.roiBreakevenTime) {
      dom.roiBreakevenTime.textContent = Number.isFinite(daysToBreakeven) ? formatPaybackDuration(daysToBreakeven) : '∞';
      dom.roiBreakevenTime.classList.toggle('is-warning', paybackOverYear);
    }
    if (dom.roiAnnualSavings) {
      dom.roiAnnualSavings.textContent = formatUsd(annualNetSavingsUsd);
      dom.roiAnnualSavings.classList.toggle('is-warning', annualNetSavingsUsd < 0);
    }
    if (dom.roiAnnualTokens) {
      dom.roiAnnualTokens.textContent = formatCompactTokens(annualTokensSaved);
      dom.roiAnnualTokens.setAttribute('title', formatInt(annualTokensSaved) + ' tokens');
    }

    if (dom.roiCompareBars) {
      clearNode(dom.roiCompareBars);
      var maxCost = Math.max(compileCost, annualCloudUsd, 0.01);
      var compilePct = (compileCost / maxCost) * 100;
      var cloudPct = (annualCloudUsd / maxCost) * 100;

      var compileFill = el('div', { className: 'bar-fill is-pure' });
      compileFill.style.width = (compileCost === 0 ? 0 : clamp(compilePct, 2, 100)).toFixed(2) + '%';
      if (compileCost === 0) {
        compileFill.style.minWidth = '0';
      }

      var cloudFill = el('div', { className: 'bar-fill is-cloud' });
      cloudFill.style.width = (annualCloudUsd === 0 ? 0 : clamp(cloudPct, 2, 100)).toFixed(2) + '%';
      if (annualCloudUsd === 0) {
        cloudFill.style.minWidth = '0';
      }

      dom.roiCompareBars.appendChild(el('div', { className: 'bar-group-head' },
        el('span', { className: 'bar-group-title', text: t('roi_bars_title') }),
        paybackOverYear ? el('span', { className: 'badge badge-amber', text: t('roi_payback_warn') }) : null
      ));
      dom.roiCompareBars.appendChild(el('div', { className: 'bar-row' },
        el('div', { className: 'bar-label-line' },
          el('span', { className: 'bar-label', text: t('roi_bar_compile') }),
          el('span', { className: 'bar-value tabular-nums', text: formatUsd(compileCost) })
        ),
        el('div', { className: 'bar-track' }, compileFill)
      ));
      dom.roiCompareBars.appendChild(el('div', { className: 'bar-row' },
        el('div', { className: 'bar-label-line' },
          el('span', { className: 'bar-label', text: t('roi_bar_cloud') }),
          el('span', { className: 'bar-value tabular-nums', text: formatUsd(annualCloudUsd) })
        ),
        el('div', { className: 'bar-track' }, cloudFill)
      ));
    }

    if (dom.roiFormulaNote) {
      if (costPerCall <= 0) {
        dom.roiFormulaNote.textContent = t('roi_zero_price');
      } else {
        var note = t('roi_formula_default') + ' (' + formatUnitCostUsd(costPerCall) + '/call · ' + formatInt(annualCalls) + ' calls/yr)';
        if (paybackOverYear) {
          note += ' — ' + t('roi_payback_warn') + '.';
        }
        dom.roiFormulaNote.textContent = note;
      }
    }
  }

  /* Verified Matrix Catalog, Capability Facets, Collection Shelf & Model Card Drawer */
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function makeDomainSvg(kind) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '13');
    svg.setAttribute('height', '13');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.5');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    function addPath(d) {
      var p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    function addCircle(cx, cy, r) {
      var c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('cx', String(cx));
      c.setAttribute('cy', String(cy));
      c.setAttribute('r', String(r));
      svg.appendChild(c);
    }

    if (kind === 'face') {
      addCircle(8, 8, 5.5);
      addPath('M6 6.8h.01M10 6.8h.01M5.8 10c.6.8 1.4 1.2 2.2 1.2s1.6-.4 2.2-1.2');
    } else if (kind === 'chat') {
      addPath('M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z');
    } else if (kind === 'control') {
      addPath('M3 6h10l1 5.5a1.5 1.5 0 0 1-2.6 1L9.5 10.5h-3l-1.9 2a1.5 1.5 0 0 1-2.6-1z');
      addPath('M5.5 8.2h2M6.5 7.2v2M10.5 8.2h.01');
    } else if (kind === 'math') {
      addPath('M3 3.5h10M4.5 3.5l3.5 4.5-3.5 4.5M3 12.5h10');
    } else if (kind === 'evo') {
      addPath('M4 2.5c0 3.5 8 3.5 8 7s-8 3.5-8 4M12 2.5c0 3.5-8 3.5-8 7s8 3.5 8 4');
    } else if (kind === 'formula') {
      addPath('M4 12.5L7.5 4l2.5 5.5 2-3.5');
      addCircle(4, 12.5, 1);
    } else if (kind === 'world') {
      addCircle(8, 8, 5.5);
      addPath('M2.7 8h10.6M8 2.5c1.7 1.6 2.5 3.5 2.5 5.5S9.7 11.9 8 13.5M8 2.5C6.3 4.1 5.5 6 5.5 8s.8 3.9 2.5 5.5');
    } else {
      addPath('M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z');
    }
    return svg;
  }

  function resolveEntryDomain(entry) {
    if (!entry) {
      return 'math_algo';
    }
    var id = String(entry.id || '');
    var sub = String(entry.subcategory || '');
    var tags = Array.isArray(entry.tags) ? entry.tags.join(' ').toLowerCase() : '';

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

  function domainLabel(domainId) {
    for (var i = 0; i < DOMAIN_DEFS.length; i += 1) {
      if (DOMAIN_DEFS[i].id === domainId) {
        return t(DOMAIN_DEFS[i].i18nKey);
      }
    }
    return domainId;
  }

  function resolveInitialViewMode() {
    var stored = storageGet('codemodels-view');
    return stored === 'list' ? 'list' : 'matrix';
  }

  function resolveInitialSavedIds() {
    var raw = storageGet('codemodels-saved-v1');
    if (!raw) {
      return [];
    }
    try {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(function (x) { return typeof x === 'string' && x.length > 0; });
      }
    } catch (err) {
      // Ignore malformed storage
    }
    return [];
  }

  function persistSavedIds() {
    storageSet('codemodels-saved-v1', JSON.stringify(state.savedIds));
  }

  function isEntrySaved(entryId) {
    return Boolean(entryId) && state.savedIds.indexOf(entryId) !== -1;
  }

  function toggleSavedEntry(entry) {
    if (!entry || !entry.id) {
      return;
    }
    var idx = state.savedIds.indexOf(entry.id);
    var added = false;
    if (idx === -1) {
      state.savedIds.push(entry.id);
      added = true;
    } else {
      state.savedIds.splice(idx, 1);
    }
    persistSavedIds();
    renderCollectionShelf();
    renderCatalog();
    if (state.activeModelId === entry.id && dom.modelCardDrawer && dom.modelCardDrawer.open) {
      syncModelDrawerBookmark(entry);
    }
    showToast((added ? t('bookmark_added_toast') : t('bookmark_removed_toast')) + (entry.name || entry.id));
  }

  function addStarterPack(packKey) {
    if (!state.catalog || !Array.isArray(state.catalog.entries)) {
      return;
    }
    state.catalog.entries.forEach(function (entry) {
      if (!entry || !entry.id) {
        return;
      }
      var match = false;
      if (packKey === 'm1max') {
        match = entry.verification_tier === 'benchmarked_m1max';
      } else if (packKey === 'face_visual') {
        match = resolveEntryDomain(entry) === 'face_visual';
      } else if (packKey === 'l1_ready') {
        match = entry.tier === 'L1_artifact';
      }
      if (match && state.savedIds.indexOf(entry.id) === -1) {
        state.savedIds.push(entry.id);
      }
    });
    persistSavedIds();
    renderCollectionShelf();
    renderCatalog();
    showToast(t('pack_added_toast').replace('{count}', String(state.savedIds.length)));
  }

  function getSavedEntries() {
    if (!state.catalog || !Array.isArray(state.catalog.entries)) {
      return [];
    }
    var map = {};
    state.catalog.entries.forEach(function (e) {
      if (e && e.id) {
        map[e.id] = e;
      }
    });
    return state.savedIds.map(function (id) { return map[id]; }).filter(Boolean);
  }

  function buildCollectionScript(entries) {
    var lines = [
      '#!/usr/bin/env bash',
      '# CodeModels Saved Collection (' + entries.length + ' zero-token code models)',
      '# Hub: https://harzva.github.io/CodeModels/#catalog',
      'set -euo pipefail',
      ''
    ];
    entries.forEach(function (entry, i) {
      lines.push('# [' + (i + 1) + '/' + entries.length + '] ' + entry.name + ' (' + (entry.repo_full_name || '') + ' @ ' + String(entry.verified_commit || '').slice(0, 12) + ')');
      if (entry.deploy_cmd) {
        lines.push(entry.deploy_cmd);
      }
      lines.push('');
    });
    return lines.join('\n');
  }

  function exportCollectionJson() {
    var saved = getSavedEntries();
    if (!saved.length) {
      return;
    }
    var payload = {
      schema: 'codemodels.collection.v1',
      exported_at: new Date().toISOString(),
      source: 'https://harzva.github.io/CodeModels/#catalog',
      count: saved.length,
      models: saved.map(function (e) {
        return {
          id: e.id,
          name: e.name,
          repo_full_name: e.repo_full_name,
          repo_url: e.repo_url,
          domain: resolveEntryDomain(e),
          tier: e.tier,
          verification_tier: e.verification_tier,
          verified_commit: e.verified_commit,
          artifact_entrypoint_url: e.artifact_entrypoint_url,
          deploy_cmd: e.deploy_cmd
        };
      })
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'codemodels-collection.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast(t('collection_exported_toast').replace('{count}', String(saved.length)));
  }

  function renderCollectionShelf() {
    var saved = getSavedEntries();
    var count = saved.length;
    if (dom.savedCountBadge) {
      dom.savedCountBadge.textContent = String(count);
    }
    if (dom.savedStarGlyph) {
      dom.savedStarGlyph.textContent = count > 0 || state.filters.savedOnly ? '★' : '☆';
    }
    if (dom.filterSavedToggle) {
      dom.filterSavedToggle.classList.toggle('is-active', state.filters.savedOnly);
      dom.filterSavedToggle.classList.toggle('has-saved', count > 0);
      dom.filterSavedToggle.setAttribute('aria-pressed', state.filters.savedOnly ? 'true' : 'false');
    }
    if (dom.collectionActions) {
      dom.collectionActions.hidden = count === 0;
    }
  }

  function renderDomainMatrix() {
    if (!dom.domainMatrix) {
      return;
    }
    clearNode(dom.domainMatrix);
    var entries = (state.catalog && Array.isArray(state.catalog.entries)) ? state.catalog.entries : [];
    var counts = { all: entries.length };
    entries.forEach(function (entry) {
      var d = resolveEntryDomain(entry);
      counts[d] = (counts[d] || 0) + 1;
    });

    DOMAIN_DEFS.forEach(function (def) {
      var c = counts[def.id] || 0;
      if (def.id !== 'all' && c === 0 && entries.length > 0) {
        return;
      }
      var active = state.filters.domain === def.id;
      var btn = el('button', {
        className: 'domain-pill' + (active ? ' is-active' : ''),
        type: 'button',
        'data-domain': def.id,
        'aria-pressed': active ? 'true' : 'false',
        onClick: function () {
          state.filters.domain = def.id;
          renderDomainMatrix();
          renderCatalog();
        }
      },
        el('span', { className: 'domain-pill-icon' }, makeDomainSvg(def.icon)),
        el('span', { text: t(def.i18nKey) }),
        el('span', { className: 'domain-pill-count tabular-nums', text: String(c) })
      );
      dom.domainMatrix.appendChild(btn);
    });
  }

  function resolveEntryBenchmarks(entry) {
    if (!entry) {
      return [];
    }
    var id = String(entry.id || '');
    if (Object.prototype.hasOwnProperty.call(ENTRY_BENCHMARKS, id)) {
      return ENTRY_BENCHMARKS[id];
    }
    var domId = resolveEntryDomain(entry);
    if (domId === 'face_visual') return ['face_svg'];
    if (domId === 'chat_rules') return ['smoltalk'];
    if (domId === 'control_games') return ['mujoco_gym'];
    if (domId === 'symbolic_eq') return ['srbench_feynman'];
    if (domId === 'world_trace') return ['world_minigrid'];
    return ['binpack_or'];
  }

  function benchmarkLabel(benchId) {
    for (var i = 0; i < BENCHMARK_DEFS.length; i += 1) {
      if (BENCHMARK_DEFS[i].id === benchId) {
        return t(BENCHMARK_DEFS[i].i18nKey);
      }
    }
    return benchId;
  }

  function renderBenchmarkBar() {
    if (!dom.benchmarkBar) {
      return;
    }
    clearNode(dom.benchmarkBar);
    var entries = (state.catalog && Array.isArray(state.catalog.entries)) ? state.catalog.entries : [];
    var counts = { all: entries.length };
    entries.forEach(function (entry) {
      resolveEntryBenchmarks(entry).forEach(function (b) {
        counts[b] = (counts[b] || 0) + 1;
      });
    });

    dom.benchmarkBar.appendChild(el('span', { className: 'benchmark-bar-label', text: t('bench_strip_label') }));
    BENCHMARK_DEFS.forEach(function (def) {
      var c = counts[def.id] || 0;
      if (def.id !== 'all' && c === 0 && entries.length > 0) {
        return;
      }
      var active = state.filters.benchmark === def.id;
      var btn = el('button', {
        className: 'bench-pill' + (active ? ' is-active' : ''),
        type: 'button',
        'data-benchmark': def.id,
        'aria-pressed': active ? 'true' : 'false',
        onClick: function () {
          state.filters.benchmark = def.id;
          renderBenchmarkBar();
          renderCatalog();
        }
      },
        el('span', { text: t(def.i18nKey) }),
        el('span', { className: 'bench-pill-count tabular-nums', text: String(c) })
      );
      dom.benchmarkBar.appendChild(btn);
    });
  }

  function syncViewModeUI() {
    var isMatrix = state.viewMode !== 'list';
    if (dom.catalogList) {
      dom.catalogList.classList.toggle('is-matrix', isMatrix);
    }
    if (dom.viewMatrix) {
      dom.viewMatrix.classList.toggle('is-active', isMatrix);
      dom.viewMatrix.setAttribute('aria-pressed', isMatrix ? 'true' : 'false');
    }
    if (dom.viewList) {
      dom.viewList.classList.toggle('is-active', !isMatrix);
      dom.viewList.setAttribute('aria-pressed', !isMatrix ? 'true' : 'false');
    }
  }

  function buildMonogram(entry) {
    var slug = String(entry.repo_full_name || entry.name || 'CM');
    var owner = slug.split('/')[0] || slug;
    var clean = owner.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    return (clean.slice(0, 2) || 'CM');
  }

  function formatCompactStars(n) {
    if (!isFiniteNum(n)) {
      return '0';
    }
    if (n >= 10000) {
      return (n / 1000).toFixed(1) + 'k';
    }
    if (n >= 1000) {
      return (n / 1000).toFixed(1) + 'k';
    }
    return String(Math.round(n));
  }

  function populateFormatOptions() {
    if (!dom.filterFormat) {
      return;
    }
    var prev = state.filters.format;
    var formats = [];
    if (state.catalog && Array.isArray(state.catalog.entries)) {
      var seen = {};
      state.catalog.entries.forEach(function (entry) {
        if (entry.artifact_format && !seen[entry.artifact_format]) {
          seen[entry.artifact_format] = true;
          formats.push(entry.artifact_format);
        }
      });
    }
    formats.sort();
    clearNode(dom.filterFormat);
    dom.filterFormat.appendChild(el('option', { value: 'all', text: t('filter_all') }));
    formats.forEach(function (fmt) {
      dom.filterFormat.appendChild(el('option', { value: fmt, text: formatLabel(fmt) }));
    });
    if (prev !== 'all' && formats.indexOf(prev) !== -1) {
      dom.filterFormat.value = prev;
    } else {
      state.filters.format = 'all';
      dom.filterFormat.value = 'all';
    }
  }

  function resolveEntryTimeline(entry) {
    if (entry && entry.id && Object.prototype.hasOwnProperty.call(ENTRY_TIMELINE, entry.id)) {
      return ENTRY_TIMELINE[entry.id];
    }
    var p = String((entry && entry.pushed_at) || '').slice(0, 7);
    if (p >= '2026-01') return { debut: p, era: 'gen3_2026' };
    if (p >= '2023-01') return { debut: p, era: 'gen2_llm' };
    return { debut: p || '2022-01', era: 'gen1_classic' };
  }

  function eraBadgeLabel(era) {
    if (era === 'gen3_2026') return t('era_gen3_badge');
    if (era === 'gen2_llm') return t('era_gen2_badge');
    return t('era_gen1_badge');
  }

  function syncFilterButtons() {
    if (dom.filterEra) {
      var eraBtns = dom.filterEra.querySelectorAll('[data-era]');
      for (var k = 0; k < eraBtns.length; k += 1) {
        var eBtn = eraBtns[k];
        var eActive = eBtn.getAttribute('data-era') === state.filters.era;
        eBtn.classList.toggle('is-active', eActive);
        eBtn.setAttribute('aria-pressed', eActive ? 'true' : 'false');
      }
    }
    if (dom.filterTier) {
      var tierBtns = dom.filterTier.querySelectorAll('[data-tier]');
      for (var i = 0; i < tierBtns.length; i += 1) {
        var tBtn = tierBtns[i];
        var tActive = tBtn.getAttribute('data-tier') === state.filters.tier;
        tBtn.classList.toggle('is-active', tActive);
        tBtn.setAttribute('aria-pressed', tActive ? 'true' : 'false');
      }
    }
    if (dom.filterVerify) {
      var vBtns = dom.filterVerify.querySelectorAll('[data-verify]');
      for (var j = 0; j < vBtns.length; j += 1) {
        var vBtn = vBtns[j];
        var vActive = vBtn.getAttribute('data-verify') === state.filters.verify;
        vBtn.classList.toggle('is-active', vActive);
        vBtn.setAttribute('aria-pressed', vActive ? 'true' : 'false');
      }
    }
    if (dom.filterFormat) {
      dom.filterFormat.value = state.filters.format;
    }
    if (dom.filterSort) {
      dom.filterSort.value = state.filters.sort;
    }
    if (dom.searchClear) {
      dom.searchClear.hidden = !(dom.searchInput && dom.searchInput.value.length > 0);
    }
    syncViewModeUI();
  }

  function getActiveFilterCount() {
    var count = 0;
    if (state.filters.search.trim().length > 0) {
      count += 1;
    }
    if (state.filters.era !== 'all') {
      count += 1;
    }
    if (state.filters.domain !== 'all') {
      count += 1;
    }
    if (state.filters.benchmark !== 'all') {
      count += 1;
    }
    if (state.filters.savedOnly) {
      count += 1;
    }
    if (state.filters.tier !== 'all') {
      count += 1;
    }
    if (state.filters.verify !== 'all') {
      count += 1;
    }
    if (state.filters.format !== 'all') {
      count += 1;
    }
    return count;
  }

  function filterAndSortEntries(entries) {
    var q = state.filters.search.trim().toLowerCase();
    var filtered = entries.filter(function (entry) {
      if (state.filters.savedOnly && !isEntrySaved(entry.id)) {
        return false;
      }
      if (state.filters.era !== 'all' && resolveEntryTimeline(entry).era !== state.filters.era) {
        return false;
      }
      if (state.filters.domain !== 'all' && resolveEntryDomain(entry) !== state.filters.domain) {
        return false;
      }
      if (state.filters.benchmark !== 'all' && resolveEntryBenchmarks(entry).indexOf(state.filters.benchmark) === -1) {
        return false;
      }
      if (state.filters.tier !== 'all' && entry.tier !== state.filters.tier) {
        return false;
      }
      if (state.filters.verify !== 'all' && entry.verification_tier !== state.filters.verify) {
        return false;
      }
      if (state.filters.format !== 'all' && entry.artifact_format !== state.filters.format) {
        return false;
      }
      if (q) {
        var haystack = [
          entry.name,
          entry.repo_full_name,
          entry.summary_en,
          entry.summary_zh,
          Array.isArray(entry.tags) ? entry.tags.join(' ') : '',
          entry.language,
          entry.artifact_format,
          entry.subcategory,
          domainLabel(resolveEntryDomain(entry))
        ].filter(Boolean).join(' ').toLowerCase();
        if (haystack.indexOf(q) === -1) {
          return false;
        }
      }
      return true;
    });

    var sortKey = state.filters.sort;
    filtered.sort(function (a, b) {
      var ta = resolveEntryTimeline(a);
      var tb = resolveEntryTimeline(b);
      if (sortKey === 'era_hot') {
        var eraDiff = (ERA_RANK[tb.era] || 0) - (ERA_RANK[ta.era] || 0);
        if (eraDiff !== 0) return eraDiff;
        if (tb.era === 'gen3_2026') {
          var debDiff = String(tb.debut || '').localeCompare(String(ta.debut || ''));
          if (debDiff !== 0) return debDiff;
        }
        return (b.stars || 0) - (a.stars || 0);
      }
      if (sortKey === 'release_desc') {
        var relCmp = String(tb.debut || '').localeCompare(String(ta.debut || ''));
        return relCmp !== 0 ? relCmp : ((b.stars || 0) - (a.stars || 0));
      }
      if (sortKey === 'name') {
        return String(a.name || '').localeCompare(String(b.name || ''));
      }
      if (sortKey === 'pushed_at') {
        var dateCmp = String(b.pushed_at || '').localeCompare(String(a.pushed_at || ''));
        return dateCmp !== 0 ? dateCmp : ((b.stars || 0) - (a.stars || 0));
      }
      if (sortKey === 'verification') {
        var rankDiff = (VERIFY_RANK[b.verification_tier] || 0) - (VERIFY_RANK[a.verification_tier] || 0);
        return rankDiff !== 0 ? rankDiff : ((b.stars || 0) - (a.stars || 0));
      }
      return (b.stars || 0) - (a.stars || 0);
    });

    return filtered;
  }

  function verificationBadge(tier) {
    if (tier === 'benchmarked_m1max') {
      return el('span', { className: 'badge badge-ink', text: t('verify_m1max_badge') });
    }
    if (tier === 'smoke_reproduced') {
      return el('span', { className: 'badge badge-slate', text: t('verify_smoke_badge') });
    }
    return el('span', { className: 'badge badge-slate', text: t('verify_audit_badge') });
  }

  /* Model Card Inspector Drawer */
  function syncModelDrawerBookmark(entry) {
    if (!dom.modelDrawerBookmark || !entry) {
      return;
    }
    var saved = isEntrySaved(entry.id);
    dom.modelDrawerBookmark.classList.toggle('is-saved', saved);
    dom.modelDrawerBookmark.setAttribute('aria-pressed', saved ? 'true' : 'false');
    dom.modelDrawerBookmark.setAttribute('aria-label', (saved ? t('bookmark_remove_aria') : t('bookmark_add_aria')) + (entry.name || entry.id));
    dom.modelDrawerBookmark.textContent = (saved ? '★ ' + t('bookmark_saved') : '☆ ' + t('bookmark_add'));
  }

  function openModelCardDrawer(entry, triggerEl) {
    if (!dom.modelCardDrawer || !entry) {
      return;
    }
    state.activeModelId = entry.id;
    state.lastModelTrigger = triggerEl || document.activeElement;

    if (dom.modelDrawerAvatar) {
      dom.modelDrawerAvatar.textContent = buildMonogram(entry);
      dom.modelDrawerAvatar.classList.toggle('is-l1', entry.tier === 'L1_artifact');
    }
    if (dom.modelDrawerSlug) {
      dom.modelDrawerSlug.textContent = entry.repo_full_name || entry.id || '';
    }
    if (dom.modelDrawerTitle) {
      dom.modelDrawerTitle.textContent = entry.name || entry.id || 'Model Card';
    }
    syncModelDrawerBookmark(entry);

    if (dom.modelDrawerBody) {
      clearNode(dom.modelDrawerBody);
      var domainId = resolveEntryDomain(entry);
      var formatText = entry.artifact_format ? formatLabel(entry.artifact_format) : '—';
      var langLower = String(entry.language || '').trim().toLowerCase();
      var fmtLower = String(formatText || '').trim().toLowerCase();
      var langPair = entry.language && fmtLower.indexOf(langLower) === -1 && langLower.indexOf(fmtLower) === -1
        ? formatText + ' · ' + entry.language
        : (langLower.length >= fmtLower.length ? (entry.language || formatText) : formatText);

      var tl = resolveEntryTimeline(entry);
      dom.modelDrawerBody.appendChild(el('div', { className: 'drawer-contract-strip' },
        el('span', { className: tl.era === 'gen3_2026' ? 'badge badge-ink tabular-nums' : 'badge badge-slate tabular-nums', text: tl.debut + ' · ' + eraBadgeLabel(tl.era) }),
        el('span', { className: entry.tier === 'L1_artifact' ? 'badge badge-ink' : 'badge badge-slate', text: entry.tier === 'L1_artifact' ? t('tier_l1_badge') : t('tier_l2_badge') }),
        verificationBadge(entry.verification_tier),
        el('span', { className: 'badge badge-slate', text: domainLabel(domainId) }),
        el('span', { className: 'badge badge-slate tabular-nums', text: '0 Runtime Tokens · 0 Weights · 0 Net' })
      ));

      dom.modelDrawerBody.appendChild(el('div', { className: 'drawer-kv-grid' },
        el('div', { className: 'drawer-kv-cell' },
          el('span', { className: 'drawer-kv-label', text: t('drawer_kv_domain') }),
          el('span', { className: 'drawer-kv-val', text: domainLabel(domainId) })
        ),
        el('div', { className: 'drawer-kv-cell' },
          el('span', { className: 'drawer-kv-label', text: t('drawer_kv_tier') }),
          el('span', { className: 'drawer-kv-val', text: entry.tier === 'L1_artifact' ? t('tier_l1_short') : t('tier_l2_short') })
        ),
        el('div', { className: 'drawer-kv-cell' },
          el('span', { className: 'drawer-kv-label', text: t('drawer_kv_verify') }),
          el('span', { className: 'drawer-kv-val', text: entry.verification_tier === 'benchmarked_m1max' ? t('verify_m1max_short') : (entry.verification_tier === 'smoke_reproduced' ? t('verify_smoke_short') : t('verify_audit_short')) })
        ),
        el('div', { className: 'drawer-kv-cell' },
          el('span', { className: 'drawer-kv-label', text: t('drawer_kv_format') }),
          el('span', { className: 'drawer-kv-val', text: langPair || '—' })
        ),
        el('div', { className: 'drawer-kv-cell' },
          el('span', { className: 'drawer-kv-label', text: t('drawer_kv_license') }),
          el('span', { className: 'drawer-kv-val tabular-nums', text: (entry.license || '—') + ' · ★ ' + formatInt(entry.stars) })
        ),
        el('div', { className: 'drawer-kv-cell' },
          el('span', { className: 'drawer-kv-label', text: t('drawer_kv_commit') }),
          el('span', { className: 'drawer-kv-val tabular-nums', text: (entry.verified_commit ? String(entry.verified_commit).slice(0, 12) : '—') + (entry.pushed_at ? ' (' + entry.pushed_at + ')' : '') })
        )
      ));

      var entryBenchs = resolveEntryBenchmarks(entry).map(benchmarkLabel).join(' · ');
      if (entryBenchs) {
        dom.modelDrawerBody.appendChild(el('div', { className: 'drawer-section-block' },
          el('span', { className: 'drawer-section-label', text: t('drawer_kv_benchmarks') }),
          el('p', { className: 'drawer-intro', text: entryBenchs })
        ));
      }
      var summaryText = state.lang === 'en' ? (entry.summary_en || entry.summary_zh || '') : (entry.summary_zh || entry.summary_en || '');
      dom.modelDrawerBody.appendChild(el('div', { className: 'drawer-section-block' },
        el('span', { className: 'drawer-section-label', text: t('drawer_sec_summary') }),
        el('p', { className: 'drawer-intro', text: summaryText })
      ));

      if (Array.isArray(entry.tags) && entry.tags.length > 0) {
        var tagsWrap = el('div', { className: 'catalog-skill-row' });
        entry.tags.forEach(function (tg) {
          tagsWrap.appendChild(el('span', { className: 'skill-chip', text: '#' + tg }));
        });
        dom.modelDrawerBody.appendChild(el('div', { className: 'drawer-section-block' },
          el('span', { className: 'drawer-section-label', text: t('drawer_sec_tags') }),
          tagsWrap
        ));
      }

      if (entry.deploy_cmd) {
        var deployCopyBtn = el('button', {
          className: 'text-btn copy-btn',
          type: 'button',
          text: t('copy_cmd'),
          onClick: function () {
            copyText(entry.deploy_cmd, deployCopyBtn, t('copied_deploy_toast'));
          }
        });
        dom.modelDrawerBody.appendChild(el('div', { className: 'drawer-section-block' },
          el('span', { className: 'drawer-section-label', text: t('drawer_sec_deploy') }),
          el('div', { className: 'drawer-cmd-box' },
            el('code', { className: 'drawer-cmd-code', text: entry.deploy_cmd }),
            deployCopyBtn
          )
        ));
      }

      var verifyCmd = 'python3 -m codemodels verify --repo-root . # ' + (entry.repo_full_name || entry.id);
      var verifyCopyBtn = el('button', {
        className: 'text-btn copy-btn',
        type: 'button',
        text: t('copy_cmd'),
        onClick: function () {
          copyText(verifyCmd, verifyCopyBtn, t('copied_toast'));
        }
      });
      dom.modelDrawerBody.appendChild(el('div', { className: 'drawer-section-block' },
        el('span', { className: 'drawer-section-label', text: t('drawer_sec_verify') }),
        el('div', { className: 'drawer-cmd-box' },
          el('code', { className: 'drawer-cmd-code', text: verifyCmd }),
          verifyCopyBtn
        )
      ));

      if (entry.runtime_caveat || entry.static_lookup_note) {
        var notesBlock = el('div', { className: 'drawer-section-block' },
          el('span', { className: 'drawer-section-label', text: t('drawer_sec_notes') })
        );
        if (entry.runtime_caveat) {
          notesBlock.appendChild(el('div', { className: 'drawer-callout', text: t('catalog_caveat_prefix') + entry.runtime_caveat }));
        }
        if (entry.static_lookup_note) {
          notesBlock.appendChild(el('div', { className: 'drawer-callout is-slate', text: t('catalog_lookup_prefix') + entry.static_lookup_note }));
        }
        dom.modelDrawerBody.appendChild(notesBlock);
      }

      var repoUrl = safeUrl(entry.repo_url);
      var entryUrl = safeUrl(entry.artifact_entrypoint_url);
      if (repoUrl || entryUrl) {
        var linksRow = el('div', { className: 'drawer-links-row' });
        if (entryUrl) {
          linksRow.appendChild(el('a', {
            className: 'btn-primary',
            href: entryUrl,
            target: '_blank',
            rel: 'noopener noreferrer',
            text: t('catalog_artifact_link') + ' ↗'
          }));
        }
        if (repoUrl) {
          linksRow.appendChild(el('a', {
            className: 'btn-link',
            href: repoUrl,
            target: '_blank',
            rel: 'noopener noreferrer',
            text: t('catalog_repo_link') + ' ↗'
          }));
        }
        dom.modelDrawerBody.appendChild(linksRow);
      }
    }

    if (typeof dom.modelCardDrawer.showModal === 'function') {
      if (!dom.modelCardDrawer.open) {
        dom.modelCardDrawer.showModal();
      }
    } else {
      dom.modelCardDrawer.setAttribute('open', '');
    }
    if (dom.closeModelDrawer) {
      dom.closeModelDrawer.focus();
    }
  }

  function closeModelCardDrawer() {
    if (!dom.modelCardDrawer) {
      return;
    }
    if (typeof dom.modelCardDrawer.close === 'function' && dom.modelCardDrawer.open) {
      dom.modelCardDrawer.close();
    } else {
      dom.modelCardDrawer.removeAttribute('open');
      restoreModelDrawerFocus();
    }
  }

  function restoreModelDrawerFocus() {
    var target = state.lastModelTrigger;
    state.lastModelTrigger = null;
    if (target && typeof target.focus === 'function') {
      try {
        target.focus({ preventScroll: true });
      } catch (err) {
        target.focus();
      }
    }
  }

  function renderCatalog() {
    if (!dom.catalogList) {
      return;
    }
    clearNode(dom.catalogList);
    syncViewModeUI();

    if (state.loadError || !state.catalog) {
      if (dom.catalogError) {
        dom.catalogError.hidden = false;
      }
      if (dom.catalogEmpty) {
        dom.catalogEmpty.hidden = true;
      }
      if (dom.catalogStatus) {
        dom.catalogStatus.textContent = t('catalog_error_title');
      }
      if (dom.filtersReset) {
        dom.filtersReset.hidden = true;
      }
      return;
    }

    if (dom.catalogError) {
      dom.catalogError.hidden = true;
    }

    var allEntries = Array.isArray(state.catalog.entries) ? state.catalog.entries : [];
    var filtered = filterAndSortEntries(allEntries);
    var activeCount = getActiveFilterCount();

    if (dom.catalogStatus) {
      var statusText = t('catalog_status_fmt')
        .replace('{shown}', String(filtered.length))
        .replace('{total}', String(allEntries.length));
      if (activeCount > 0) {
        statusText += t('catalog_status_active').replace('{count}', String(activeCount));
      }
      dom.catalogStatus.textContent = statusText;
    }
    if (dom.filtersReset) {
      dom.filtersReset.hidden = activeCount === 0;
    }

    if (filtered.length === 0) {
      if (dom.catalogEmpty) {
        if (dom.catalogEmptyTitle && dom.catalogEmptyBody) {
          var savedEmpty = state.filters.savedOnly && state.savedIds.length === 0;
          dom.catalogEmptyTitle.textContent = savedEmpty ? t('saved_empty_title') : t('catalog_empty_title');
          dom.catalogEmptyBody.textContent = savedEmpty ? t('saved_empty_body') : t('catalog_empty_body');
        }
        dom.catalogEmpty.hidden = false;
      }
      return;
    }
    if (dom.catalogEmpty) {
      dom.catalogEmpty.hidden = true;
    }

    var isMatrix = state.viewMode !== 'list';
    var hasLeadCard = isMatrix && filtered.length >= 3 && (filtered.length % 2 === 1);

    filtered.forEach(function (entry, idx) {
      var repoUrl = safeUrl(entry.repo_url);
      var entryUrl = safeUrl(entry.artifact_entrypoint_url);
      var domainId = resolveEntryDomain(entry);
      var formatText = entry.artifact_format ? formatLabel(entry.artifact_format) : '';
      var langLow = String(entry.language || '').trim().toLowerCase();
      var fmtLow = String(formatText || '').trim().toLowerCase();
      var showLanguageText = Boolean(entry.language) &&
        (!formatText || (fmtLow.indexOf(langLow) === -1));
      var saved = isEntrySaved(entry.id);

      var nameNode = repoUrl
        ? el('a', { className: 'catalog-name', href: repoUrl, target: '_blank', rel: 'noopener noreferrer', text: entry.name })
        : el('span', { className: 'catalog-name', text: entry.name });

      var bookmarkBtn = el('button', {
        className: 'bookmark-btn' + (saved ? ' is-saved' : ''),
        type: 'button',
        'data-bookmark-id': entry.id || '',
        'aria-pressed': saved ? 'true' : 'false',
        'aria-label': (saved ? t('bookmark_remove_aria') : t('bookmark_add_aria')) + (entry.name || entry.id || ''),
        onClick: function () {
          toggleSavedEntry(entry);
        }
      },
        el('span', { 'aria-hidden': 'true', text: saved ? '★' : '☆' }),
        el('span', { text: saved ? t('bookmark_saved') : t('bookmark_add') })
      );

      var head = el('div', { className: 'catalog-item-head' },
        el('div', { className: 'catalog-identity' },
          el('span', {
            className: 'model-avatar' + (entry.tier === 'L1_artifact' ? ' is-l1' : ''),
            'aria-hidden': 'true',
            text: buildMonogram(entry)
          }),
          el('div', { className: 'catalog-title-block' },
            el('div', { className: 'catalog-owner-line' },
              el('span', { className: 'catalog-slug', text: entry.repo_full_name || '' })
            ),
            el('div', { className: 'catalog-name-line' }, nameNode)
          )
        ),
        el('div', { className: 'card-head-actions' }, bookmarkBtn)
      );

      var tlCard = resolveEntryTimeline(entry);
      var domainText = domainLabel(domainId);
      var badges = el('div', { className: 'catalog-badges' },
        el('span', {
          className: tlCard.era === 'gen3_2026' ? 'badge badge-ink tabular-nums' : 'badge badge-slate tabular-nums',
          text: tlCard.debut + ' · ' + eraBadgeLabel(tlCard.era)
        }),
        el('span', {
          className: entry.tier === 'L1_artifact' ? 'badge badge-ink' : 'badge badge-slate',
          text: entry.tier === 'L1_artifact' ? t('tier_l1_badge') : t('tier_l2_badge')
        }),
        verificationBadge(entry.verification_tier),
        el('span', { className: 'badge badge-slate', text: domainText })
      );
      if (formatText && formatText.toLowerCase() !== domainText.toLowerCase()) {
        badges.appendChild(el('span', { className: 'badge badge-slate', text: formatText }));
      }

      var hlObj = entry.id ? ENTRY_HIGHLIGHTS[entry.id] : null;
      var hlText = hlObj ? (state.lang === 'en' ? hlObj.en : hlObj.zh) : '';
      var skillTagsRow = el('div', { className: 'catalog-skill-row' });
      if (hlText) {
        skillTagsRow.appendChild(el('span', { className: 'skill-highlight tabular-nums', text: '⚡ ' + hlText }));
      }
      if (Array.isArray(entry.tags)) {
        entry.tags.slice(0, hlText ? 2 : 3).forEach(function (tg) {
          skillTagsRow.appendChild(el('span', { className: 'skill-chip', text: '#' + tg }));
        });
      }

      var summaryText = state.lang === 'en' ? (entry.summary_en || entry.summary_zh || '') : (entry.summary_zh || entry.summary_en || '');
      var summary = el('p', { className: 'catalog-summary', text: summaryText });

      var cmdStrip = null;
      if (entry.deploy_cmd) {
        var cmdCopyBtn = el('button', {
          className: 'card-cmd-copy',
          type: 'button',
          'aria-label': t('catalog_copy_deploy') + ': ' + (entry.name || ''),
          text: t('card_copy_short'),
          onClick: function () {
            copyText(entry.deploy_cmd, cmdCopyBtn, t('copied_deploy_toast'));
          }
        });
        cmdStrip = el('div', { className: 'card-cmd-bar' },
          el('code', { className: 'card-cmd-code', title: entry.deploy_cmd, text: '$ ' + entry.deploy_cmd }),
          cmdCopyBtn
        );
      }

      var telemetry = el('div', { className: 'catalog-telemetry tabular-nums' },
        el('span', { className: 'telemetry-stars', title: formatInt(entry.stars) + ' GitHub Stars', text: '★ ' + formatCompactStars(entry.stars) }),
        showLanguageText ? el('span', { text: entry.language }) : null,
        entry.license ? el('span', { text: entry.license }) : null,
        entry.verified_commit ? el('span', { text: '@' + String(entry.verified_commit).slice(0, 7) }) : null,
        (entry.runtime_caveat || entry.static_lookup_note) ? el('span', { className: 'caveat-dot', text: '· ' + t('card_has_caveat') }) : null
      );

      var detailBtn = el('button', {
        className: 'catalog-detail-btn',
        type: 'button',
        'aria-haspopup': 'dialog',
        text: t('card_detail_btn'),
        onClick: function () {
          openModelCardDrawer(entry, detailBtn);
        }
      });

      var actions = el('div', { className: 'catalog-actions' });
      if (entryUrl) {
        actions.appendChild(el('a', {
          className: 'catalog-action-link',
          href: entryUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
          text: t('catalog_artifact_link') + ' ↗'
        }));
      }
      actions.appendChild(detailBtn);

      var item = el('article', {
        className: 'catalog-item' + ((hasLeadCard && idx === 0) ? ' is-lead-card' : ''),
        'data-entry-id': entry.id || ''
      },
        head,
        badges,
        skillTagsRow.childNodes.length > 0 ? skillTagsRow : null,
        summary,
        cmdStrip,
        el('div', { className: 'catalog-card-foot' }, telemetry, actions)
      );

      dom.catalogList.appendChild(item);
    });
  }

  /* Disqualified Firewall & Drawer */
  function buildFirewallItem(item, isFeatured) {
    var reason = state.lang === 'en' ? (item.reason_en || item.reason_zh || '') : (item.reason_zh || item.reason_en || '');
    return el('article', { className: 'firewall-item' + (isFeatured ? ' is-featured' : '') },
      el('div', { className: 'firewall-meta' },
        el('span', { className: 'badge badge-amber', text: t('firewall_excluded_badge') }),
        item.category ? el('span', { className: 'firewall-category', text: item.category }) : null
      ),
      el('h3', { className: 'firewall-examples', text: item.examples || item.id || '' }),
      el('p', { className: 'firewall-reason', text: reason })
    );
  }

  function renderFirewall() {
    if (!dom.firewallList) {
      return;
    }
    clearNode(dom.firewallList);
    if (dom.firewallDrawerList) {
      clearNode(dom.firewallDrawerList);
    }

    if (state.loadError || !state.disqualified || !Array.isArray(state.disqualified.items)) {
      dom.firewallList.appendChild(el('p', { className: 'fallback-text', text: t('firewall_unavailable') }));
      return;
    }

    var items = state.disqualified.items;
    var isOdd = items.length % 2 === 1;
    items.forEach(function (item, idx) {
      dom.firewallList.appendChild(buildFirewallItem(item, isOdd && idx === 0));
      if (dom.firewallDrawerList) {
        dom.firewallDrawerList.appendChild(buildFirewallItem(item, false));
      }
    });
  }

  function openFirewallDrawer() {
    if (!dom.firewallDrawer) {
      return;
    }
    state.lastDrawerTrigger = document.activeElement;
    if (typeof dom.firewallDrawer.showModal === 'function') {
      if (!dom.firewallDrawer.open) {
        dom.firewallDrawer.showModal();
      }
    } else {
      dom.firewallDrawer.setAttribute('open', '');
    }
    if (dom.closeFirewallDrawer) {
      dom.closeFirewallDrawer.focus();
    }
  }

  function closeFirewallDrawer() {
    if (!dom.firewallDrawer) {
      return;
    }
    if (typeof dom.firewallDrawer.close === 'function' && dom.firewallDrawer.open) {
      dom.firewallDrawer.close();
    } else {
      dom.firewallDrawer.removeAttribute('open');
      restoreDrawerFocus();
    }
  }

  function restoreDrawerFocus() {
    var target = state.lastDrawerTrigger;
    state.lastDrawerTrigger = null;
    if (target && typeof target.focus === 'function') {
      try {
        target.focus({ preventScroll: true });
      } catch (err) {
        target.focus();
      }
    }
  }

  function renderAllDynamic() {
    renderDataSourceBanner();
    renderKPIs();
    renderArenaMeta();
    renderArenaTabs();
    renderArenaPanel();
    syncRoiInputsFromState();
    renderROI();
    populateFormatOptions();
    renderDomainMatrix();
    renderBenchmarkBar();
    renderCollectionShelf();
    syncFilterButtons();
    renderCatalog();
    renderFirewall();
    renderFooterMeta();
  }

  /* Event Wiring */
  function bindEvents() {
    if (dom.langZh) {
      dom.langZh.addEventListener('click', function () {
        setLanguage('zh');
      });
    }
    if (dom.langEn) {
      dom.langEn.addEventListener('click', function () {
        setLanguage('en');
      });
    }

    if (dom.themeToggle) {
      dom.themeToggle.addEventListener('click', function () {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        storageSet('zth-theme', state.theme);
        syncThemeUI();
      });
    }

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onSchemeChange = function (e) {
        var explicit = storageGet('zth-theme');
        if (explicit !== 'light' && explicit !== 'dark') {
          state.theme = e.matches ? 'dark' : 'light';
          syncThemeUI();
        }
      };
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', onSchemeChange);
      }
    }

    // Quickstart 1-click copy
    if (dom.copyQuickstart && dom.quickstartCmd) {
      dom.copyQuickstart.addEventListener('click', function () {
        copyText(dom.quickstartCmd.textContent.trim(), dom.copyQuickstart, t('copied_toast'));
      });
    }

    // Search & keyboard shortcuts
    if (dom.searchInput) {
      dom.searchInput.addEventListener('input', function () {
        state.filters.search = dom.searchInput.value;
        if (dom.searchClear) {
          dom.searchClear.hidden = dom.searchInput.value.length === 0;
        }
        renderCatalog();
      });

      dom.searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          if (dom.searchInput.value.length > 0) {
            e.preventDefault();
            dom.searchInput.value = '';
            state.filters.search = '';
            if (dom.searchClear) {
              dom.searchClear.hidden = true;
            }
            renderCatalog();
          } else {
            dom.searchInput.blur();
          }
        }
      });
    }

    if (dom.searchClear && dom.searchInput) {
      dom.searchClear.addEventListener('click', function () {
        dom.searchInput.value = '';
        state.filters.search = '';
        dom.searchClear.hidden = true;
        renderCatalog();
        dom.searchInput.focus();
      });
    }

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && String(e.key).toLowerCase() === 'k') {
        if (dom.searchInput) {
          e.preventDefault();
          dom.searchInput.focus();
          dom.searchInput.select();
        }
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        var active = document.activeElement;
        var tag = active ? active.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (active && active.isContentEditable)) {
          return;
        }
        if ((dom.firewallDrawer && dom.firewallDrawer.open) || (dom.modelCardDrawer && dom.modelCardDrawer.open)) {
          return;
        }
        if (dom.searchInput) {
          e.preventDefault();
          dom.searchInput.focus();
          dom.searchInput.select();
        }
      }
    });

    // Arena tab arrow navigation
    if (dom.arenaTabs) {
      dom.arenaTabs.addEventListener('keydown', function (e) {
        var total = getArenaTabCount();
        if (total === 0) {
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          selectArenaTab(state.activeArenaTab + 1, true);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          selectArenaTab(state.activeArenaTab - 1, true);
        } else if (e.key === 'Home') {
          e.preventDefault();
          selectArenaTab(0, true);
        } else if (e.key === 'End') {
          e.preventDefault();
          selectArenaTab(total - 1, true);
        }
      });
    }

    // ROI presets
    if (dom.roiPresets) {
      dom.roiPresets.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-preset]') : null;
        if (!btn) {
          return;
        }
        var preset = btn.getAttribute('data-preset');
        if (preset === 'arena') {
          applyArenaToRoi(false);
          return;
        }
        var cfg = ROI_PRESETS[preset];
        if (cfg) {
          state.roi.dailyCalls = cfg.dailyCalls;
          state.roi.tokens = cfg.tokens;
          state.roi.price = cfg.price;
          state.roi.compile = cfg.compile;
          state.activePreset = preset;
          syncRoiInputsFromState();
          renderROI();
        }
      });
    }

    // ROI two-way bindings
    if (dom.roiCallsRange) {
      dom.roiCallsRange.addEventListener('input', function () {
        state.roi.dailyCalls = sliderToCalls(dom.roiCallsRange.value);
        if (dom.roiCalls) {
          dom.roiCalls.value = String(state.roi.dailyCalls);
        }
        state.activePreset = null;
        syncPresetButtons();
        renderROI();
      });
    }
    if (dom.roiCalls) {
      dom.roiCalls.addEventListener('input', function () {
        var raw = Number(dom.roiCalls.value);
        if (isFiniteNum(raw) && raw > 0) {
          state.roi.dailyCalls = clamp(raw, ROI_LIMITS.callsMin, ROI_LIMITS.callsMax);
          if (dom.roiCallsRange) {
            dom.roiCallsRange.value = String(callsToSlider(state.roi.dailyCalls));
          }
          state.activePreset = null;
          syncPresetButtons();
          renderROI();
        }
      });
      dom.roiCalls.addEventListener('change', function () {
        var raw = Number(dom.roiCalls.value);
        state.roi.dailyCalls = isFiniteNum(raw) ? clamp(Math.round(raw), ROI_LIMITS.callsMin, ROI_LIMITS.callsMax) : ROI_PRESETS.startup.dailyCalls;
        syncRoiInputsFromState();
        renderROI();
      });
    }

    function bindLinearPair(numEl, rangeEl, key, min, max, decimals) {
      if (rangeEl) {
        rangeEl.addEventListener('input', function () {
          var v = clamp(Number(rangeEl.value) || min, min, max);
          state.roi[key] = v;
          if (numEl) {
            numEl.value = decimals > 0 ? v.toFixed(decimals) : String(Math.round(v));
          }
          state.activePreset = null;
          syncPresetButtons();
          renderROI();
        });
      }
      if (numEl) {
        numEl.addEventListener('input', function () {
          var raw = Number(numEl.value);
          if (isFiniteNum(raw) && raw >= 0) {
            state.roi[key] = clamp(raw, min, max);
            if (rangeEl) {
              rangeEl.value = String(state.roi[key]);
            }
            state.activePreset = null;
            syncPresetButtons();
            renderROI();
          }
        });
        numEl.addEventListener('change', function () {
          var raw = Number(numEl.value);
          state.roi[key] = isFiniteNum(raw) ? clamp(raw, min, max) : ROI_PRESETS.startup[key];
          syncRoiInputsFromState();
          renderROI();
        });
      }
    }

    bindLinearPair(dom.roiTokens, dom.roiTokensRange, 'tokens', ROI_LIMITS.tokensMin, ROI_LIMITS.tokensMax, 0);
    bindLinearPair(dom.roiPrice, dom.roiPriceRange, 'price', ROI_LIMITS.priceMin, ROI_LIMITS.priceMax, 2);
    bindLinearPair(dom.roiCompile, dom.roiCompileRange, 'compile', ROI_LIMITS.compileMin, ROI_LIMITS.compileMax, 2);

    // Catalog filters
    if (dom.filterEra) {
      dom.filterEra.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-era]') : null;
        if (!btn) {
          return;
        }
        state.filters.era = btn.getAttribute('data-era') || 'all';
        syncFilterButtons();
        renderCatalog();
      });
    }
    if (dom.filterTier) {
      dom.filterTier.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-tier]') : null;
        if (!btn) {
          return;
        }
        state.filters.tier = btn.getAttribute('data-tier') || 'all';
        syncFilterButtons();
        renderCatalog();
      });
    }
    if (dom.filterVerify) {
      dom.filterVerify.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-verify]') : null;
        if (!btn) {
          return;
        }
        state.filters.verify = btn.getAttribute('data-verify') || 'all';
        syncFilterButtons();
        renderCatalog();
      });
    }
    if (dom.filterFormat) {
      dom.filterFormat.addEventListener('change', function () {
        state.filters.format = dom.filterFormat.value || 'all';
        renderCatalog();
      });
    }
    if (dom.filterSort) {
      dom.filterSort.addEventListener('change', function () {
        state.filters.sort = dom.filterSort.value || 'stars';
        renderCatalog();
      });
    }
    if (dom.filtersReset) {
      dom.filtersReset.addEventListener('click', function () {
        state.filters.search = '';
        state.filters.era = 'all';
        state.filters.domain = 'all';
        state.filters.benchmark = 'all';
        state.filters.savedOnly = false;
        state.filters.tier = 'all';
        state.filters.verify = 'all';
        state.filters.format = 'all';
        if (dom.searchInput) {
          dom.searchInput.value = '';
        }
        renderDomainMatrix();
        renderBenchmarkBar();
        renderCollectionShelf();
        syncFilterButtons();
        renderCatalog();
      });
    }

    // View mode switcher (Matrix vs List)
    if (dom.viewMatrix) {
      dom.viewMatrix.addEventListener('click', function () {
        state.viewMode = 'matrix';
        storageSet('codemodels-view', 'matrix');
        syncViewModeUI();
        renderCatalog();
      });
    }
    if (dom.viewList) {
      dom.viewList.addEventListener('click', function () {
        state.viewMode = 'list';
        storageSet('codemodels-view', 'list');
        syncViewModeUI();
        renderCatalog();
      });
    }

    // Collection shelf & starter packs
    if (dom.filterSavedToggle) {
      dom.filterSavedToggle.addEventListener('click', function () {
        state.filters.savedOnly = !state.filters.savedOnly;
        renderCollectionShelf();
        renderCatalog();
      });
    }
    if (dom.collectionPacks) {
      dom.collectionPacks.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-pack]') : null;
        if (!btn) {
          return;
        }
        addStarterPack(btn.getAttribute('data-pack'));
      });
    }
    if (dom.copyCollectionScript) {
      dom.copyCollectionScript.addEventListener('click', function () {
        var saved = getSavedEntries();
        if (!saved.length) {
          return;
        }
        var scriptText = buildCollectionScript(saved);
        copyText(scriptText, dom.copyCollectionScript, t('collection_copied_toast').replace('{count}', String(saved.length)));
      });
    }
    if (dom.exportCollectionJson) {
      dom.exportCollectionJson.addEventListener('click', exportCollectionJson);
    }
    if (dom.clearCollection) {
      dom.clearCollection.addEventListener('click', function () {
        state.savedIds = [];
        state.filters.savedOnly = false;
        persistSavedIds();
        renderCollectionShelf();
        renderCatalog();
        showToast(t('collection_cleared_toast'));
      });
    }

    // Model Card drawer
    if (dom.closeModelDrawer) {
      dom.closeModelDrawer.addEventListener('click', closeModelCardDrawer);
    }
    if (dom.modelDrawerBookmark) {
      dom.modelDrawerBookmark.addEventListener('click', function () {
        if (!state.catalog || !Array.isArray(state.catalog.entries) || !state.activeModelId) {
          return;
        }
        for (var i = 0; i < state.catalog.entries.length; i += 1) {
          if (state.catalog.entries[i].id === state.activeModelId) {
            toggleSavedEntry(state.catalog.entries[i]);
            break;
          }
        }
      });
    }
    if (dom.modelCardDrawer) {
      dom.modelCardDrawer.addEventListener('click', function (e) {
        if (e.target === dom.modelCardDrawer) {
          var rect = dom.modelCardDrawer.getBoundingClientRect();
          var outside = e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
          if (outside) {
            closeModelCardDrawer();
          }
        }
      });
      dom.modelCardDrawer.addEventListener('close', restoreModelDrawerFocus);
    }

    // Firewall drawer
    if (dom.openFirewallDrawer) {
      dom.openFirewallDrawer.addEventListener('click', openFirewallDrawer);
    }
    if (dom.closeFirewallDrawer) {
      dom.closeFirewallDrawer.addEventListener('click', closeFirewallDrawer);
    }
    if (dom.firewallDrawer) {
      dom.firewallDrawer.addEventListener('click', function (e) {
        if (e.target === dom.firewallDrawer) {
          var rect = dom.firewallDrawer.getBoundingClientRect();
          var outside = e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
          if (outside) {
            closeFirewallDrawer();
          }
        }
      });
      dom.firewallDrawer.addEventListener('close', restoreDrawerFocus);
    }
  }

  /* Active Sidebar Scroll Highlight */
  function setupScrollSpy() {
    var navLinks = document.querySelectorAll('.sidebar-nav .nav-link[data-nav]');
    if (!navLinks.length || typeof IntersectionObserver !== 'function') {
      return;
    }

    function setActiveNav(sectionId) {
      for (var i = 0; i < navLinks.length; i += 1) {
        var link = navLinks[i];
        var active = link.getAttribute('data-nav') === sectionId;
        link.classList.toggle('is-active', active);
        if (active) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      }
    }

    var ratios = {};
    var sectionIds = ['overview', 'arena', 'roi', 'catalog', 'firewall'];
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        ratios[entry.target.id] = entry.isIntersecting ? entry.intersectionRatio : 0;
      });
      var bestId = null;
      var bestRatio = 0;
      sectionIds.forEach(function (id) {
        if ((ratios[id] || 0) > bestRatio) {
          bestRatio = ratios[id];
          bestId = id;
        }
      });
      if (bestId) {
        setActiveNav(bestId);
      }
    }, {
      rootMargin: '-10% 0px -55% 0px',
      threshold: [0, 0.15, 0.35, 0.6, 1]
    });

    sectionIds.forEach(function (id) {
      var section = $(id);
      if (section) {
        observer.observe(section);
      }
    });

    for (var j = 0; j < navLinks.length; j += 1) {
      navLinks[j].addEventListener('click', function () {
        var targetId = this.getAttribute('data-nav');
        if (targetId) {
          setActiveNav(targetId);
        }
      });
    }
  }

  function cacheDom() {
    dom.sidebar = $('sidebar');
    dom.langToggle = $('lang-toggle');
    dom.langZh = $('lang-zh');
    dom.langEn = $('lang-en');
    dom.themeToggle = $('theme-toggle');
    dom.searchInput = $('catalog-search');
    dom.searchClear = $('search-clear');
    dom.dataSourceBanner = $('data-source-banner');
    dom.dataSourceBannerText = $('data-source-banner-text');
    dom.heroSubtitle = $('hero-subtitle');
    dom.heroTagline = $('hero-tagline');
    dom.statRepos = $('stat-repos');
    dom.statTokens = $('stat-tokens');
    dom.statSpeedup = $('stat-speedup');
    dom.statRss = $('stat-rss');
    dom.quickstartCmd = $('quickstart-cmd');
    dom.copyQuickstart = $('copy-quickstart');
    dom.openFirewallDrawer = $('open-firewall-drawer');
    dom.arenaMeta = $('arena-meta');
    dom.arenaTabs = $('arena-tabs');
    dom.arenaPanel = $('arena-panel');
    dom.arenaPybotPanel = $('arena-pybot-panel');
    dom.roiSection = $('roi');
    dom.roiPresets = $('roi-presets');
    dom.roiCalls = $('roi-daily-calls');
    dom.roiCallsRange = $('roi-daily-calls-range');
    dom.roiTokens = $('roi-tokens');
    dom.roiTokensRange = $('roi-tokens-range');
    dom.roiPrice = $('roi-price');
    dom.roiPriceRange = $('roi-price-range');
    dom.roiCompile = $('roi-compile');
    dom.roiCompileRange = $('roi-compile-range');
    dom.roiBreakevenCalls = $('roi-breakeven-calls');
    dom.roiBreakevenTime = $('roi-breakeven-time');
    dom.roiAnnualSavings = $('roi-annual-savings');
    dom.roiAnnualTokens = $('roi-annual-tokens');
    dom.roiCompareBars = $('roi-compare-bars');
    dom.roiFormulaNote = $('roi-formula-note');
    dom.filterEra = $('filter-era');
    dom.filterTier = $('filter-tier');
    dom.filterVerify = $('filter-verify');
    dom.filterFormat = $('filter-format');
    dom.filterSort = $('filter-sort');
    dom.viewMatrix = $('view-matrix');
    dom.viewList = $('view-list');
    dom.domainMatrix = $('domain-matrix');
    dom.benchmarkBar = $('benchmark-bar');
    dom.filterSavedToggle = $('filter-saved-toggle');
    dom.savedStarGlyph = $('saved-star-glyph');
    dom.savedCountBadge = $('saved-count-badge');
    dom.collectionPacks = $('collection-packs');
    dom.collectionActions = $('collection-actions');
    dom.copyCollectionScript = $('copy-collection-script');
    dom.exportCollectionJson = $('export-collection-json');
    dom.clearCollection = $('clear-collection');
    dom.catalogStatus = $('catalog-status');
    dom.filtersReset = $('filters-reset');
    dom.catalogError = $('catalog-error');
    dom.catalogEmpty = $('catalog-empty');
    dom.catalogEmptyTitle = $('catalog-empty-title');
    dom.catalogEmptyBody = $('catalog-empty-body');
    dom.catalogList = $('catalog-list');
    dom.firewallList = $('firewall-list');
    dom.firewallDrawer = $('firewall-drawer');
    dom.closeFirewallDrawer = $('close-firewall-drawer');
    dom.firewallDrawerList = $('firewall-drawer-list');
    dom.modelCardDrawer = $('model-card-drawer');
    dom.modelDrawerAvatar = $('model-drawer-avatar');
    dom.modelDrawerSlug = $('model-drawer-slug');
    dom.modelDrawerTitle = $('model-drawer-title');
    dom.modelDrawerBookmark = $('model-drawer-bookmark');
    dom.closeModelDrawer = $('close-model-drawer');
    dom.modelDrawerBody = $('model-drawer-body');
    dom.footerMeta = $('footer-meta');
    dom.toast = $('toast');
  }

  function init() {
    cacheDom();
    state.lang = resolveInitialLang();
    state.theme = resolveInitialTheme();
    state.viewMode = resolveInitialViewMode();
    state.savedIds = resolveInitialSavedIds();

    applyI18n();
    syncRoiInputsFromState();
    renderROI();
    bindEvents();
    setupScrollSpy();

    loadAllData().then(function () {
      renderAllDynamic();
    }).catch(function () {
      state.loadError = true;
      renderAllDynamic();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
