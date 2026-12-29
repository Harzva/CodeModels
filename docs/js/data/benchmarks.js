/* CodeModels v3 — Cross-Domain Public Benchmark Leaderboard & Arena Summary
 * Strictly grounded in catalog.json, m1max_receipt.json, and audited public comparisons.
 * Honestly documents both Pure-Code wins and NN-wins / cold-start limits.
 */

import { getModels, getReceipt } from './models.js';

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

export const CROSS_DOMAIN_LEADERBOARD = deepFreeze([
  // 1. Face & Vision Classification / Vectorization
  {
    id: 'imagenet-1k',
    domain_id: 'face_visual',
    domain_zh: '人脸与视觉图像',
    domain_en: 'Face & Vision Code',
    bench_group: 'imagenet_cifar',
    benchmark_zh: 'ImageNet-1K',
    benchmark_en: 'ImageNet-1K',
    metric_zh: 'Top-1 / Top-5 准确率',
    metric_en: 'Top-1 / Top-5 Accuracy',
    pure_code_score: '66.0% Top-1 / 83.9% Top-5 (237 LOC Fisher+Ridge)',
    neural_baseline: 'AlexNet (outperformed; closed-form ridge table 62.18 MiB)',
    verdict: 'pure_wins',
    verdict_zh: '纯代码胜出',
    verdict_en: 'Pure-Code Wins',
    model_ids: ['beating-neural-nets-imagenet-go'],
    is_honest_limit: false,
    note_zh: '闭式岭回归线性权重经 solve() 求解，零神经网络层、零梯度下降。',
    note_en: 'Closed-form ridge weights solved analytically via linear algebra; zero neural layers or gradient descent.',
  },
  {
    id: 'cifar-100',
    domain_id: 'face_visual',
    domain_zh: '人脸与视觉图像',
    domain_en: 'Face & Vision Code',
    bench_group: 'imagenet_cifar',
    benchmark_zh: 'CIFAR-100',
    benchmark_en: 'CIFAR-100',
    metric_zh: '测试集准确率',
    metric_en: 'Test Accuracy',
    pure_code_score: '72.07% (1.62 MB C rules + vote table)',
    neural_baseline: 'ResNet-20: 69.06% · ResNet-164: 75.67%',
    verdict: 'pure_wins',
    verdict_zh: '超 ResNet-20',
    verdict_en: 'Beats ResNet-20',
    model_ids: ['beating-neural-nets-cifar100'],
    is_honest_limit: false,
    note_zh: '零第三方导入；准确率介于 ResNet-20 与 ResNet-164 之间，另有 758 B–69 KB 极简版。',
    note_en: 'Zero external imports; sits between ResNet-20 (69.06%) and ResNet-164 (75.67%).',
  },
  {
    id: '300w-landmarks',
    domain_id: 'face_visual',
    domain_zh: '人脸与视觉图像',
    domain_en: 'Face & Vision Code',
    bench_group: 'face_svg',
    benchmark_zh: '300-W 人脸 68 关键点 / SVG',
    benchmark_en: '300-W 68-pt Landmarks / Vector SVG',
    metric_zh: '单核 CPU 延迟 / 矢量保真',
    metric_en: 'Single-Core CPU Latency / Vector Output',
    pure_code_score: '~1 ms CPU (HOG + shallow regression trees); LIVE Bezier SVG',
    neural_baseline: 'CNN landmark / raster diffusion decoders',
    verdict: 'pure_wins',
    verdict_zh: '零权重优势',
    verdict_en: 'Edge / Zero-Weight Win',
    model_ids: ['dlib-face-trees', 'makehuman-parametric-face', 'live-svg-vectorization', 'pictor-visual-program'],
    is_honest_limit: false,
    note_zh: '极低延迟、任意分辨率可编辑 SVG，适合端侧几何对齐；极端姿态与遮挡仍逊于大模型视觉骨干。',
    note_en: 'Ultra-low CPU latency and infinitely sharp editable SVG; extreme poses still favor deep vision backbones.',
  },

  // 2. Chat & Explicit Rules
  {
    id: 'smoltalkbench',
    domain_id: 'chat_rules',
    domain_zh: '对话与显式规则',
    domain_en: 'Chat & Explicit Rules',
    bench_group: 'smoltalk',
    benchmark_zh: 'SmolTalkBench',
    benchmark_en: 'SmolTalkBench',
    metric_zh: '对话胜率 / 冷启动 / 单轮 P50',
    metric_en: 'Win Rate / Cold Start / Turn P50',
    pure_code_score: '26% win rate · 12.53s cold start · 624.03 ms/turn · 167.33 MiB RSS',
    neural_baseline: 'SmolLM-360M-Instruct (~26% win rate parity)',
    verdict: 'tie',
    verdict_zh: '胜率追平（冷启动重）',
    verdict_en: 'Tie (12.53s Cold Start)',
    model_ids: ['pybot'],
    is_honest_limit: true,
    note_zh: '诚实短板：586,266 行纯标准库代码（530 文件）撞上加载体积墙，冷启动 P50 达 12,533.57 ms（热导入 8,822.56 ms）。',
    note_en: 'Honest limit: 586,266 non-blank LOC across 530 files hits a startup wall (12,533.57 ms cold start P50, 8,822.56 ms warm import).',
  },

  // 3. Games & Arcade
  {
    id: 'atari-104',
    domain_id: 'games_arcade',
    domain_zh: '博弈与街机游戏',
    domain_en: 'Games & Arcade',
    bench_group: 'atari_go',
    benchmark_zh: 'Atari-104（蒙特祖玛的复仇）',
    benchmark_en: "Atari-104 (Montezuma's Revenge)",
    metric_zh: '纯代码游戏得分',
    metric_en: 'Game Score (0 Weights)',
    pure_code_score: '389K–414K (upstream-reported; 104 pure-Python heuristic scripts)',
    neural_baseline: 'Deep RL checkpoints (requires neural inference)',
    verdict: 'pure_wins',
    verdict_zh: '纯代码胜出',
    verdict_en: 'Pure-Code Wins',
    model_ids: ['envpool-atari-heuristics'],
    is_honest_limit: false,
    note_zh: '仅计 envpool/atari/_*.py 纯 Python 策略脚本，不含 C++ EnvPool 仿真器本体；389K–414K 为上游报道得分，非本机 M1 Max 实测。',
    note_en: 'Counts only standalone envpool/atari/_*.py Python policies, excluding the C++ EnvPool simulator engine. 389K–414K is an upstream-reported score, not locally benchmarked on M1 Max.',
  },
  {
    id: 'go-19x19',
    domain_id: 'games_arcade',
    domain_zh: '博弈与街机游戏',
    domain_en: 'Games & Arcade',
    bench_group: 'atari_go',
    benchmark_zh: '19×19 围棋（vs Pachi 500）',
    benchmark_en: '19×19 Go (vs Pachi 500)',
    metric_zh: '对弈胜率',
    metric_en: 'Win Rate',
    pure_code_score: '75.0% win rate vs Pachi 500 (upstream-reported; ~2,000 LOC C++ + 34.86 MiB policy.bin)',
    neural_baseline: 'Pachi 500 baseline (traditional MCTS benchmark)',
    verdict: 'pure_wins',
    verdict_zh: '胜传统基准',
    verdict_en: 'Beats Pachi 500',
    model_ids: ['beating-neural-nets-imagenet-go'],
    is_honest_limit: false,
    note_zh: 'policy.bin（34.86 MiB）见 catalog.json；75.0% 胜率、Pachi 500 与约 2,000 行 C++ 为上游仓库报道（非本机实测），且仍弱于 KataGo 等重型深度强化学习围棋引擎。',
    note_en: 'policy.bin (34.86 MiB) is pinned in catalog.json; 75.0% vs Pachi 500 and ~2,000 LOC C++ are upstream-reported (not locally benchmarked) and remain below heavyweight neural Go engines like KataGo.',
  },

  // 4. Control & Robotics
  {
    id: 'cartpole-v1',
    domain_id: 'control_robotics',
    domain_zh: '机器人与连续控制',
    domain_en: 'Control & Robotics',
    bench_group: 'mujoco_gym',
    benchmark_zh: 'CartPole-v1（100 种子 · M1 Max）',
    benchmark_en: 'CartPole-v1 (100 Seeds · M1 Max)',
    metric_zh: '存活步数 / 延迟 P50 / RSS',
    metric_en: 'Steps / Latency P50 / RSS',
    pure_code_score: '500.0/500 (100%) · 0.3151 µs · 9.89 MiB (42 LOC)',
    neural_baseline: 'PyTorch CPU MLP: 500.0/500 · 17.25 µs · 207.62 MiB (MPS 370.0 µs)',
    verdict: 'pure_wins',
    verdict_zh: '纯代码快 54.7×',
    verdict_en: '54.7× Faster (Tie Quality)',
    model_ids: ['pi-prl', 'pirl', 'interpreter-py'],
    is_honest_limit: false,
    note_zh: 'M1 Max 同机隔离实测：RSS 仅为 PyTorch CPU 的 1/21；参考离线编译成本 $0.08（4,302 次回本）。',
    note_en: 'Isolated M1 Max receipt: 1/21st of PyTorch CPU RSS; $0.08 reference compile budget (4,302 calls break-even).',
  },
  {
    id: 'lafan1-unitree-g1',
    domain_id: 'control_robotics',
    domain_zh: '机器人与连续控制',
    domain_en: 'Control & Robotics',
    bench_group: 'mujoco_gym',
    benchmark_zh: 'LAFAN1 → 宇树 G1 人形重定向',
    benchmark_en: 'LAFAN1 → Unitree G1 Retargeting',
    metric_zh: '单核 FPS / 足部滑移改善',
    metric_en: 'Single-Thread FPS / Foot Skating',
    pure_code_score: '~380 FPS (2.62 ms/frame, 14–21× less skating, 867 LOC)',
    neural_baseline: 'Sage Retarget baseline',
    verdict: 'pure_wins',
    verdict_zh: '纯代码胜出',
    verdict_en: 'Pure-Code Wins',
    model_ids: ['agent-humanoid-retargeter'],
    is_honest_limit: false,
    note_zh: '边界说明：未见舞蹈/武术动作零样本外推存在 1.9%–5.8% 手臂自碰撞。',
    note_en: 'Caveat: zero-shot OOD dance/martial-arts clips show 1.9%–5.8% arm self-collision.',
  },

  // 5. Combinatorial Optimization & Planning
  {
    id: 'orlib-bin-packing',
    domain_id: 'combinatorial_or',
    domain_zh: '组合优化与规划',
    domain_en: 'Combinatorial & Planning',
    bench_group: 'binpack_or',
    benchmark_zh: 'OR-Lib 在线装箱（Weibull-5k · M1 Max）',
    benchmark_en: 'OR-Lib Online Bin Packing (Weibull-5k · M1 Max)',
    metric_zh: '超箱率 / 延迟 P50 / RSS',
    metric_en: 'Excess Bins / Latency P50 / RSS',
    pure_code_score: '3.30% excess · 0.2611 µs · 9.95 MiB (44 LOC)',
    neural_baseline: 'PyTorch CPU / Best-Fit: 4.41% · 16.958 µs · 207.47 MiB (First-Fit 4.94%)',
    verdict: 'pure_wins',
    verdict_zh: '纯代码快 64.9×',
    verdict_en: '64.9× Faster & Better',
    model_ids: ['funsearch', 'openevolve', 'shinkaevolve', 'eoh', 'reevo'],
    is_honest_limit: false,
    note_zh: 'M1 Max 同机隔离实测质量延迟双优；参考离线编译预算 $0.18（5,406 次调用回本）。',
    note_en: 'Wins on both excess bins and latency in isolated M1 Max receipt; $0.18 reference compile budget (5,406 calls break-even).',
  },
  {
    id: 'minigrid-sokoban',
    domain_id: 'combinatorial_or',
    domain_zh: '组合优化与规划',
    domain_en: 'Combinatorial & Planning',
    bench_group: 'world_minigrid',
    benchmark_zh: 'MiniGrid / Sokoban 世界模型规划',
    benchmark_en: 'MiniGrid / Sokoban World Planning',
    metric_zh: '可执行代码转移与规划',
    metric_en: 'Executable Transition & Planning',
    pure_code_score: 'Frozen Python/ASP world code + BFS/MCTS (0 runtime tokens)',
    neural_baseline: 'Learned latent neural world models',
    verdict: 'tie',
    verdict_zh: '冻结期零 Token',
    verdict_en: '0-Token When Frozen',
    model_ids: ['worldcoder', 'poe-world', 'autocompile'],
    is_honest_limit: true,
    note_zh: '限定口径：仅冻结世界模型与规划阶段零 Token，遇到未知状态触发在线修模时仍需调用 LLM。',
    note_en: 'Scope note: 0 tokens only when frozen; online world-model repair on novel transitions still calls an LLM.',
  },

  // 6. Open Math & Extremal Bounds
  {
    id: 'cap-set-math-bounds',
    domain_id: 'math_bounds',
    domain_zh: '开放数学与极值界',
    domain_en: 'Open Math & Extremal Bounds',
    bench_group: 'math_bounds',
    benchmark_zh: 'Cap-Set / 接吻数 / 圆堆积',
    benchmark_en: 'Cap-Set / Kissing Number / Circle Packing',
    metric_zh: '可验证构造最优界',
    metric_en: 'Verified Extremal Construction',
    pure_code_score: 'Cap-Set n=8 size 512; AlphaEvolve new SOTA verified bounds',
    neural_baseline: 'Pure neural approximations (no exact proof certificate)',
    verdict: 'pure_wins',
    verdict_zh: '纯代码胜出',
    verdict_en: 'Pure-Code Wins',
    model_ids: ['funsearch', 'alphaevolve-results', 'thetaevolve'],
    is_honest_limit: false,
    note_zh: '输出可直接通过确定性 Python 脚本校验，无近似误差与幻觉。',
    note_en: 'Outputs are exact constructions verifiable deterministically in Python with zero hallucination.',
  },

  // 7. Systems & Low-Level Algorithms
  {
    id: 'llvm-sort-bbob',
    domain_id: 'systems_algo',
    domain_zh: '系统与底层算法',
    domain_en: 'Systems & Low-Level Algos',
    bench_group: 'llvm_bbob',
    benchmark_zh: 'LLVM Sort / BBOB 算法',
    benchmark_en: 'LLVM Sort / BBOB Algorithms',
    metric_zh: '指令数 / 无分支确定性',
    metric_en: 'Instruction Count / Branchless',
    pure_code_score: 'Sort3AlphaDev: 17 instr … Sort8AlphaDev: 91 instr (branchless x86-64)',
    neural_baseline: 'Prior handcrafted libc++ sorting routines',
    verdict: 'pure_wins',
    verdict_zh: '纯代码胜出',
    verdict_en: 'Pure-Code Wins',
    model_ids: ['alphadev', 'llamea', 'evolution-kernel'],
    is_honest_limit: false,
    note_zh: '零运行期神经网络，直接导出可并入标准库的确定性汇编或元启发式源码。',
    note_en: 'Zero runtime weights; emits branchless assembly or auditable metaheuristic code ready for production.',
  },

  // 8. Symbolic Science & Tabular
  {
    id: 'feynman-i2916',
    domain_id: 'symbolic_eq',
    domain_zh: '符号回归与表格建模',
    domain_en: 'Symbolic Science & Tabular',
    bench_group: 'srbench_feynman',
    benchmark_zh: 'AI Feynman I.29.16（10,000 点 · M1 Max）',
    benchmark_en: 'AI Feynman I.29.16 (10,000 pts · M1 Max)',
    metric_zh: 'R² / MSE / 延迟 P50 / RSS',
    metric_en: 'R² / MSE / Latency P50 / RSS',
    pure_code_score: 'R²=1.000000 (MSE=0.00e+00) · 0.4785 µs · 10.03 MiB (35 LOC)',
    neural_baseline: 'PyTorch CPU MLP: R²=0.9992 (MSE=3.21e-03) · 17.167 µs · 205.89 MiB (MPS 470.833 µs)',
    verdict: 'pure_wins',
    verdict_zh: '纯代码快 35.9×',
    verdict_en: '35.9× Faster & Exact',
    model_ids: ['pysr', 'symtorch', 'llm-sr', 'dso', 'pyoperon'],
    is_honest_limit: false,
    note_zh: '闭式符号解实现零误差外推；参考离线发现预算 $0.05（2,526 次调用回本）。',
    note_en: 'Closed-form symbolic law extrapolates exactly; $0.05 reference discovery budget (2,526 calls break-even).',
  },
  {
    id: 'uci-openml-tabular',
    domain_id: 'symbolic_eq',
    domain_zh: '符号回归与表格建模',
    domain_en: 'Symbolic Science & Tabular',
    bench_group: 'tabular_uci',
    benchmark_zh: 'UCI / OpenML 表格与量化',
    benchmark_en: 'UCI / OpenML Tabular & Quant',
    metric_zh: '白盒可审计规则 / EBM 分箱表',
    metric_en: 'Auditable Rules / EBM Bin Tables',
    pure_code_score: 'Explicit rule lists, shallow trees & EBM additive lookup tables (0 NN)',
    neural_baseline: 'Dense tabular MLP / deep ensembles',
    verdict: 'tie',
    verdict_zh: '精度持平且白盒',
    verdict_en: 'Parity & White-Box',
    model_ids: ['imodels', 'interpretml-interpret', 'gplearn', 'quantevolve'],
    is_honest_limit: false,
    note_zh: '仅收录浅层可读规则与加性分箱表，千棵级黑盒 GBDT 被排除于目录之外。',
    note_en: 'Only shallow explicit rules and additive tables qualify; 1,000+ tree opaque GBDTs are disqualified.',
  },

  // 9. Dense Pixel Perception — Honest Neural-Network Wins Limits
  {
    id: 'camvid-segmentation',
    domain_id: 'dense_vision_limits',
    domain_zh: '稠密像素感知短板',
    domain_en: 'Dense Pixel Limits (Honest)',
    bench_group: 'dense_vision',
    benchmark_zh: 'CamVid 街景语义分割',
    benchmark_en: 'CamVid Street-Scene Segmentation',
    metric_zh: 'mIoU（越高越好）',
    metric_en: 'mIoU (Higher is Better)',
    pure_code_score: '45.1 mIoU',
    neural_baseline: '55.2 mIoU (from-scratch CNN)',
    verdict: 'nn_wins',
    verdict_zh: '神经网络占优',
    verdict_en: 'NN Wins',
    model_ids: ['beating-neural-nets-cifar100'],
    is_honest_limit: true,
    note_zh: '诚实短板：手工代数特征在像素级高维稠密分割上不敌深度卷积的多层空间表征（相差 10.1 mIoU）。所链接条目仅指向同一上游仓库（beating-neural-nets）的整体研究对比，非 CIFAR-100 native/rules.c 子项本身。',
    note_en: 'Honest limit: hand-crafted algebraic features trail a from-scratch CNN by 10.1 mIoU on dense semantic segmentation. The linked beating-neural-nets-cifar100 entry represents the broader upstream repository study, not the native/rules.c CIFAR-100 sub-entry itself.',
  },
  {
    id: 'nyu-depth-v2',
    domain_id: 'dense_vision_limits',
    domain_zh: '稠密像素感知短板',
    domain_en: 'Dense Pixel Limits (Honest)',
    bench_group: 'dense_vision',
    benchmark_zh: 'NYU Depth V2 单目深度估计',
    benchmark_en: 'NYU Depth V2 Monocular Depth',
    metric_zh: '深度误差（m，越低越好）',
    metric_en: 'Depth Error (m, Lower is Better)',
    pure_code_score: '0.83 m error',
    neural_baseline: '0.71 m error (from-scratch CNN)',
    verdict: 'nn_wins',
    verdict_zh: '神经网络占优',
    verdict_en: 'NN Wins',
    model_ids: ['beating-neural-nets-cifar100'],
    is_honest_limit: true,
    note_zh: '诚实短板：高维像素级单目深度与开放域多模态长创作仍需在运行期保留神经网络权重。所链接条目仅指向同一上游仓库（beating-neural-nets）的整体研究对比，非 CIFAR-100 native/rules.c 子项本身。',
    note_en: 'Honest limit: dense pixel-level depth estimation and open-domain multimodal generation still require runtime neural weights. The linked beating-neural-nets-cifar100 entry represents the broader upstream repository study, not the native/rules.c CIFAR-100 sub-entry itself.',
  },
]);

