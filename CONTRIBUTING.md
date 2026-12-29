# Contributing to CodeModels

> **Compile-Time AI, Runtime Pure Code — 0 Weights · 0 API Tokens**
> 离线借 AI 炼出纯代码模型，上线 0 权重 · 0 Token 推理

Thank you for helping curate auditable, zero-weight pure-code models in `Harzva/CodeModels`.

---

## 1. Inclusion Bar: L1 vs L2

Every entry in `data/catalog.json` must prove a strict compile-time vs. runtime separation: AI, LLMs, or search may run **offline at compile-time**, while the deployed artifact executes with **0 API tokens, 0 neural forward passes, and 0 network calls**.

- **`L1_artifact` (Pure-Code Artifacts)** — Frozen, human-auditable code, closed-form symbolic formulas, or shallow explicit rule trees ready to deploy directly.
  - Subcategories: `1A_chat_nlp_rules`, `1B_vision_control_games`, `1C_systems_math_heuristics`
- **`L2_factory` (Offline Factories)** — Frameworks that spend LLM tokens, evolutionary search, or symbolic/trace compilation compute strictly at build time and export standalone L1 pure-code artifacts.
  - Subcategories: `2A_evolutionary_llm`, `2B_symbolic_tree_distill`, `2C_world_trace_compiler`

Verification tiers (`verification_tier`):
- `benchmarked_m1max` — End-to-end runtime benchmark recorded in `benchmarks/results/`.
- `smoke_reproduced` — Local execution smoke-test passed with zero network/weights.
- `code_audited` — Source tree, entrypoint, commit SHA, and runtime boundary audited against the repository.

---

## 2. Disqualified Anti-Patterns

Do **not** submit repositories that fall into `data/disqualified.json`:

1. **Local quantized LLMs** (`Ollama`, `llama.cpp`, `GGUF`, `MLX-LM`, `vLLM`) — `$0` cloud API bill is not `0` neural weights.
2. **LLM reward shaping for neural RL** (e.g., `NVIDIA Eureka`) — Deployed policy is still a trained neural network checkpoint.
3. **Online LLM code-gen / tool-calling per query** (e.g., `ViperGPT`, `VisProg`, `CodeAct`) — Calls an LLM at runtime for every query.
4. **KV-cache / token pruning / speculative decoding** — Reduces FLOPs/tokens but still runs full transformer inference.
5. **Hybrid LLM-fallback routers** (`RouteLLM`, `FrugalGPT`, cascade routers) — Escalates hard inputs to live LLMs or neural models.
6. **Binary weight smuggling** — Shipping neural weights in `.npz`, `.npy`, `.bin`, or float arrays disguised as pure Python.
7. **Massive opaque GBDT forests** — Ensembles with thousands of trees/splits that defeat human auditability.
8. **`>64KB` exact memoization / response caches** — Lookup cassettes or hardcoded I/O tables instead of generalizable code/rules.
9. **Raw RL simulators without policy code** — Physics/environment engines alone (e.g., `Gymnasium`, `MuJoCo`, or raw C++ `EnvPool`).
10. **Prompt-only templates / agent graphs without standalone export** — Uncompiled `DSPy`, `LangGraph`, `TextGrad`, or prompt packs.

---

## 3. Required Entry Fields & Pinning Rules

Entries in `data/catalog.json` must satisfy `contracts/catalog.schema.json`. All 22 fields are required:

- Identity & links: `id` (`^[a-z0-9][a-z0-9-]{1,48}$`, unique), `name`, `repo_full_name` (`owner/repo`), `repo_url` (`https://github.com/owner/repo`)
- Classification: `tier`, `subcategory`, `verification_tier`
- Pinned provenance:
  - `verified_commit`: lowercase hex commit SHA (use the **full 40-char SHA** from `commits/HEAD`; schema allows 7–40 chars).
  - `artifact_entrypoint_url`: must point to the **specific** artifact file or directory pinned to that exact commit:
    - `https://github.com/<owner>/<repo>/blob/<verified_commit>/<path>`
    - `https://github.com/<owner>/<repo>/tree/<verified_commit>/<path>`
    - Do not use a bare repository root URL or a mutable branch name like `main`.
- Artifact metadata: `artifact_format` (`python`, `c_cpp`, `assembly`, `symbolic_formula`, `rule_tree`, `asp_logic`, `multi_lang`), `language`, `license` (SPDX ID or verified license label), `stars` (integer `>= 0`), `pushed_at` (`YYYY-MM-DD`)
- Locked runtime invariants:
  - `runtime_tokens: 0`
  - `runtime_nn_weights: false`
  - `runtime_network: false`
  - `exports_standalone_code: true`
