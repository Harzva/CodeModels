# CodeModels · Pure-Code AI Model Registry & Benchmark Factory [![Awesome](https://awesome.re/badge.svg)](https://awesome.re)

> **Compile-Time AI, Runtime Pure Code — 0 Weights · 0 API Tokens**
>
> Live Interactive Workbench & ROI Calculator: **[harzva.github.io/CodeModels](https://harzva.github.io/CodeModels/)** · [简体中文 README](./README.zh-CN.md)

Hugging Face hosts **Weight Models** (`.safetensors`, `.gguf`, `.pt`). **CodeModels** (`codemodels`) is the open-source registry, air-gapped AST/sandbox verifier, and **Apple M1 Max** benchmark factory for **Code Models** — software where AI, LLMs, or evolutionary/symbolic search operate **strictly offline at compile-time**, exporting human-auditable **pure code, closed-form equations, or shallow explicit rule trees** that run in production with **0 neural weights, 0 API tokens, and 0 network calls**.

> **Interactive Workbench**: [Open Live Workbench](https://harzva.github.io/CodeModels/) · [View M1 Max Benchmark Receipt](./benchmarks/results/m1max_receipt.json)

<p align="center">
  <img src="./docs/assets/gif1-paradigm-compile.gif" alt="Compile-Time AI to Pure Python Code" width="31%" />
  <img src="./docs/assets/gif2-m1max-showdown.gif" alt="Apple M1 Max Pure Code Benchmark Showdown" width="31%" />
  <img src="./docs/assets/gif3-breakeven-roi.gif" alt="Offline Compile Break-Even Curve" width="31%" />
</p>

---

## Why CodeModels ≠ Local Quantized LLMs (`Ollama` / `GGUF`)

| Paradigm | Compile / Discovery Phase | Production Runtime ($T_{\text{runtime}}$) | Memory Footprint | Latency (Single Step) | White-Box Auditable? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Cloud LLM API** | Prompt engineering | Every request burns tokens over HTTPS | Remote GPU cluster | `300,000 – 2,000,000 µs` | No |
| **Local LLM (`Ollama` / `MLX`)** | Quantization (`.gguf`) | Billions of matrix multiplications per query | `2,000 – 16,000 MB` | `20,000 – 250,000 µs` | No (black-box weights) |
| **Local Small NN (`PyTorch MLP`)** | Gradient descent (`.pt`) | Tensor runtime + forward pass | `205 – 348 MB` | `17 – 471 µs` | No (float matrices) |
| **CodeModels (`L1 Pure Code`)** | **AI / Evolutionary / Symbolic compilation** | **Pure Python / C / assembly / equation (`0 Weights · 0 Tokens`)** | **`9.9 – 167 MB`** | **`0.26 – 0.48 µs`** | **Yes (line-by-line code review)** |

---

## Apple M1 Max Real-Hardware Benchmark Summary

All numbers below are generated deterministically from [`benchmarks/results/m1max_receipt.json`](./benchmarks/results/m1max_receipt.json) via `codemodels export` (pre-calibrated with a `64 MiB` page-touched `bytearray` RSS probe at `0.098%` relative error). Both M1 Max `PyTorch CPU (threads=1, inference_mode)` and `PyTorch MPS (batch=1)` are measured in isolated child processes; the **faster** of the two (`min P50`) is selected automatically as the local neural baseline.

<!-- AUTO-BENCH:START -->
| Arena | Pure-Code P50 (µs) | Pure-Code RSS (MB) | Quality | Cost / 10k | Fastest PyTorch P50 (µs) | PyTorch RSS (MB) | PyTorch Quality | Speedup | Cloud LLM Ref (10k) | Compile Breakeven |
| :--- | ---: | ---: | :--- | ---: | ---: | ---: | :--- | ---: | :--- | ---: |
| Online Bin Packing (Weibull-5k) | 0.3 | 9.9 | 3.30% excess bins | $0.00 | 17.0 (CPU) | 207.5 | 4.41% excess bins | 64.9× | $0.33 (Frontier Flash LLM API ($0.30/1M in, $1.20/1M out; reference ledger)) | 5,406 calls ($0.18) |
| CartPole-v1 Control (100 seeds) | 0.3 | 9.9 | 500.0/500 (100%) | $0.00 | 17.2 (CPU) | 207.6 | 500.0/500 (100%) | 54.7× | $0.19 (Frontier Flash LLM API ($0.30/1M in, $1.20/1M out; reference ledger)) | 4,302 calls ($0.08) |
| Feynman I.29.16 Symbolic Law (10k pts) | 0.5 | 10.0 | R2=1.000000 (MSE=0.00e+00) | $0.00 | 17.2 (CPU) | 205.9 | R2=0.9992 (MSE=3.21e-03) | 35.9× | $0.20 (Frontier Flash LLM API ($0.30/1M in, $1.20/1M out; reference ledger)) | 2,526 calls ($0.05) |
<!-- AUTO-BENCH:END -->

Full reproducible methodology & raw tables: [BENCHMARK_REPORT.md](./benchmarks/BENCHMARK_REPORT.md) · [简体中文测评报告](./benchmarks/BENCHMARK_REPORT.zh-CN.md).

---

## `codemodels` Factory CLI (Pure Python Stdlib · Zero Dependencies)

```bash
git clone https://github.com/Harzva/CodeModels.git
cd CodeModels

# 1. Validate catalog, disqualified ledger & benchmark receipt schemas
PYTHONPATH=src python3 -m codemodels validate

# 2. Offline-compile a standalone zero-token code model (0 API keys required, ~8s)
PYTHONPATH=src python3 -m codemodels compile --offline --task bin_packing

# 3. Dual static-AST + kernel air-gapped subprocess verification (blocks torch/onnx/network/weights)
PYTHONPATH=src python3 -m codemodels verify benchmarks/artifacts/bin_packing_policy.py

# 4. Reproduce the full Apple M1 Max benchmark suite (~5 minutes)
PYTHONPATH=src python3 -m codemodels bench

# 5. Deterministic single-source-of-truth export to docs/data/ and READMEs
PYTHONPATH=src python3 -m codemodels export
```

---

## Curated Registry (34 Commit-Verified Projects)

Every entry carries an explicit `verification_tier` (`benchmarked_m1max` · `smoke_reproduced` · `code_audited`), an exact `verified_commit`, and a direct `artifact_entrypoint_url`.

### L1 · Pure-Code Models (`0 Weights · 0 API Tokens` at Runtime)

<!-- AUTO-L1:START -->
| Project | Subcategory | Verified Commit / Entrypoint | Format | Tier | License | Stars | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| [PyBot](https://github.com/huggingface/pybot) | `1A_chat_nlp_rules` | [`7d63c7f`](https://github.com/huggingface/pybot/commit/7d63c7fbebb44c7e466e5c8b5c1f341ab767929e) · [Entry](https://github.com/huggingface/pybot/blob/7d63c7fbebb44c7e466e5c8b5c1f341ab767929e/pybot.py) | `python` | `benchmarked_m1max` | Apache-2.0 | 1,424 | Rule-based pure-stdlib Python chatbot authored offline by 1,000+ coding agents (~640K lines across 528 modules in bot/, zero third-party deps, zero weights). Reaches 26% win rate on SmolTalkBench, matching SmolLM-360M-Instruct without neural inference. |
| [Beating Neural Nets · CIFAR-100 (No-Imports)](https://github.com/Trinkle23897/beating-neural-nets) | `1B_vision_control_games` | [`5f1ed96`](https://github.com/Trinkle23897/beating-neural-nets/commit/5f1ed960873378e78cd0995acb91299dd13faecc) · [Entry](https://github.com/Trinkle23897/beating-neural-nets/blob/5f1ed960873378e78cd0995acb91299dd13faecc/cifar100/no-imports/native/rules.c) | `c_cpp` | `code_audited` | Unlicensed | 98 | Standalone CIFAR-100 classifiers authored via Heuristic Learning without external imports or kernel ridge regression. The 1.62 MB native rule classifier (native/rules.c + weights/rules) reaches 72.07% official test accuracy (between ResNet-20 at 69.06% and ResNet-164 at 75.67%), alongside byte-constrained 758 B–69 KB Python/Wasm/assembly variants. |
| [Beating Neural Nets · ImageNet & Go](https://github.com/Trinkle23897/beating-neural-nets) | `1B_vision_control_games` | [`5f1ed96`](https://github.com/Trinkle23897/beating-neural-nets/commit/5f1ed960873378e78cd0995acb91299dd13faecc) · [Entry](https://github.com/Trinkle23897/beating-neural-nets/blob/5f1ed960873378e78cd0995acb91299dd13faecc/imagenet/6.3/model/model.py) | `multi_lang` | `code_audited` | Unlicensed | 98 | Heuristic Learning policies for ImageNet-1K and 19x19 Go: a 237-line Fisher+Ridge ImageNet classifier reaching 66.0% top-1 / 83.9% top-5 (outperforming AlexNet) and a C++ MCTS Go engine using learned shape/pattern tables. |
| [EnvPool Atari 104 Heuristic Policies](https://github.com/sail-sg/envpool) | `1B_vision_control_games` | [`3baecd0`](https://github.com/sail-sg/envpool/commit/3baecd0ce50c0e9b1664b4a9e291ed0c8e68dd74) · [Entry](https://github.com/sail-sg/envpool/tree/3baecd0ce50c0e9b1664b4a9e291ed0c8e68dd74/envpool/atari) | `python` | `code_audited` | Apache-2.0 | 1,569 | Note: EnvPool itself is a C++ vectorized RL simulator; this entry specifically indexes only the pure-Python Atari heuristic policies (envpool/atari/_*.py) shipped inside EnvPool v1.4.0+ — 104 deterministic screen-reading game controllers with zero neural weights. |
| [FunSearch Discovered Heuristics](https://github.com/google-deepmind/funsearch) | `1C_systems_math_heuristics` | [`cc53f27`](https://github.com/google-deepmind/funsearch/commit/cc53f274237d7ab05c19df939edbc1f9616a7c19) · [Entry](https://github.com/google-deepmind/funsearch/blob/cc53f274237d7ab05c19df939edbc1f9616a7c19/bin_packing/bin_packing.ipynb) | `python` | `benchmarked_m1max` | Apache-2.0 | 1,168 | Nature 2023 discovered Python functions for online 1D bin packing, cap-set construction (n=8 size 512), admissible sets, and cyclic-graph independent sets. Compact human-readable scoring code runs deterministically with zero weights. |
| [AlphaDev Assembly Sorting Routines](https://github.com/google-deepmind/alphadev) | `1C_systems_math_heuristics` | [`709dfb1`](https://github.com/google-deepmind/alphadev/commit/709dfb1b36f8efa6134145f0563bfb4cb3f8f923) · [Entry](https://github.com/google-deepmind/alphadev/blob/709dfb1b36f8efa6134145f0563bfb4cb3f8f923/sort_functions_test.cc) | `assembly` | `code_audited` | Apache-2.0 | 740 | Shorter branchless x86-64 assembly sorting routines discovered offline by RL and shipped verbatim in sort_functions_test.cc: Sort3AlphaDev (17 instr) through Sort8AlphaDev (91 instr) and VarSort3–VarSort5, verified with gtest. |
| [AlphaEvolve Mathematical Results](https://github.com/google-deepmind/alphaevolve_results) | `1C_systems_math_heuristics` | [`4226acb`](https://github.com/google-deepmind/alphaevolve_results/commit/4226acbf237ff9ad10ba7673a2af127a2d8a5971) · [Entry](https://github.com/google-deepmind/alphaevolve_results/blob/4226acbf237ff9ad10ba7673a2af127a2d8a5971/mathematical_results.ipynb) | `python` | `code_audited` | Apache-2.0 | 312 | Official verification notebook publishing AlphaEvolve (2025) mathematical constructions that improved prior state-of-the-art bounds. Executable offline verification cells run deterministic pure math/Python with zero runtime LLM calls. |
| [interpreter-py](https://github.com/KohlerHECTOR/interpreter-py) | `1B_vision_control_games` | [`d66dbba`](https://github.com/KohlerHECTOR/interpreter-py/commit/d66dbba40c6219790a7bf0bd26e622081127dce2) · [Entry](https://github.com/KohlerHECTOR/interpreter-py/blob/d66dbba40c6219790a7bf0bd26e622081127dce2/interpreter/policies.py) | `rule_tree` | `code_audited` | MIT | 15 | Interpretable and editable programmatic decision-tree RL policies (Kohler et al. 2024). Distills neural expert demonstrations offline into standalone axis-aligned (DTPolicy) or oblique (ObliqueDTPolicy) trees with zero runtime neural nets or LLMs. |
| [PiRL](https://github.com/VAIBHAV-2303/PiRL) | `1B_vision_control_games` | [`063aae2`](https://github.com/VAIBHAV-2303/PiRL/commit/063aae20cce2bfc2911e7aff59f4a688740c44da) · [Entry](https://github.com/VAIBHAV-2303/PiRL/blob/063aae20cce2bfc2911e7aff59f4a688740c44da/BipedalWalker/Bipedal.txt) | `rule_tree` | `code_audited` | MIT | 22 | Programmatically Interpretable Reinforcement Learning implementation for BipedalWalker, CartPole, and MountainCarContinuous. Represents RL controllers as readable DSL conditional expression trees rather than runtime neural policies. |
| [pi-PRL](https://github.com/RU-Automated-Reasoning-Group/pi-PRL) | `1B_vision_control_games` | [`93b3197`](https://github.com/RU-Automated-Reasoning-Group/pi-PRL/commit/93b3197b3a7ae667edfcc5d767d9e51153a12e1a) · [Entry](https://github.com/RU-Automated-Reasoning-Group/pi-PRL/blob/93b3197b3a7ae667edfcc5d767d9e51153a12e1a/mjrl/policies/gaussian_prog.py) | `python` | `code_audited` | MIT | 17 | ICLR 2022 Spotlight implementation of oracle-free Programmatic Reinforcement Learning (ProgPolicy) for continuous MuJoCo control (Ant Cross Maze, HalfCheetah Hurdle, Pusher), synthesizing structured symbolic policies with zero LLM calls. |
| [imodels](https://github.com/csinva/imodels) | `1A_chat_nlp_rules` | [`9486bdd`](https://github.com/csinva/imodels/commit/9486bdd56c426d2db5ff58092384d0da91afb334) · [Entry](https://github.com/csinva/imodels/blob/9486bdd56c426d2db5ff58092384d0da91afb334/imodels/rule_list/greedy_rule_list.py) | `rule_tree` | `code_audited` | MIT | 1,637 | Scikit-learn-compatible package of concise, human-auditable rule lists and shallow tree models (GreedyRuleList, OneR, FastFrugalTree, BayesianRuleList, FIGS, RuleFit) that replace black-box predictors with readable if-then rules and zero neural weights. |
| [Agent Humanoid Retargeter](https://github.com/skywalkertzh/agent-humanoid-retargeter) | `1B_vision_control_games` | [`44f03d4`](https://github.com/skywalkertzh/agent-humanoid-retargeter/commit/44f03d466a5478e0723f292db66b74b86e46e9c8) · [Entry](https://github.com/skywalkertzh/agent-humanoid-retargeter/blob/44f03d466a5478e0723f292db66b74b86e46e9c8/retargeter.py) | `python` | `code_audited` | MIT | 3 | Pure-code humanoid motion retargeter (LAFAN1 BVH to Unitree G1 29-DoF) developed via 12 iterations of closed-loop Heuristic Learning. Cuts stance foot skating 14–21x vs Sage Retarget at ~380 FPS single-thread CPU (2.62 ms/frame) with zero neural networks. |
| [InterpretML Glassbox (EBM & Trees)](https://github.com/interpretml/interpret) | `1C_systems_math_heuristics` | [`973ce93`](https://github.com/interpretml/interpret/commit/973ce933b16a6d5a87e731f11d4d0d7b8e273a7c) · [Entry](https://github.com/interpretml/interpret/blob/973ce933b16a6d5a87e731f11d4d0d7b8e273a7c/python/interpret-core/interpret/glassbox/_ebm.py) | `multi_lang` | `code_audited` | MIT | 7,015 | MIT-licensed C++/Python glassbox modeling suite anchored by Explainable Boosting Machines (EBM), transparent decision trees, linear models, and SkopeRules. Exports auditable additive bin-score tables and rules running with zero neural weights. |
<!-- AUTO-L1:END -->

### L2 · Code-Model Factories (Offline Evolutionary, Symbolic & World-Code Compilers)

<!-- AUTO-L2:START -->
| Project | Subcategory | Verified Commit / Entrypoint | Format | Tier | License | Stars | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| [OpenEvolve](https://github.com/algorithmicsuperintelligence/openevolve) | `2A_evolutionary_llm` | [`e01390d`](https://github.com/algorithmicsuperintelligence/openevolve/commit/e01390d5de247f74ad12d83c147a063e5819f632) · [Entry](https://github.com/algorithmicsuperintelligence/openevolve/blob/e01390d5de247f74ad12d83c147a063e5819f632/openevolve/controller.py) | `multi_lang` | `code_audited` | Apache-2.0 | 8,148 | Open-source AlphaEvolve evolutionary coding framework using MAP-Elites and LLMs offline to discover and save standalone best-program algorithms in Python, C++, Rust, or other languages. |
| [ShinkaEvolve](https://github.com/SakanaAI/ShinkaEvolve) | `2A_evolutionary_llm` | [`c0eeef7`](https://github.com/SakanaAI/ShinkaEvolve/commit/c0eeef7d873c42d8bbbe558b01b0aa52fadeefa7) · [Entry](https://github.com/SakanaAI/ShinkaEvolve/blob/c0eeef7d873c42d8bbbe558b01b0aa52fadeefa7/shinka/core/async_runner.py) | `python` | `code_audited` | Apache-2.0 | 1,640 | Sakana AI sample-efficient evolutionary program discovery framework using LLMs offline to iteratively mutate, evaluate, and save standalone Python algorithms. |
| [OpenAlpha_Evolve](https://github.com/shyamsaktawat/OpenAlpha_Evolve) | `2A_evolutionary_llm` | [`0389aea`](https://github.com/shyamsaktawat/OpenAlpha_Evolve/commit/0389aea0e0a745b61babdc0fdd18ac61098dfa84) · [Entry](https://github.com/shyamsaktawat/OpenAlpha_Evolve/blob/0389aea0e0a745b61babdc0fdd18ac61098dfa84/main.py) | `python` | `code_audited` | MIT | 1,065 | Lightweight AlphaEvolve-inspired Python evolutionary coding framework using LiteLLM offline to iteratively propose, test, and refine standalone algorithmic code. |
| [LLM4AD](https://github.com/Optima-CityU/LLM4AD) | `2A_evolutionary_llm` | [`511c5b5`](https://github.com/Optima-CityU/LLM4AD/commit/511c5b5173027640c38450d2041a5551a3cacffc) · [Entry](https://github.com/Optima-CityU/LLM4AD/blob/511c5b5173027640c38450d2041a5551a3cacffc/llm4ad/base/code.py) | `python` | `code_audited` | BSD-2-Clause | 818 | Unified Python platform for LLM-driven automated algorithm design (EoH, FunSearch, ReEvo, and others), isolating AST/code parsing and evaluation to export standalone heuristic functions. |
| [LLM4AD_Next](https://github.com/Optima-CityU/LLM4AD_Next) | `2A_evolutionary_llm` | [`1cd83f5`](https://github.com/Optima-CityU/LLM4AD_Next/commit/1cd83f521c0a76b912312e8641f71023dd6abd09) · [Entry](https://github.com/Optima-CityU/LLM4AD_Next/blob/1cd83f521c0a76b912312e8641f71023dd6abd09/src/llm4ad/llm4ad.py) | `python` | `code_audited` | BSD-3-Clause | 745 | Next-generation OpenLoopX / LLM4AD platform turning problem specifications into evolutionary algorithm search workflows that output standalone Python algorithms. |
| [EoH (Evolution of Heuristics)](https://github.com/FeiLiu36/EoH) | `2A_evolutionary_llm` | [`4725457`](https://github.com/FeiLiu36/EoH/commit/472545785c936dcfc863d2bc0d6109cf23c7ce62) · [Entry](https://github.com/FeiLiu36/EoH/blob/472545785c936dcfc863d2bc0d6109cf23c7ce62/eoh/src/eoh/eoh/eoh.py) | `python` | `code_audited` | MIT | 388 | ICML 2024 Evolution of Heuristics framework co-evolving natural-language thoughts and executable Python heuristic code strictly offline for combinatorial optimization tasks. |
| [ReEvo](https://github.com/ai4co/reevo) | `2A_evolutionary_llm` | [`6dce182`](https://github.com/ai4co/reevo/commit/6dce18257da5e11db2d138e417a2fffc5c72d05f) · [Entry](https://github.com/ai4co/reevo/blob/6dce18257da5e11db2d138e417a2fffc5c72d05f/reevo.py) | `python` | `code_audited` | MIT | 316 | NeurIPS 2024 reflective-evolution hyper-heuristic framework using short- and long-term LLM reflections offline to evolve standalone Python heuristics for routing and bin packing. |
| [LLaMEA](https://github.com/XAI-liacs/LLaMEA) | `2A_evolutionary_llm` | [`a7af6f1`](https://github.com/XAI-liacs/LLaMEA/commit/a7af6f17858423fbd87044aae0438695a02af595) · [Entry](https://github.com/XAI-liacs/LLaMEA/blob/a7af6f17858423fbd87044aae0438695a02af595/llamea/llamea.py) | `python` | `code_audited` | MIT | 140 | LLM-powered evolutionary algorithm generator with AST feature analysis and static checks that synthesizes and refines standalone Python metaheuristics offline. |
| [Evolution Kernel](https://github.com/Protocol-zero-0/evolution-kernel) | `2A_evolutionary_llm` | [`af2d87a`](https://github.com/Protocol-zero-0/evolution-kernel/commit/af2d87af3206b343eb98c1aa061d0e9ef8b03f40) · [Entry](https://github.com/Protocol-zero-0/evolution-kernel/blob/af2d87af3206b343eb98c1aa061d0e9ef8b03f40/evolution_kernel/governor.py) | `multi_lang` | `code_audited` | MIT | 328 | Sandboxed git-worktree evolution loop that proposes code changes offline, scores them against measurable goals, commits accepted winners to evolution/accepted, and rolls back regressions with an auditable ledger. |
| [ThetaEvolve](https://github.com/ypwang61/ThetaEvolve) | `2A_evolutionary_llm` | [`7c12898`](https://github.com/ypwang61/ThetaEvolve/commit/7c12898f5d7627af403e3aca643af76199fb5c20) · [Entry](https://github.com/ypwang61/ThetaEvolve/blob/7c12898f5d7627af403e3aca643af76199fb5c20/openevolve_adapted/openevolve/controller.py) | `python` | `code_audited` | Apache-2.0 | 187 | Test-time learning and RL evolution pipeline extending OpenEvolve/AlphaEvolve so smaller LLMs can discover standalone pure-Python solutions to open math optimization tasks such as circle packing. |
| [QuantEvolve](https://github.com/tarsyang/quantevolve) | `2A_evolutionary_llm` | [`2df1e85`](https://github.com/tarsyang/quantevolve/commit/2df1e85758620e8ac0ca88ffc428b379d6cb9620) · [Entry](https://github.com/tarsyang/quantevolve/blob/2df1e85758620e8ac0ca88ffc428b379d6cb9620/quantevolve/controller.py) | `python` | `code_audited` | Apache-2.0 | 58 | OpenEvolve fork tailored for quantitative trading strategy discovery, evolving Python strategy code offline against historical backtest metrics and exporting the best strategy file to output_dir/best/. |
| [PySR](https://github.com/astroautomata/PySR) | `2B_symbolic_tree_distill` | [`a306393`](https://github.com/astroautomata/PySR/commit/a306393b1888d72fefab6c44b8ba3246a7c8fa67) · [Entry](https://github.com/astroautomata/PySR/blob/a306393b1888d72fefab6c44b8ba3246a7c8fa67/pysr/export.py) | `symbolic_formula` | `code_audited` | Apache-2.0 | 4,413 | High-performance multi-population evolutionary symbolic regression library in Python and Julia that exports standalone closed-form equations to SymPy, NumPy lambdas, LaTeX, JAX, or PyTorch. |
| [SymTorch](https://github.com/astroautomata/SymTorch) | `2B_symbolic_tree_distill` | [`c0a7477`](https://github.com/astroautomata/SymTorch/commit/c0a7477cdfb01056fa8833bdf2b04c4ecf7ab1c8) · [Entry](https://github.com/astroautomata/SymTorch/blob/c0a7477cdfb01056fa8833bdf2b04c4ecf7ab1c8/src/symtorch/SymbolicModel.py) | `symbolic_formula` | `code_audited` | MIT | 324 | Symbolic distillation wrapper for PyTorch that fits PySR equations to neural network blocks and exposes switch_to_symbolic() and get_symbolic_function() for standalone equation execution. |
| [LLM-SR](https://github.com/deep-symbolic-mathematics/LLM-SR) | `2B_symbolic_tree_distill` | [`41c2123`](https://github.com/deep-symbolic-mathematics/LLM-SR/commit/41c212312df6c16d936c9cb395356a62774c47e3) · [Entry](https://github.com/deep-symbolic-mathematics/LLM-SR/blob/41c212312df6c16d936c9cb395356a62774c47e3/llmsr/pipeline.py) | `symbolic_formula` | `code_audited` | MIT | 294 | ICLR 2025 Oral framework using LLMs offline to propose scientific equation skeletons paired with numerical parameter optimization, yielding standalone Python/NumPy closed-form equations. |
| [Deep Symbolic Optimization (DSO)](https://github.com/dso-org/deep-symbolic-optimization) | `2B_symbolic_tree_distill` | [`8348d5b`](https://github.com/dso-org/deep-symbolic-optimization/commit/8348d5b08d1eef6170fdbfd222a492ded990ea12) · [Entry](https://github.com/dso-org/deep-symbolic-optimization/blob/8348d5b08d1eef6170fdbfd222a492ded990ea12/dso/dso/program.py) | `symbolic_formula` | `code_audited` | BSD-3-Clause | 743 | Risk-seeking RL symbolic optimization framework discovering tractable mathematical expressions and symbolic RL control policies convertible to standalone SymPy expressions via Program.sympy_expr(). |
| [gplearn](https://github.com/trevorstephens/gplearn) | `2B_symbolic_tree_distill` | [`0390aea`](https://github.com/trevorstephens/gplearn/commit/0390aea8639ce5f6c0b388400e07b58c05acad6a) · [Entry](https://github.com/trevorstephens/gplearn/blob/0390aea8639ce5f6c0b388400e07b58c05acad6a/gplearn/_program.py) | `rule_tree` | `code_audited` | BSD-3-Clause | 1,905 | Pure-Python genetic programming library with a scikit-learn API that evolves explicit symbolic expression trees for regression, classification, and feature generation with Graphviz tree export. |
| [pyoperon](https://github.com/heal-research/pyoperon) | `2B_symbolic_tree_distill` | [`dbbf47b`](https://github.com/heal-research/pyoperon/commit/dbbf47b9919934c9d4fd7c43f4a7dc614ae8e72e) · [Entry](https://github.com/heal-research/pyoperon/blob/dbbf47b9919934c9d4fd7c43f4a7dc614ae8e72e/pyoperon/sklearn.py) | `symbolic_formula` | `code_audited` | MIT | 84 | Python bindings and scikit-learn estimator for the C++ Operon symbolic regression engine, exporting explicit closed-form equation strings via SymbolicRegressor.get_model_string(). |
| [DreamCoder (ec)](https://github.com/ellisk42/ec) | `2B_symbolic_tree_distill` | [`cb0e63f`](https://github.com/ellisk42/ec/commit/cb0e63f5c33cd2de360b791038b0f5272750270e) · [Entry](https://github.com/ellisk42/ec/blob/cb0e63f5c33cd2de360b791038b0f5272750270e/dreamcoder/program.py) | `multi_lang` | `code_audited` | MIT | 574 | Wake-sleep program induction framework combining enumerative search and library compression (Python, OCaml, Rust) to discover reusable symbolic lambda-calculus programs across domains. |
| [WorldCoder](https://github.com/haotang1995/WorldCoder) | `2C_world_trace_compiler` | [`9d9fc8d`](https://github.com/haotang1995/WorldCoder/commit/9d9fc8d55b7537e2cc1e667a13185a0f2c9d9404) · [Entry](https://github.com/haotang1995/WorldCoder/blob/9d9fc8d55b7537e2cc1e667a13185a0f2c9d9404/worldcoder/agent/agent.py) | `python` | `code_audited` | MIT | 25 | Model-based agent framework that synthesizes executable Python transition and reward world models from interaction logs, then plans over them with BFS/MCTS search. |
| [PoE-World](https://github.com/topwasu/poe-world) | `2C_world_trace_compiler` | [`b499fb1`](https://github.com/topwasu/poe-world/commit/b499fb16a60793840a8ad97b3739518c7505ca3a) · [Entry](https://github.com/topwasu/poe-world/blob/b499fb16a60793840a8ad97b3739518c7505ca3a/agents/agent.py) | `python` | `code_audited` | MIT | 60 | NeurIPS 2025 Spotlight framework representing Atari/complex environment dynamics as products of synthesized Python programmatic experts (e.g., pong_world_model_seed0.txt) paired with MCTS planning. |
| [autocompile](https://github.com/mirkokiefer/autocompile) | `2C_world_trace_compiler` | [`b168d67`](https://github.com/mirkokiefer/autocompile/commit/b168d6760213b489e2fb2f5571f5d4e6d648dee8) · [Entry](https://github.com/mirkokiefer/autocompile/blob/b168d6760213b489e2fb2f5571f5d4e6d648dee8/rules/mine_patterns.lp) | `asp_logic` | `code_audited` | MIT | 6 | Answer Set Programming (Clingo) workflow trace compiler that mines invariant tools, parallel groups, dependencies, and conflict-resolved orderings from agent traces into deterministic executable job specs. |
<!-- AUTO-L2:END -->

---

## Why Disqualified? (Explicit Boundary Ledger)

To keep the boundary razor-sharp, projects that still run neural networks at inference time, rely on hidden cloud LLM fallbacks, or only synthesize RL reward functions for neural policies are explicitly documented in [`data/disqualified.json`](./data/disqualified.json):

<!-- AUTO-DISQUALIFIED:START -->
| Category | Examples | Reason |
| :--- | :--- | :--- |
| `local_neural_inference` | Ollama, llama.cpp, GGUF, MLX-LM, vLLM | $0 cloud API bill != 0 neural weights. Local serving still loads gigabytes of opaque quantized weights and executes billions of floating-point matrix multiplications per query at runtime. |
| `reward_shaping_for_nn` | NVIDIA Eureka | Uses LLMs offline to author Python reward functions, yet the artifact deployed to production is still a trained PPO neural network policy checkpoint rather than auditable pure code. |
| `online_llm_tool_calling` | ViperGPT (cvlab-columbia/viper), VisProg (allenai/visprog), CodeAct | Calls an LLM dynamically on every incoming query to generate and execute Python (and, in ViperGPT/VisProg, invokes pretrained vision backbones at runtime). Token spend shifts to per-query codegen instead of disappearing at compile-time. |
| `neural_inference_optimization` | vLLM (PagedAttention), SnapKV, LLMLingua, Medusa | Reduces prompt tokens, KV-cache footprint, or decoding steps through pruning and speculative decoding, yet every request still executes neural transformer forward passes over model weights. |
| `hybrid_runtime_cascade` | RouteLLM, FrugalGPT, confidence-gated cascade routers | Serves easy traffic cheaply while escalating low-confidence or hard queries back to a live LLM API or neural model at runtime. Any hidden neural fallback breaks CodeModels's 0-token, 0-network guarantee. |
| `embedded_neural_weights` | MLP/CNN weights packed in .npz, .npy, .bin, or hardcoded float arrays | Serializing dense neural layer matrices into NumPy archives, raw binary blobs, or massive Python float literals and running pure-Python dot-product loops still ships black-box neural weights disguised as dependency-free code. |
| `opaque_tree_ensembles` | 1,000+ tree XGBoost, LightGBM, or CatBoost ensembles | Ensembles with thousands of trees and tens of thousands of opaque split thresholds defeat human line-by-line auditability. CodeModels accepts only compact, explicit, human-reviewable shallow rule trees. |
| `exact_lookup_caches` | >64KB precomputed input->output dicts, giant JSON tables, VCR response cassettes | Memorizing vast input-to-output dictionaries or replaying recorded HTTP cassettes caches fixed answers instead of learning generalizable rules or algorithms, failing on unseen inputs. |
| `physics_simulator_without_policy` | sail-sg/envpool (C++ engine), Farama-Foundation/Gymnasium, MuJoCo | Simulating physics or stepping environments in C++ provides a world engine, not an AI policy. CodeModels indexes only standalone pure-Python heuristic policies (such as envpool/atari/_*.py), never the simulator engine itself. |
| `prompt_only_orchestration` | Uncompiled DSPy programs, LangGraph pipelines, TextGrad, prompt template packs | Prompt packs and agent-graph frameworks orchestrate or optimize text around live LLM calls. Without a standalone export step that emits a 0-token, 0-weight executable, runtime cost remains tied to model APIs. |
<!-- AUTO-DISQUALIFIED:END -->

---

## Contributing & License

Contributions are welcome! Every new `L1` submission in [`data/catalog.json`](./data/catalog.json) must include a `verified_commit`, an exact `artifact_entrypoint_url`, and pass `PYTHONPATH=src python3 -m codemodels validate` in CI. See [CONTRIBUTING.md](./CONTRIBUTING.md) and [LICENSE](./LICENSE) (MIT).