export function getArenaSummary(receipt) {
  const models = getModels();
  const totalModels = models.length;
  let l1Count = 0;
  let l2Count = 0;
  let runnableCount = 0;

  for (const m of models) {
    if (m.tier === 'L1_artifact') l1Count += 1;
    else if (m.tier === 'L2_factory') l2Count += 1;
    if (m.runnable === true) runnableCount += 1;
  }

  const activeReceipt = receipt || getReceipt();
  let maxSpeedup = null;
  let minRssMb = null;

  if (activeReceipt && Array.isArray(activeReceipt.arenas)) {
    for (const arena of activeReceipt.arenas) {
      if (!arena || typeof arena !== 'object') continue;
      const speedup = arena.speedup_vs_fastest_nn_x;
      if (typeof speedup === 'number' && Number.isFinite(speedup) && speedup > 0) {
        maxSpeedup = maxSpeedup === null ? speedup : Math.max(maxSpeedup, speedup);
      }
      const pureRss = arena.pure_code && arena.pure_code.peak_rss_mb;
      if (typeof pureRss === 'number' && Number.isFinite(pureRss) && pureRss > 0) {
        minRssMb = minRssMb === null ? pureRss : Math.min(minRssMb, pureRss);
      }
    }
  }

  return {
    totalModels,
    l1Count,
    l2Count,
    runnableCount,
    maxSpeedup,
    minRssMb,
  };
}
