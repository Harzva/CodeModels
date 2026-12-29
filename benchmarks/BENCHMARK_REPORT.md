# CodeModels — Apple M1 Max Benchmark Report

> **Compile-Time AI, Runtime Pure Code — 0 Weights · 0 API Tokens**

- **Repository**: `Harzva/CodeModels` (https://github.com/Harzva/CodeModels)
- **Receipt schema**: `zerotokenhub.m1max_receipt.v1` (`is_mock: false`)
- **Generated at**: `2026-12-29T04:38:41Z`
- **Total wall clock**: `309.73 s`
- **Receipt SHA-256**: `8e9e0c3b11c59bc71900500f9fa3d8bdd18caaba0259113207bbe31fc3d8274d`

## 1. Hardware & Runtime Versions

| Field | Value |
| :--- | :--- |
| Chip | Apple M1 Max (arm64) |
| OS | macOS 26.6.2 (25G83) |
| Unified Memory | 32.0 GB |
| Stdlib Python (`pure_code`) | `3.9.6` |
| PyTorch Python (`cpu` / `mps`) | `3.12.13` |
| PyTorch Version | `2.15.0` |
| NumPy Version | `2.5.5` |
| MPS Available | `true` |

## 2. Darwin Peak RSS Calibration Proof

On macOS (Darwin), `maximum resident set size` reported by `time -l` is in **Bytes** (not KiB).
Before measuring any arena, `run_m1max.py` allocates and page-touches a 64 MiB `bytearray` and asserts `< 10.0%` error.

| Allocated | Baseline RSS | Probe RSS | Measured Delta | Relative Error | Passed |
| :---: | :---: | :---: | :---: | :---: | :---: |
| 64.0 MiB | 8.312 MiB | 72.375 MiB | 64.062 MiB | 0.098% | `true` |

## 3. Three-Arena Summary (Speedup vs Fastest PyTorch Device)

| Arena | Pure Code P50 | Fastest PyTorch Device | Fastest NN P50 | Speedup (Pure vs NN) | Pure Code Peak RSS | Fastest NN Peak RSS | Artifact LOC | Offline Proven |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Online Bin Packing (Weibull-5k) | 0.261 us | `CPU` | 16.96 us | **64.9x** | 9.95 MiB | 207.47 MiB | 44 | `true` |
| CartPole-v1 Control (100 seeds) | 0.315 us | `CPU` | 17.25 us | **54.7x** | 9.89 MiB | 207.62 MiB | 42 | `true` |
| Feynman I.29.16 Symbolic Law (10k pts) | 0.478 us | `CPU` | 17.17 us | **35.9x** | 10.03 MiB | 205.89 MiB | 35 | `true` |

## 4. Per-Arena Three-Way Showdown

### Online Bin Packing (Weibull-5k) (`online_bin_packing`)

- **Artifact**: `benchmarks/artifacts/bin_packing_policy.py` (44 non-comment LOC, SHA-256 `14b50bd2c4680da0...`)
- **Compile Budget (`T_compile`)**: Offline Evolutionary Heuristic Search (FunSearch-style) — `42,000` tokens, `$0.18` est., breakeven at **`5,406` calls**
- **Fastest PyTorch Device**: `CPU` (**64.9x** faster than fastest PyTorch device on P50 latency)

| Runtime | Quality | Cold Start P50 / P95 | Latency P50 / P95 / P99 | Peak RSS | Cost / 10k calls | Tokens / 10k calls | Samples |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Pure Code (`stdlib`)** | 3.30% excess bins | 41.12 ms / 64.42 ms | 0.261 us / 0.488 us / 3.210 us | 9.95 MiB | $0.0000 | 0 | 1,157,568 (k=64) |
| PyTorch CPU (trained 64x64 MLP) | 4.41% excess bins | 2,686.01 ms / 6,334.06 ms | 16.96 us / 24.88 us / 182.59 us | 207.47 MiB | $0.0000 | 0 | 50,000 |
| PyTorch MPS (trained 64x64 MLP) | 4.41% excess bins | 3,029.30 ms / 5,549.37 ms | 422.40 us / 1,971.9 us / 2,808.9 us | 347.36 MiB | $0.0000 | 0 | 5,000 |
| Cloud Flash API (ref ledger) | reference | n/a | 380,000.0 us (ref) | n/a (remote) | $0.3330 | 750,000 | 75 tok/call |

- **Online Heuristic Baselines** (5 seeds × 5,000 Weibull(3,45) items): First-Fit = `4.94%` excess (2109.4 bins), Best-Fit = `4.41%` excess (2098.8 bins), Pure-Code Artifact = `3.30%` excess (2076.4 bins).

- **Transparent Cloud Token Ledger**: `in=63 tok` (251 chars), `out=12 tok` (48 chars) via `ceil(len(text) / 4)`; priced at `$0.30/1M` in and `$1.20/1M` out (`$0.000033/call`). Reference Flash API median latency (not a live HTTP call).

### CartPole-v1 Control (100 seeds) (`cartpole_control`)

- **Artifact**: `benchmarks/artifacts/cartpole_policy.py` (42 non-comment LOC, SHA-256 `f9b892f507721865...`)
- **Compile Budget (`T_compile`)**: Offline LQR / Closed-Form Policy Distillation — `18,000` tokens, `$0.08` est., breakeven at **`4,302` calls**
- **Fastest PyTorch Device**: `CPU` (**54.7x** faster than fastest PyTorch device on P50 latency)

| Runtime | Quality | Cold Start P50 / P95 | Latency P50 / P95 / P99 | Peak RSS | Cost / 10k calls | Tokens / 10k calls | Samples |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Pure Code (`stdlib`)** | 500.0/500 (100%) | 44.27 ms / 75.32 ms | 0.315 us / 0.395 us / 1.925 us | 9.89 MiB | $0.0000 | 0 | 1,256,896 (k=64) |
| PyTorch CPU (trained 64x64 MLP) | 500.0/500 (100%) | 2,686.01 ms / 6,334.06 ms | 17.25 us / 27.46 us / 167.84 us | 207.62 MiB | $0.0000 | 0 | 50,000 |
| PyTorch MPS (trained 64x64 MLP) | 500.0/500 (100%) | 3,029.30 ms / 5,549.37 ms | 370.00 us / 2,164.9 us / 4,242.1 us | 347.69 MiB | $0.0000 | 0 | 5,000 |
| Cloud Flash API (ref ledger) | reference | n/a | 380,000.0 us (ref) | n/a (remote) | $0.1860 | 500,000 | 50 tok/call |

- **CartPole-v1 Solve Stats** (100 fixed seeds `0..99`, max 500 steps): `100/100` solved (100.0%), min steps `500`.

- **Transparent Cloud Token Ledger**: `in=46 tok` (181 chars), `out=4 tok` (13 chars) via `ceil(len(text) / 4)`; priced at `$0.30/1M` in and `$1.20/1M` out (`$0.000019/call`). Reference Flash API median latency (not a live HTTP call).

### Feynman I.29.16 Symbolic Law (10k pts) (`feynman_symbolic`)

- **Artifact**: `benchmarks/artifacts/feynman_formula.py` (35 non-comment LOC, SHA-256 `324ee86a9726f25b...`)
- **Compile Budget (`T_compile`)**: Offline Symbolic Regression — `12,000` tokens, `$0.05` est., breakeven at **`2,526` calls**
- **Fastest PyTorch Device**: `CPU` (**35.9x** faster than fastest PyTorch device on P50 latency)

| Runtime | Quality | Cold Start P50 / P95 | Latency P50 / P95 / P99 | Peak RSS | Cost / 10k calls | Tokens / 10k calls | Samples |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Pure Code (`stdlib`)** | R2=1.000000 (MSE=0.00e+00) | 48.20 ms / 86.08 ms | 0.478 us / 2.090 us / 5.715 us | 10.03 MiB | $0.0000 | 0 | 631,360 (k=64) |
| PyTorch CPU (trained 64x64 MLP) | R2=0.9992 (MSE=3.21e-03) | 2,686.01 ms / 6,334.06 ms | 17.17 us / 57.21 us / 284.92 us | 205.89 MiB | $0.0000 | 0 | 50,000 |
| PyTorch MPS (trained 64x64 MLP) | R2=0.9992 (MSE=3.21e-03) | 3,029.30 ms / 5,549.37 ms | 470.83 us / 2,465.0 us / 5,521.4 us | 347.59 MiB | $0.0000 | 0 | 5,000 |
| Cloud Flash API (ref ledger) | reference | n/a | 380,000.0 us (ref) | n/a (remote) | $0.1980 | 510,000 | 51 tok/call |

- **Feynman I.29.16 Holdout Precision** (10,000 points): MSE = `0.000e+00`, Max Abs Error = `0.000e+00`.

- **Transparent Cloud Token Ledger**: `in=46 tok` (181 chars), `out=5 tok` (17 chars) via `ceil(len(text) / 4)`; priced at `$0.30/1M` in and `$1.20/1M` out (`$0.000020/call`). Reference Flash API median latency (not a live HTTP call).

## 5. Flagship Real-World Repository Probe

| Repository | Commit | Python | Stdlib Only | LOC | Weight Files | Cold Start P50 / P95 | Reply Latency P50 / P95 | Peak RSS | Prompts | 3-Seed Deterministic |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `huggingface/pybot` | `7d63c7f` | `3.9.6` | `true` | 586,266 | 0 | 12,533.57 ms / 17,261.54 ms | 624.03 ms / 1,115.31 ms | 167.33 MiB | 20 | `true` |

> **Empirical takeaway**: Pure stdlib Python rule engine with 586266 non-blank Python lines across 530 files (109 bot modules, 97 handlers, 16 observers). 0 model weight files and 0 network imports detected. Warm module import took 8823 ms; single-turn latency reflects fresh empty memory per prompt across 20 prompts (20/20 non-empty replies across 2 modules). 3 fresh subprocesses with --seed 0 and PYTHONHASHSEED=11/22/33 were byte-for-byte identical. Varying explicit --seed (0/1/2) produced identical outputs across the 20 prompts.

## 6. Measurement Discipline & Reproducibility

- Cold start: discard `1` warmup process, measure `N=21` fresh subprocess spawns. PyTorch CPU/MPS cold-start is measured once per device on the identical 4,545-parameter `MLP(4->64->SiLU->64->SiLU->1)` checkpoint shared across all three arenas (pure-code cold-start is measured per arena).
- Latency: `500` warmup calls, `gc.disable()`, `torch.set_num_threads(1)`, `torch.inference_mode()`, MPS synchronized on every call, input tensors preallocated on target device.
- All PyTorch comparisons load the **exact same trained `64x64` SiLU MLP weights** on both CPU and MPS (never random weights).
- Canonical receipt hash rule: SHA-256 of UTF-8 `json.dumps(receipt_without_receipt_sha256, sort_keys=True, separators=(',', ':'), ensure_ascii=False)`.
- Note: `compile_tokens` / `compile_cost_usd` are transparent estimated offline synthesis budgets; `cloud_llm_api` costs and latency are transparent reference ledgers rather than live network bills.

```bash
ZTH_TORCH_PYTHON=<path-to-torch-python> ZTH_CACHE_DIR=<external-cache-dir> \
  python3 benchmarks/run_m1max.py --verify
```