- Copy & usage: `summary_en` (`>= 15` chars), `summary_zh` (`>= 10` chars), `deploy_cmd` (`>= 5` chars), `tags` (non-empty string array, each `>= 2` chars)

---

## 4. Honesty Standards: `runtime_caveat` & `static_lookup_note`

If a repository mixes pure-code artifacts with non-qualifying components, or loads static non-neural tables, disclose it plainly:

- **`static_lookup_note`** — Use when an L1 entry reads static, non-neural artifacts (for example, closed-form linear ridge coefficients or pattern lookup tables). State the exact file size, mathematical structure, and confirmation of zero neural layers and zero gradient descent.
- **`runtime_caveat`** — Use when a repository contains extra components outside CodeModels's scope (e.g., an RL simulator surrounding pure-Python heuristic policies) or an optional online repair/fallback mode (e.g., invoking an LLM only on novel transitions).

Do not hide caveats to make a project look cleaner. Accurate boundaries keep the index trustworthy.

---

## 5. Local Verification Commands

Run all checks from the repository root before opening a pull request:

```bash
# 1. Validate catalog schema, disqualified list, privacy hygiene, and live GitHub URLs/SHAs
python3 scripts/audit_catalog.py --live

# 2. Run the CodeModels CLI gate validator
PYTHONPATH=src python3 -m codemodels validate

# 3. Run unit tests
python3 -m unittest discover -s tests -v
```

Notes:
- `scripts/audit_catalog.py` uses only the Python 3.9+ standard library and automatically uses `gh api` when available (falling back to `urllib` HTTP checks otherwise).
- Never commit local absolute paths, usernames, API keys, tokens, or `.env` files.

---

## 6. PR Checklist

- [ ] Entry clearly fits `L1_artifact` or `L2_factory` and matches none of the 10 disqualified anti-patterns.
- [ ] `verified_commit` is a full 40-char lowercase hex SHA confirmed live on GitHub.
- [ ] `artifact_entrypoint_url` uses `blob/<verified_commit>/<path>` or `tree/<verified_commit>/<path>` pointing to the real artifact or export entrypoint.
- [ ] `stars`, `pushed_at`, `language`, and `license` reflect current repository metadata.
- [ ] `runtime_tokens: 0`, `runtime_nn_weights: false`, `runtime_network: false`, and `exports_standalone_code: true`.
- [ ] `runtime_caveat` and/or `static_lookup_note` added wherever partial scope, static tables, or optional online modes exist.
- [ ] `python3 scripts/audit_catalog.py --live` exits `0`.
- [ ] `PYTHONPATH=src python3 -m codemodels validate` exits `0`.
- [ ] Zero private machine paths, usernames, or tokens in any changed file.

---

## 中文贡献指南摘要

1. **收录标准**：仅收录「离线编译期使用 AI / 搜索 / 蒸馏，部署期纯代码运行（0 API Token、0 神经网络前向、0 外网请求）」的项目。
   - **`L1_artifact`**：可直接部署的冻结源码、闭式公式或浅层显式规则树。
   - **`L2_factory`**：仅在离线阶段消耗大模型或搜索算力，并能导出独立 L1 纯代码产物的框架。
2. **明确拒收**：本地量化大模型（Ollama / llama.cpp）、仅生成奖励函数的神经网络 RL、按请求在线调用 LLM 的代码工具、KV-cache 裁剪 / 投机解码、LLM 兜底路由、`.npz`/`.npy` 夹带权重、超大规模黑盒 GBDT、`>64KB` 纯记忆查表、无策略代码的纯仿真器，以及无独立导出边界的 Prompt/Agent 模板。
3. **固定引用与字段**：每条记录必须通过 `contracts/catalog.schema.json` 校验；`verified_commit` 推荐使用完整 40 位小写十六进制 SHA，`artifact_entrypoint_url` 必须锁定该 SHA 并指向具体源码文件或目录（`blob/<sha>/<path>` 或 `tree/<sha>/<path>`），不得只填仓库根目录或可变分支名。
4. **诚实披露**：涉及闭式静态表（非神经网络、无梯度下降）请填写 `static_lookup_note`；涉及混有仿真器框架或可选在线 LLM 修复路径的项目，请填写 `runtime_caveat`。
5. **提交前必跑**：
   - `python3 scripts/audit_catalog.py --live`
   - `PYTHONPATH=src python3 -m codemodels validate`
   - `python3 -m unittest discover -s tests -v`
6. **隐私红线**：禁止在任何提交文件中写入本机绝对路径、用户名、Token 或密钥。
