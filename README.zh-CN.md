# CodeModels · 纯代码 AI 模型库与实测工厂 [![Awesome](https://awesome.re/badge.svg)](https://awesome.re)

> **离线借 AI 炼出纯代码模型，上线 0 权重 · 0 Token 推理**
>
> 在线交互工作台与回本计算器：**[harzva.github.io/CodeModels](https://harzva.github.io/CodeModels/)** · [English README](./README.md)

去 Hugging Face 下载的是几 GB 的黑盒**权重模型**（`.safetensors` / `.gguf`）；来 **CodeModels**（CLI：`codemodels`）下载和评测的是**纯代码模型**——**只在离线编译/探索期借用大模型、进化搜索或符号回归寻找最优解，最终导出人类可逐行审计的纯代码、闭式数学公式或浅层显式规则树，上线部署期 0 神经网络权重、0 API Token、0 外网依赖。**

> **交互实测工作台**：[打开在线工作台](https://harzva.github.io/CodeModels/) · [查看 M1 Max 实测回执](./benchmarks/results/m1max_receipt.json)

<p align="center">
  <img src="./docs/assets/gif1-paradigm-compile.gif" alt="Compile-Time AI to Pure Python Code" width="31%" />
  <img src="./docs/assets/gif2-m1max-showdown.gif" alt="Apple M1 Max Pure Code Benchmark Showdown" width="31%" />
  <img src="./docs/assets/gif3-breakeven-roi.gif" alt="Offline Compile Break-Even Curve" width="31%" />
</p>

---

## 为什么 CodeModels 不收录 Ollama / 本地量化小模型？

`0 云端 API 账单` 不等于 `0 权重 / 0 神经网络推理`。本地跑 `Ollama` / `GGUF` 依然需要加载数 GB 黑盒浮点权重并执行十亿次矩阵乘；而 **CodeModels** 只收录把智能彻底凝结进可读源码的纯代码模型与离线编译工厂。

---

## Apple M1 Max 真机实测总表（由 `m1max_receipt.json` 单向生成）

所有指标均在独立冷子进程中实测（前置 `64 MiB` 逐页触达内存校准探针误差仅 `0.098%`）；本地 `PyTorch` 同时实测 `CPU (threads=1)` 与 `MPS (batch=1)`，主表自动取 `P50` 更快的一方作为公平对手：

<!-- AUTO-BENCH:START -->
| 基准赛道 | 纯代码 P50 (µs) | 纯代码 RSS (MB) | 质量指标 | 万次成本 | 最快 PyTorch P50 (µs) | PyTorch RSS (MB) | PyTorch 质量 | 加速比 | 云端 LLM 参考 (万次) | 编译回本调用数 |
| :--- | ---: | ---: | :--- | ---: | ---: | ---: | :--- | ---: | :--- | ---: |
| 在线装箱组合优化（Weibull 5,000 件） | 0.3 | 9.9 | 3.30% excess bins | $0.00 | 17.0 (CPU) | 207.5 | 4.41% excess bins | 64.9× | $0.33 (Frontier Flash LLM API ($0.30/1M in, $1.20/1M out; reference ledger)) | 5,406 次 ($0.18) |
| CartPole-v1 倒立摆控制（100 种子） | 0.3 | 9.9 | 500.0/500 (100%) | $0.00 | 17.2 (CPU) | 207.6 | 500.0/500 (100%) | 54.7× | $0.19 (Frontier Flash LLM API ($0.30/1M in, $1.20/1M out; reference ledger)) | 4,302 次 ($0.08) |
| 费曼物理定律 I.29.16 符号回归（10,000 点） | 0.5 | 10.0 | R2=1.000000 (MSE=0.00e+00) | $0.00 | 17.2 (CPU) | 205.9 | R2=0.9992 (MSE=3.21e-03) | 35.9× | $0.20 (Frontier Flash LLM API ($0.30/1M in, $1.20/1M out; reference ledger)) | 2,526 次 ($0.05) |
<!-- AUTO-BENCH:END -->

完整复现方法与原始分位数报告：[BENCHMARK_REPORT.zh-CN.md](./benchmarks/BENCHMARK_REPORT.zh-CN.md) · [English Benchmark Report](./benchmarks/BENCHMARK_REPORT.md)。

---

## `codemodels` 零依赖工厂 CLI 快速上手

```bash
git clone https://github.com/Harzva/CodeModels.git
cd CodeModels

# 1. 校验收录目录、拒收账本与实测回执 Schema
PYTHONPATH=src python3 -m codemodels validate

# 2. 无需任何 API Key，约 8 秒离线进化导出零权重纯代码模型
PYTHONPATH=src python3 -m codemodels compile --offline --task bin_packing

# 3. 动静态双门禁核验（递归 AST 禁神经网络/网络库 + 内核级断网子进程确定性校验）
PYTHONPATH=src python3 -m codemodels verify benchmarks/artifacts/bin_packing_policy.py

# 4. 在本机一键复现实测套件
PYTHONPATH=src python3 -m codemodels bench

# 5. 从唯一真源单向同步生成 docs/data/ 与中英文 README
PYTHONPATH=src python3 -m codemodels export
```

---

## 严选代码模型目录（共 43 个逐源码 Commit 核验项目）

### L1 · 纯代码模型成品（部署期 0 权重 · 0 Token）

<!-- AUTO-L1:START -->
| 项目 | 子类 | 核验 Commit / 入口 | 产物格式 | 核验等级 | 协议 | Stars | 简介 |
| :--- | :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| [PyBot](https://github.com/huggingface/pybot) | `1A_chat_nlp_rules` | [`7d63c7f`](https://github.com/huggingface/pybot/commit/7d63c7fbebb44c7e466e5c8b5c1f341ab767929e) · [入口](https://github.com/huggingface/pybot/blob/7d63c7fbebb44c7e466e5c8b5c1f341ab767929e/pybot.py) | `python` | `benchmarked_m1max` | Apache-2.0 | 1,424 | 由 1,000 多个智能体离线协同编写的纯标准库 Python 聊天机器人（bot/ 下 528 个模块约 64 万行，零第三方依赖、零模型权重）；在 SmolTalkBench 上胜率达 26%，以纯规则匹配媲美 SmolLM-360M-Instruct。 |
| [Beating Neural Nets · CIFAR-100 (No-Imports)](https://github.com/Trinkle23897/beating-neural-nets) | `1B_vision_control_games` | [`5f1ed96`](https://github.com/Trinkle23897/beating-neural-nets/commit/5f1ed960873378e78cd0995acb91299dd13faecc) · [入口](https://github.com/Trinkle23897/beating-neural-nets/blob/5f1ed960873378e78cd0995acb91299dd13faecc/cifar100/no-imports/native/rules.c) | `c_cpp` | `code_audited` | Unlicensed | 98 | 通过启发式学习生成的 CIFAR-100 独立分类器，零第三方导入、零核岭回归。1.62 MB 原生规则版（native/rules.c + weights/rules）测试集准确率达 72.07%（介于 ResNet-20 与 ResNet-164 之间），另附 758 B 至 69 KB 的纯 Python/Wasm/汇编版本。 |
| [Beating Neural Nets · ImageNet & Go](https://github.com/Trinkle23897/beating-neural-nets) | `1B_vision_control_games` | [`5f1ed96`](https://github.com/Trinkle23897/beating-neural-nets/commit/5f1ed960873378e78cd0995acb91299dd13faecc) · [入口](https://github.com/Trinkle23897/beating-neural-nets/blob/5f1ed960873378e78cd0995acb91299dd13faecc/imagenet/6.3/model/model.py) | `multi_lang` | `code_audited` | Unlicensed | 98 | 启发式学习产出的 ImageNet-1K 与 19×19 围棋策略：237 行 Fisher 向量加闭式岭回归分类器达 Top-1 66.0% / Top-5 83.9%（超越 AlexNet），以及基于静态棋型表的 C++ 围棋对弈引擎。 |
| [EnvPool Atari 104 Heuristic Policies](https://github.com/sail-sg/envpool) | `1B_vision_control_games` | [`3baecd0`](https://github.com/sail-sg/envpool/commit/3baecd0ce50c0e9b1664b4a9e291ed0c8e68dd74) · [入口](https://github.com/sail-sg/envpool/tree/3baecd0ce50c0e9b1664b4a9e291ed0c8e68dd74/envpool/atari) | `python` | `code_audited` | Apache-2.0 | 1,569 | 注意：EnvPool 本体是 C++ 并行强化学习仿真器；本条目仅收录其内置的 envpool/atari/_*.py 纯 Python Atari 启发式策略（v1.4.0+ 共 104 个游戏控制器、106 个下划线模块文件，含 __init__.py 与辅助模块），零神经网络权重。 |
| [FunSearch Discovered Heuristics](https://github.com/google-deepmind/funsearch) | `1C_systems_math_heuristics` | [`cc53f27`](https://github.com/google-deepmind/funsearch/commit/cc53f274237d7ab05c19df939edbc1f9616a7c19) · [入口](https://github.com/google-deepmind/funsearch/blob/cc53f274237d7ab05c19df939edbc1f9616a7c19/bin_packing/bin_packing.ipynb) | `python` | `benchmarked_m1max` | Apache-2.0 | 1,168 | Nature 2023 发布的 FunSearch 进化发现产物，包含在线一维装箱启发式、Cap-Set（n=8 达 512）、可容许集及循环图独立集等可读纯 Python 评分与构造函数，部署期零权重、零大模型。 |
| [AlphaDev Assembly Sorting Routines](https://github.com/google-deepmind/alphadev) | `1C_systems_math_heuristics` | [`709dfb1`](https://github.com/google-deepmind/alphadev/commit/709dfb1b36f8efa6134145f0563bfb4cb3f8f923) · [入口](https://github.com/google-deepmind/alphadev/blob/709dfb1b36f8efa6134145f0563bfb4cb3f8f923/sort_functions_test.cc) | `assembly` | `code_audited` | Apache-2.0 | 740 | 离线强化学习发现的更短无分支 x86-64 汇编排序例程（sort_functions_test.cc），涵盖 Sort3AlphaDev（17 条指令）至 Sort8AlphaDev（91 条）及 VarSort3–5，并附完整正确性测试。 |
| [AlphaEvolve Mathematical Results](https://github.com/google-deepmind/alphaevolve_results) | `1C_systems_math_heuristics` | [`4226acb`](https://github.com/google-deepmind/alphaevolve_results/commit/4226acbf237ff9ad10ba7673a2af127a2d8a5971) · [入口](https://github.com/google-deepmind/alphaevolve_results/blob/4226acbf237ff9ad10ba7673a2af127a2d8a5971/mathematical_results.ipynb) | `python` | `code_audited` | Apache-2.0 | 312 | AlphaEvolve（2025）官方数学发现与验证 Notebook，仅收录超越现有最优界的结果及其确定性校验代码（不含离线搜索智能体），运行时零大模型调用。 |
| [interpreter-py](https://github.com/KohlerHECTOR/interpreter-py) | `1B_vision_control_games` | [`d66dbba`](https://github.com/KohlerHECTOR/interpreter-py/commit/d66dbba40c6219790a7bf0bd26e622081127dce2) · [入口](https://github.com/KohlerHECTOR/interpreter-py/blob/d66dbba40c6219790a7bf0bd26e622081127dce2/interpreter/policies.py) | `rule_tree` | `code_audited` | MIT | 15 | 可解释且可编辑的决策树强化学习策略（Kohler 等，2024）：离线从专家策略蒸馏为独立的轴对齐（DTPolicy）或斜切决策树（ObliqueDTPolicy），源码扫描零 LLM 调用、部署期无神经网络前向。 |
| [PiRL](https://github.com/VAIBHAV-2303/PiRL) | `1B_vision_control_games` | [`063aae2`](https://github.com/VAIBHAV-2303/PiRL/commit/063aae20cce2bfc2911e7aff59f4a688740c44da) · [入口](https://github.com/VAIBHAV-2303/PiRL/blob/063aae20cce2bfc2911e7aff59f4a688740c44da/BipedalWalker/Bipedal.txt) | `rule_tree` | `code_audited` | MIT | 22 | 面向 BipedalWalker、CartPole 与 MountainCarContinuous 的程序化可解释强化学习实现，将控制策略表示为可读的 if/then/else DSL 条件表达式树，无运行时大模型调用。 |
| [pi-PRL](https://github.com/RU-Automated-Reasoning-Group/pi-PRL) | `1B_vision_control_games` | [`93b3197`](https://github.com/RU-Automated-Reasoning-Group/pi-PRL/commit/93b3197b3a7ae667edfcc5d767d9e51153a12e1a) · [入口](https://github.com/RU-Automated-Reasoning-Group/pi-PRL/blob/93b3197b3a7ae667edfcc5d767d9e51153a12e1a/mjrl/policies/gaussian_prog.py) | `python` | `code_audited` | MIT | 17 | ICLR 2022 Spotlight 无预言机程序化强化学习（π-PRL）实现，通过 ProgPolicy 在 MuJoCo 连续控制任务上合成结构化符号策略，全程无大模型调用。 |
| [imodels](https://github.com/csinva/imodels) | `1A_chat_nlp_rules` | [`9486bdd`](https://github.com/csinva/imodels/commit/9486bdd56c426d2db5ff58092384d0da91afb334) · [入口](https://github.com/csinva/imodels/blob/9486bdd56c426d2db5ff58092384d0da91afb334/imodels/rule_list/greedy_rule_list.py) | `rule_tree` | `code_audited` | MIT | 1,637 | 兼容 scikit-learn 的可解释规则与浅层树模型库（含 GreedyRuleList、OneR、FastFrugalTree、BayesianRuleList、FIGS、RuleFit），将预测压缩为可人工审阅的显式规则，部署期零神经网络权重。 |
| [Agent Humanoid Retargeter](https://github.com/skywalkertzh/agent-humanoid-retargeter) | `1B_vision_control_games` | [`44f03d4`](https://github.com/skywalkertzh/agent-humanoid-retargeter/commit/44f03d466a5478e0723f292db66b74b86e46e9c8) · [入口](https://github.com/skywalkertzh/agent-humanoid-retargeter/blob/44f03d466a5478e0723f292db66b74b86e46e9c8/retargeter.py) | `python` | `code_audited` | MIT | 3 | 经 12 轮闭环启发式学习产出的纯代码人形机器人动作重定向器（LAFAN1 BVH → Unitree G1 29 自由度），单线程 CPU 达 ~380 FPS（2.62 ms/帧），足部滑移较 Sage Retarget 降低 14–21 倍，零神经网络。 |
| [InterpretML Glassbox (EBM & Trees)](https://github.com/interpretml/interpret) | `1C_systems_math_heuristics` | [`973ce93`](https://github.com/interpretml/interpret/commit/973ce933b16a6d5a87e731f11d4d0d7b8e273a7c) · [入口](https://github.com/interpretml/interpret/blob/973ce933b16a6d5a87e731f11d4d0d7b8e273a7c/python/interpret-core/interpret/glassbox/_ebm.py) | `multi_lang` | `code_audited` | MIT | 7,015 | MIT 许可的 C++/Python 白盒可解释建模套件，核心包含可解释提升机（EBM）、决策树、线性模型与 SkopeRules，预测仅依赖可导出的加性分箱查表与显式规则，零神经网络权重。 |
| [dlib 1ms Face Landmark Trees & HOG](https://github.com/davisking/dlib) | `1B_vision_control_games` | [`659430b`](https://github.com/davisking/dlib/commit/659430b2635850f2c8a40986879f5af408798d35) · [入口](https://github.com/davisking/dlib/blob/659430b2635850f2c8a40986879f5af408798d35/dlib/image_processing/shape_predictor.h) | `c_cpp` | `code_audited` | BSL-1.0 | 14,493 | 基于 HOG 积分图与浅层像素差回归树集成（CVPR 2014）的纯 C++ 人脸检测与 68 关键点对齐代码模型，单核 CPU 约 1 毫秒完成推理，零神经网络层。 |
| [MakeHuman Parametric Face & Body](https://github.com/makehumancommunity/makehuman) | `1B_vision_control_games` | [`a8bc2d5`](https://github.com/makehumancommunity/makehuman/commit/a8bc2d54ff0ac92e78ff71431b1023eda42bf482) · [入口](https://github.com/MakehumanCommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/makehuman.py) | `python` | `code_audited` | Custom | 1,827 | 纯 Python 参数化解剖规则引擎，通过显式几何形变与拓扑规则确定性生成可编辑三维人脸、表情与人体模型，部署期零神经网络权重、零 Token。 |
| [Nobody · Parametric WebGPU Human](https://github.com/EddizEge/nobody) | `1B_vision_control_games` | [`285b40c`](https://github.com/EddizEge/nobody/commit/285b40c7970913da2d9d978711de83ea645ffe45) · [入口](https://github.com/EddizEge/nobody/blob/285b40c7970913da2d9d978711de83ea645ffe45/src/sayfa/ana.ts) | `webgpu_ts` | `code_audited` | MIT | 1,150 | MIT 协议纯代码 WebGPU 参数化数字人（约 3.3MB 单文件 HTML）：以 165K 顶点网格、51,855 个 480Hz 软组织单元、34,800 个水粒子与血红蛋白/黑色素光学模型驱动，辅以约 1/3 体积（DLR≈0.33）的 Gemini 九视角实测先验表；零神经权重、零图片/音频素材、零 3D 扫描。 |
| [Mote · Procedural Living Planet](https://github.com/EddizEge/mote) | `1B_vision_control_games` | [`a59f7c6`](https://github.com/EddizEge/mote/commit/a59f7c6c54e1d6e84f3bcce3e2e7c47fb40cecc5) · [入口](https://github.com/EddizEge/mote/blob/a59f7c6c54e1d6e84f3bcce3e2e7c47fb40cecc5/src/main.ts) | `webgl_ts` | `code_audited` | MIT | 12 | MIT 协议 WebGL/TypeScript 程序化活体星球代码资产：纯代码实时生成行星地貌、大气层、生态带与日照晨昏线，零神经网络权重、零贴图素材包。 |
| [Let Me · Procedural Paper World](https://github.com/EddizEge/let-me) | `1B_vision_control_games` | [`5de5fb7`](https://github.com/EddizEge/let-me/commit/5de5fb7d630abac522e78dffe9293637a0a40fd9) · [入口](https://github.com/EddizEge/let-me/blob/5de5fb7d630abac522e78dffe9293637a0a40fd9/src/main.ts) | `webgl_ts` | `code_audited` | MIT | 6 | MIT 协议 WebGL/TypeScript 程序化纸雕微缩世界代码资产：分层折纸几何、材质肌理与光影均以可执行代码生成，零神经网络权重、零外链素材。 |
| [Formula AI · Code Racing Pilots](https://github.com/EddizEge/formula-ai) | `1B_vision_control_games` | [`5c33bc7`](https://github.com/EddizEge/formula-ai/commit/5c33bc7a02326652893f5130719cb324d4c9dbba) · [入口](https://github.com/EddizEge/formula-ai/tree/5c33bc7a02326652893f5130719cb324d4c9dbba/pilots) | `multi_lang` | `code_audited` | MIT | 0 | MIT 协议代码赛车手基准赛季，收录 pilots/ 下独立确定性驾驶策略代码，通过弯心瞄准、刹车点与转向规则完成全程竞速，运行期零神经权重、零大模型调用。 |
<!-- AUTO-L1:END -->

### L2 · 离线代码模型工厂（进化搜索、符号蒸馏与世界模型编译器）

<!-- AUTO-L2:START -->
| 项目 | 子类 | 核验 Commit / 入口 | 产物格式 | 核验等级 | 协议 | Stars | 简介 |
| :--- | :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| [OpenEvolve](https://github.com/algorithmicsuperintelligence/openevolve) | `2A_evolutionary_llm` | [`e01390d`](https://github.com/algorithmicsuperintelligence/openevolve/commit/e01390d5de247f74ad12d83c147a063e5819f632) · [入口](https://github.com/algorithmicsuperintelligence/openevolve/blob/e01390d5de247f74ad12d83c147a063e5819f632/openevolve/controller.py) | `multi_lang` | `code_audited` | Apache-2.0 | 8,148 | AlphaEvolve 开源进化编程框架，离线结合大模型与 MAP-Elites 搜索并导出 Python、C++、Rust 等独立最优算法源码。 |
| [ShinkaEvolve](https://github.com/SakanaAI/ShinkaEvolve) | `2A_evolutionary_llm` | [`c0eeef7`](https://github.com/SakanaAI/ShinkaEvolve/commit/c0eeef7d873c42d8bbbe558b01b0aa52fadeefa7) · [入口](https://github.com/SakanaAI/ShinkaEvolve/blob/c0eeef7d873c42d8bbbe558b01b0aa52fadeefa7/shinka/core/async_runner.py) | `python` | `code_audited` | Apache-2.0 | 1,640 | Sakana AI 开源的高样本效率程序进化框架，离线调用大模型迭代变异、评测并输出独立可运行的 Python 算法。 |
| [OpenAlpha_Evolve](https://github.com/shyamsaktawat/OpenAlpha_Evolve) | `2A_evolutionary_llm` | [`0389aea`](https://github.com/shyamsaktawat/OpenAlpha_Evolve/commit/0389aea0e0a745b61babdc0fdd18ac61098dfa84) · [入口](https://github.com/shyamsaktawat/OpenAlpha_Evolve/blob/0389aea0e0a745b61babdc0fdd18ac61098dfa84/main.py) | `python` | `code_audited` | MIT | 1,065 | 轻量级类 AlphaEvolve 开源 Python 框架，离线通过 LiteLLM 迭代生成、测试并筛选独立算法源码。 |
| [LLM4AD](https://github.com/Optima-CityU/LLM4AD) | `2A_evolutionary_llm` | [`511c5b5`](https://github.com/Optima-CityU/LLM4AD/commit/511c5b5173027640c38450d2041a5551a3cacffc) · [入口](https://github.com/Optima-CityU/LLM4AD/blob/511c5b5173027640c38450d2041a5551a3cacffc/llm4ad/base/code.py) | `python` | `code_audited` | BSD-2-Clause | 818 | CityU 开源的大模型自动算法设计统一平台（集成 EoH、FunSearch、ReEvo 等），离线搜索并导出独立启发式 Python 函数。 |
| [LLM4AD_Next](https://github.com/Optima-CityU/LLM4AD_Next) | `2A_evolutionary_llm` | [`1cd83f5`](https://github.com/Optima-CityU/LLM4AD_Next/commit/1cd83f521c0a76b912312e8641f71023dd6abd09) · [入口](https://github.com/Optima-CityU/LLM4AD_Next/blob/1cd83f521c0a76b912312e8641f71023dd6abd09/src/llm4ad/llm4ad.py) | `python` | `code_audited` | BSD-3-Clause | 745 | LLM4AD 下一代开源平台（OpenLoopX），从问题描述出发驱动进化算法搜索并导出独立 Python 算法源码。 |
| [EoH (Evolution of Heuristics)](https://github.com/FeiLiu36/EoH) | `2A_evolutionary_llm` | [`4725457`](https://github.com/FeiLiu36/EoH/commit/472545785c936dcfc863d2bc0d6109cf23c7ce62) · [入口](https://github.com/FeiLiu36/EoH/blob/472545785c936dcfc863d2bc0d6109cf23c7ce62/eoh/src/eoh/eoh/eoh.py) | `python` | `code_audited` | MIT | 388 | ICML 2024 启发式进化框架，离线协同进化自然语言思路与可执行 Python 启发式函数，产物用于组合优化且零 Token 运行。 |
| [ReEvo](https://github.com/ai4co/reevo) | `2A_evolutionary_llm` | [`6dce182`](https://github.com/ai4co/reevo/commit/6dce18257da5e11db2d138e417a2fffc5c72d05f) · [入口](https://github.com/ai4co/reevo/blob/6dce18257da5e11db2d138e417a2fffc5c72d05f/reevo.py) | `python` | `code_audited` | MIT | 316 | NeurIPS 2024 反思进化超启发式框架，离线通过短期与长期反思生成独立 Python 路径规划与装箱启发式函数。 |
| [LLaMEA](https://github.com/XAI-liacs/LLaMEA) | `2A_evolutionary_llm` | [`a7af6f1`](https://github.com/XAI-liacs/LLaMEA/commit/a7af6f17858423fbd87044aae0438695a02af595) · [入口](https://github.com/XAI-liacs/LLaMEA/blob/a7af6f17858423fbd87044aae0438695a02af595/llamea/llamea.py) | `python` | `code_audited` | MIT | 140 | 结合 AST 特征分析与静态检查的大模型进化算法框架，离线合成并迭代优化独立可运行的 Python 元启发式代码。 |
| [Evolution Kernel](https://github.com/Protocol-zero-0/evolution-kernel) | `2A_evolutionary_llm` | [`af2d87a`](https://github.com/Protocol-zero-0/evolution-kernel/commit/af2d87af3206b343eb98c1aa061d0e9ef8b03f40) · [入口](https://github.com/Protocol-zero-0/evolution-kernel/blob/af2d87af3206b343eb98c1aa061d0e9ef8b03f40/evolution_kernel/governor.py) | `multi_lang` | `code_audited` | MIT | 328 | 面向任意 Git 仓库的沙箱化进化内核，离线在 worktree 中提出修改、按指标评分、记录审计账本并仅保留胜出提交。 |
| [ThetaEvolve](https://github.com/ypwang61/ThetaEvolve) | `2A_evolutionary_llm` | [`7c12898`](https://github.com/ypwang61/ThetaEvolve/commit/7c12898f5d7627af403e3aca643af76199fb5c20) · [入口](https://github.com/ypwang61/ThetaEvolve/blob/7c12898f5d7627af403e3aca643af76199fb5c20/openevolve_adapted/openevolve/controller.py) | `python` | `code_audited` | Apache-2.0 | 187 | 基于 OpenEvolve 扩展的测试期强化学习进化管线，用小模型离线搜索并导出圆堆积等开放数学优化问题的独立 Python 解法。 |
| [QuantEvolve](https://github.com/tarsyang/quantevolve) | `2A_evolutionary_llm` | [`2df1e85`](https://github.com/tarsyang/quantevolve/commit/2df1e85758620e8ac0ca88ffc428b379d6cb9620) · [入口](https://github.com/tarsyang/quantevolve/blob/2df1e85758620e8ac0ca88ffc428b379d6cb9620/quantevolve/controller.py) | `python` | `code_audited` | Apache-2.0 | 58 | 面向定量交易策略的 OpenEvolve 分支，离线依据历史回测指标进化 Python 策略代码并导出最优策略文件。 |
| [PySR](https://github.com/astroautomata/PySR) | `2B_symbolic_tree_distill` | [`a306393`](https://github.com/astroautomata/PySR/commit/a306393b1888d72fefab6c44b8ba3246a7c8fa67) · [入口](https://github.com/astroautomata/PySR/blob/a306393b1888d72fefab6c44b8ba3246a7c8fa67/pysr/export.py) | `symbolic_formula` | `code_audited` | Apache-2.0 | 4,413 | 高性能 Python/Julia 进化符号回归库，可将搜索得到的闭式数学公式导出为 SymPy、NumPy lambda 或 LaTeX 独立运行。 |
| [SymTorch](https://github.com/astroautomata/SymTorch) | `2B_symbolic_tree_distill` | [`c0a7477`](https://github.com/astroautomata/SymTorch/commit/c0a7477cdfb01056fa8833bdf2b04c4ecf7ab1c8) · [入口](https://github.com/astroautomata/SymTorch/blob/c0a7477cdfb01056fa8833bdf2b04c4ecf7ab1c8/src/symtorch/SymbolicModel.py) | `symbolic_formula` | `code_audited` | MIT | 324 | 面向 PyTorch 的符号蒸馏框架，利用 PySR 将神经网络模块拟合为可独立调用的闭式符号函数并支持替换前向计算。 |
| [LLM-SR](https://github.com/deep-symbolic-mathematics/LLM-SR) | `2B_symbolic_tree_distill` | [`41c2123`](https://github.com/deep-symbolic-mathematics/LLM-SR/commit/41c212312df6c16d936c9cb395356a62774c47e3) · [入口](https://github.com/deep-symbolic-mathematics/LLM-SR/blob/41c212312df6c16d936c9cb395356a62774c47e3/llmsr/pipeline.py) | `symbolic_formula` | `code_audited` | MIT | 294 | ICLR 2025 Oral 科学方程发现框架，离线利用大模型生成方程骨架并拟合数值参数，产出独立 Python/NumPy 闭式方程。 |
| [Deep Symbolic Optimization (DSO)](https://github.com/dso-org/deep-symbolic-optimization) | `2B_symbolic_tree_distill` | [`8348d5b`](https://github.com/dso-org/deep-symbolic-optimization/commit/8348d5b08d1eef6170fdbfd222a492ded990ea12) · [入口](https://github.com/dso-org/deep-symbolic-optimization/blob/8348d5b08d1eef6170fdbfd222a492ded990ea12/dso/dso/program.py) | `symbolic_formula` | `code_audited` | BSD-3-Clause | 743 | 基于强化学习的深度符号优化框架，可搜索紧凑的符号回归公式与强化学习控制策略，并导出为独立 SymPy 表达式。 |
| [gplearn](https://github.com/trevorstephens/gplearn) | `2B_symbolic_tree_distill` | [`0390aea`](https://github.com/trevorstephens/gplearn/commit/0390aea8639ce5f6c0b388400e07b58c05acad6a) · [入口](https://github.com/trevorstephens/gplearn/blob/0390aea8639ce5f6c0b388400e07b58c05acad6a/gplearn/_program.py) | `rule_tree` | `code_audited` | BSD-3-Clause | 1,905 | 纯 Python 遗传编程库（兼容 scikit-learn API），进化显式符号表达式树并支持 Graphviz 导出，零神经网络权重。 |
| [pyoperon](https://github.com/heal-research/pyoperon) | `2B_symbolic_tree_distill` | [`dbbf47b`](https://github.com/heal-research/pyoperon/commit/dbbf47b9919934c9d4fd7c43f4a7dc614ae8e72e) · [入口](https://github.com/heal-research/pyoperon/blob/dbbf47b9919934c9d4fd7c43f4a7dc614ae8e72e/pyoperon/sklearn.py) | `symbolic_formula` | `code_audited` | MIT | 84 | C++ 符号回归引擎 Operon 的 Python 绑定与 sklearn 接口，可通过 get_model_string() 导出显式闭式方程字符串。 |
| [DreamCoder (ec)](https://github.com/ellisk42/ec) | `2B_symbolic_tree_distill` | [`cb0e63f`](https://github.com/ellisk42/ec/commit/cb0e63f5c33cd2de360b791038b0f5272750270e) · [入口](https://github.com/ellisk42/ec/blob/cb0e63f5c33cd2de360b791038b0f5272750270e/dreamcoder/program.py) | `multi_lang` | `code_audited` | MIT | 574 | Wake-Sleep 程序归纳框架（Python/OCaml/Rust），通过枚举搜索与库压缩学习可复用的符号 λ 演算程序。 |
| [WorldCoder](https://github.com/haotang1995/WorldCoder) | `2C_world_trace_compiler` | [`9d9fc8d`](https://github.com/haotang1995/WorldCoder/commit/9d9fc8d55b7537e2cc1e667a13185a0f2c9d9404) · [入口](https://github.com/haotang1995/WorldCoder/blob/9d9fc8d55b7537e2cc1e667a13185a0f2c9d9404/worldcoder/agent/agent.py) | `python` | `code_audited` | MIT | 25 | 基于代码的模型化智能体框架，离线合成可执行的 Python 状态转移与奖励世界模型，并配合 BFS/MCTS 规划执行。 |
| [PoE-World](https://github.com/topwasu/poe-world) | `2C_world_trace_compiler` | [`b499fb1`](https://github.com/topwasu/poe-world/commit/b499fb16a60793840a8ad97b3739518c7505ca3a) · [入口](https://github.com/topwasu/poe-world/blob/b499fb16a60793840a8ad97b3739518c7505ca3a/agents/agent.py) | `python` | `code_audited` | MIT | 60 | NeurIPS 2025 Spotlight 组合世界模型框架，将复杂环境动力学编译为多个 Python 程序专家的加权乘积并配合 MCTS 规划。 |
| [autocompile](https://github.com/mirkokiefer/autocompile) | `2C_world_trace_compiler` | [`b168d67`](https://github.com/mirkokiefer/autocompile/commit/b168d6760213b489e2fb2f5571f5d4e6d648dee8) · [入口](https://github.com/mirkokiefer/autocompile/blob/b168d6760213b489e2fb2f5571f5d4e6d648dee8/rules/mine_patterns.lp) | `asp_logic` | `code_audited` | MIT | 6 | 基于回答集编程（ASP/Clingo）的智能体轨迹编译器，从重复执行日志中纯符号挖掘并行组、依赖关系并生成确定性工作流规格。 |
| [Pictor Visual Program Toolkit](https://github.com/trulm-research/pictor-toolkit) | `2C_world_trace_compiler` | [`8c7f354`](https://github.com/trulm-research/pictor-toolkit/commit/8c7f354ff4c4f9ef44cb1a28a20cd9c33fdcadf3) · [入口](https://github.com/trulm-research/pictor-toolkit/blob/8c7f354ff4c4f9ef44cb1a28a20cd9c33fdcadf3/README.md) | `multi_lang` | `code_audited` | Apache-2.0 | 0 | 代码驱动图像与人像角色生成工具链：离线利用 Pictor 模型把描述编译为独立可执行的 JS/Canvas/SVG 绘图代码，线上浏览器直接渲染，零神经解码器、零 Token。 |
| [LIVE Layerwise Image-to-SVG Compiler](https://github.com/Picsart-AI-Research/LIVE-Layerwise-Image-Vectorization) | `2B_symbolic_tree_distill` | [`679e1d1`](https://github.com/Picsart-AI-Research/LIVE-Layerwise-Image-Vectorization/commit/679e1d16c5809367f2d2db3e403a8548c5419258) · [入口](https://github.com/Picsart-AI-Research/LIVE-Layerwise-Image-Vectorization/blob/679e1d16c5809367f2d2db3e403a8548c5419258/LIVE/main.py) | `multi_lang` | `code_audited` | Apache-2.0 | 634 | CVPR 2022 逆向图形学编译器：离线将人像、表情与位图逐层分解编译为极简贝塞尔路径 SVG 代码，导出后任意分辨率零权重原生渲染。 |
| [PhotoSkin · Code-Material Compiler](https://github.com/EddizEge/photoskin) | `2C_world_trace_compiler` | [`907570d`](https://github.com/EddizEge/photoskin/commit/907570d4a5a5cfeb8bf9918f1e10a491aee131c7) · [入口](https://github.com/EddizEge/photoskin/blob/907570d4a5a5cfeb8bf9918f1e10a491aee131c7/decoder/decode.wgsl) | `webgpu_ts` | `code_audited` | MIT | 29 | MIT 协议离线 Python/WGSL 皮肤材质编译器：从参考图像拆解出独立的程序化 WebGPU 着色器解码代码（decoder/decode.wgsl），分离反照率、法线与毛孔层，渲染期零神经网络权重。 |
<!-- AUTO-L2:END -->

---

## 公开拒收边界账本（Why Disqualified?）

<!-- AUTO-DISQUALIFIED:START -->
| 类别 | 典型代表 | 拒收原因 |
| :--- | :--- | :--- |
| `local_neural_inference` | Ollama, llama.cpp, GGUF, MLX-LM, vLLM | 0 云端 API 账单不等于 0 神经网络推理：本地部署仍需加载数 GB 量化黑盒权重，并在每次请求时执行十亿级浮点矩阵乘。 |
| `reward_shaping_for_nn` | NVIDIA Eureka | 大模型虽在离线期编写 Python 奖励函数，但最终训练并部署上线的依然是 PPO 神经网络权重 checkpoint，而非可审计纯代码。 |
| `online_llm_tool_calling` | ViperGPT (cvlab-columbia/viper), VisProg (allenai/visprog), CodeAct | 每次收到输入都实时调用大模型生成并执行 Python 代码（ViperGPT 与 VisProg 还需运行期调用预训练视觉模型）；Token 开销并未在编译期清零，只是转移到了逐查询代码生成环节。 |
| `neural_inference_optimization` | vLLM (PagedAttention), SnapKV, LLMLingua, Medusa | 通过提示词压缩、KV-cache 裁剪或投机解码减少 Token 与解码开销，但每次请求本质上仍在神经网络权重上执行 Transformer 前向推理。 |
| `hybrid_runtime_cascade` | RouteLLM, FrugalGPT, confidence-gated cascade routers | 简单请求走低价路径，但低置信度或复杂查询在运行期仍会回退至实时 LLM API 或神经网络模型；只要保留隐式回退链路，即违反 0 Token、0 外网依赖边界。 |
| `embedded_neural_weights` | MLP/CNN weights packed in .npz, .npy, .bin, or hardcoded float arrays | 将稠密神经网络矩阵塞进 .npz、.npy、.bin 文件或硬编码浮点数组，再用纯 Python 循环做点积推理，本质仍是在伪装成「零依赖代码」偷运黑盒神经权重。 |
| `opaque_tree_ensembles` | 1,000+ tree XGBoost, LightGBM, or CatBoost ensembles | 动辄上千棵树、数万条隐式分裂阈值的 GBDT 集成模型已丧失人类逐行审计能力；CodeModels 仅收录紧凑、显式、可人工复核的浅层规则树。 |
| `exact_lookup_caches` | >64KB precomputed input->output dicts, giant JSON tables, VCR response cassettes | 预存超过 64KB 的输入→输出大字典、巨型 JSON 查表或 HTTP 录制回放磁带（VCR），只是在死记硬背固定答案而非提炼可泛化的规则或算法，遇到未见输入即失效。 |
| `physics_simulator_without_policy` | sail-sg/envpool (C++ engine), Farama-Foundation/Gymnasium, MuJoCo | 用 C++ 仿真物理或推进游戏状态只是环境引擎而非决策策略。CodeModels 仅收录其中独立运行的纯 Python 启发式策略（如 envpool/atari/_*.py），不将仿真器引擎本身算作零 Token 策略。 |
| `prompt_only_orchestration` | Uncompiled DSPy programs, LangGraph pipelines, TextGrad, prompt template packs | 提示词模板包与 Agent 编排图仅在实时 LLM 调用外围组织流程或优化文本梯度；只要缺少能导出 0 Token、0 权重独立可执行产物的编译边界，运行期就无法脱离大模型 API。 |
<!-- AUTO-DISQUALIFIED:END -->

---

## 贡献与开源协议

欢迎提交 Issue 或 PR 补充代码模型！详见 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [LICENSE](./LICENSE)（MIT）。
