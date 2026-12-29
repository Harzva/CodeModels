# CodeModels — Apple M1 Max 实测基准报告

> **离线借 AI 炼出纯代码模型，上线 0 权重 · 0 Token 推理**

- **仓库**: `Harzva/CodeModels` (https://github.com/Harzva/CodeModels)
- **回执 Schema**: `zerotokenhub.m1max_receipt.v1`（`is_mock: false`）
- **生成时间**: `2026-12-29T04:38:41Z`
- **总耗时**: `309.73 s`
- **回执 SHA-256**: `8e9e0c3b11c59bc71900500f9fa3d8bdd18caaba0259113207bbe31fc3d8274d`

## 1. 测试硬件与运行时版本

| 项目 | 数值 |
| :--- | :--- |
| 芯片 | Apple M1 Max (arm64) |
| 系统 | macOS 26.6.2 (25G83) |
| 统一内存 | 32.0 GB |
| 纯标准库 Python（`pure_code`） | `3.9.6` |
| PyTorch Python（`cpu` / `mps`） | `3.12.13` |
| PyTorch 版本 | `2.15.0` |
| NumPy 版本 | `2.5.5` |
| MPS 可用 | `true` |

## 2. Darwin 峰值内存（RSS）校准证明

macOS（Darwin）下 `time -l` 输出的 `maximum resident set size` 单位为 **Bytes**（字节），而非 KiB。
正式测量前，脚本会分配并逐页写入 64 MiB `bytearray`，校验实测增量误差 `< 10.0%`。

| 目标分配 | 基线 RSS | 探针 RSS | 实测增量 | 相对误差 | 通过 |
| :---: | :---: | :---: | :---: | :---: | :---: |
| 64.0 MiB | 8.312 MiB | 72.375 MiB | 64.062 MiB | 0.098% | `true` |

## 3. 三大赛道总览（对比更快的 PyTorch 设备）

| 赛道 | 纯代码 P50 | 更快 PyTorch 设备 | 更快 NN P50 | 加速比（纯代码 vs NN） | 纯代码峰值 RSS | 更快 NN 峰值 RSS | 代码行数 | 离线证明 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 在线装箱组合优化（Weibull 5,000 件） | 0.261 us | `CPU` | 16.96 us | **64.9x** | 9.95 MiB | 207.47 MiB | 44 | `true` |
| CartPole-v1 倒立摆控制（100 种子） | 0.315 us | `CPU` | 17.25 us | **54.7x** | 9.89 MiB | 207.62 MiB | 42 | `true` |
| 费曼物理定律 I.29.16 符号回归（10,000 点） | 0.478 us | `CPU` | 17.17 us | **35.9x** | 10.03 MiB | 205.89 MiB | 35 | `true` |

## 4. 分赛道三方同台实测

### 在线装箱组合优化（Weibull 5,000 件）（`online_bin_packing`）

- **纯代码产物**: `benchmarks/artifacts/bin_packing_policy.py`（44 行非注释代码，SHA-256 `14b50bd2c4680da0...`）
- **编译期预算（`T_compile`）**: Offline Evolutionary Heuristic Search (FunSearch-style) — 估算 `42,000` tokens，约 `$0.18`，回本调用次数 **`5,406` 次**
- **更快的 PyTorch 设备**: `CPU`（P50 延迟相比更快设备提速 **64.9x**）

| 运行时 | 质量 | 冷启动 P50 / P95 | 延迟 P50 / P95 / P99 | 峰值 RSS | 万次费用 | 万次 Token | 采样数 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **纯代码（`stdlib`）** | 3.30% excess bins | 41.12 ms / 64.42 ms | 0.261 us / 0.488 us / 3.210 us | 9.95 MiB | $0.0000 | 0 | 1,157,568 (k=64) |
| PyTorch CPU（实训 64x64 MLP） | 4.41% excess bins | 2,686.01 ms / 6,334.06 ms | 16.96 us / 24.88 us / 182.59 us | 207.47 MiB | $0.0000 | 0 | 50,000 |
| PyTorch MPS（实训 64x64 MLP） | 4.41% excess bins | 3,029.30 ms / 5,549.37 ms | 422.40 us / 1,971.9 us / 2,808.9 us | 347.36 MiB | $0.0000 | 0 | 5,000 |
| 云端 Flash API（透明参考账本） | 参考基线 | n/a | 380,000.0 us (参考) | n/a (云端) | $0.3330 | 750,000 | 75 tok/次 |

- **在线装箱基线**（5 种子 × 5,000 件 Weibull(3,45)）：First-Fit = `4.94%` 多余箱（2109.4 箱），Best-Fit = `4.41%` 多余箱（2098.8 箱），纯代码产物 = `3.30%` 多余箱（2076.4 箱）。

- **透明云端 Token 账本**：`in=63 tok`（251 字符），`out=12 tok`（48 字符），公式 `ceil(len(text) / 4)`；按输入 `$0.30/1M`、输出 `$1.20/1M` 计算（`$0.000033/次`）。延迟为 Flash 档参考值，非实时公网请求。

### CartPole-v1 倒立摆控制（100 种子）（`cartpole_control`）

- **纯代码产物**: `benchmarks/artifacts/cartpole_policy.py`（42 行非注释代码，SHA-256 `f9b892f507721865...`）
- **编译期预算（`T_compile`）**: Offline LQR / Closed-Form Policy Distillation — 估算 `18,000` tokens，约 `$0.08`，回本调用次数 **`4,302` 次**
- **更快的 PyTorch 设备**: `CPU`（P50 延迟相比更快设备提速 **54.7x**）

| 运行时 | 质量 | 冷启动 P50 / P95 | 延迟 P50 / P95 / P99 | 峰值 RSS | 万次费用 | 万次 Token | 采样数 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **纯代码（`stdlib`）** | 500.0/500 (100%) | 44.27 ms / 75.32 ms | 0.315 us / 0.395 us / 1.925 us | 9.89 MiB | $0.0000 | 0 | 1,256,896 (k=64) |
| PyTorch CPU（实训 64x64 MLP） | 500.0/500 (100%) | 2,686.01 ms / 6,334.06 ms | 17.25 us / 27.46 us / 167.84 us | 207.62 MiB | $0.0000 | 0 | 50,000 |
| PyTorch MPS（实训 64x64 MLP） | 500.0/500 (100%) | 3,029.30 ms / 5,549.37 ms | 370.00 us / 2,164.9 us / 4,242.1 us | 347.69 MiB | $0.0000 | 0 | 5,000 |
| 云端 Flash API（透明参考账本） | 参考基线 | n/a | 380,000.0 us (参考) | n/a (云端) | $0.1860 | 500,000 | 50 tok/次 |

- **CartPole-v1 求解统计**（固定种子 `0..99`，上限 500 步）：满分 `100/100`（100.0%），最低步数 `500`。

- **透明云端 Token 账本**：`in=46 tok`（181 字符），`out=4 tok`（13 字符），公式 `ceil(len(text) / 4)`；按输入 `$0.30/1M`、输出 `$1.20/1M` 计算（`$0.000019/次`）。延迟为 Flash 档参考值，非实时公网请求。

### 费曼物理定律 I.29.16 符号回归（10,000 点）（`feynman_symbolic`）

- **纯代码产物**: `benchmarks/artifacts/feynman_formula.py`（35 行非注释代码，SHA-256 `324ee86a9726f25b...`）
- **编译期预算（`T_compile`）**: Offline Symbolic Regression — 估算 `12,000` tokens，约 `$0.05`，回本调用次数 **`2,526` 次**
- **更快的 PyTorch 设备**: `CPU`（P50 延迟相比更快设备提速 **35.9x**）

| 运行时 | 质量 | 冷启动 P50 / P95 | 延迟 P50 / P95 / P99 | 峰值 RSS | 万次费用 | 万次 Token | 采样数 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **纯代码（`stdlib`）** | R2=1.000000 (MSE=0.00e+00) | 48.20 ms / 86.08 ms | 0.478 us / 2.090 us / 5.715 us | 10.03 MiB | $0.0000 | 0 | 631,360 (k=64) |
| PyTorch CPU（实训 64x64 MLP） | R2=0.9992 (MSE=3.21e-03) | 2,686.01 ms / 6,334.06 ms | 17.17 us / 57.21 us / 284.92 us | 205.89 MiB | $0.0000 | 0 | 50,000 |
| PyTorch MPS（实训 64x64 MLP） | R2=0.9992 (MSE=3.21e-03) | 3,029.30 ms / 5,549.37 ms | 470.83 us / 2,465.0 us / 5,521.4 us | 347.59 MiB | $0.0000 | 0 | 5,000 |
| 云端 Flash API（透明参考账本） | 参考基线 | n/a | 380,000.0 us (参考) | n/a (云端) | $0.1980 | 510,000 | 51 tok/次 |

- **费曼定律 I.29.16 测试集精度**（10,000 点）：MSE = `0.000e+00`，最大绝对误差 = `0.000e+00`。

- **透明云端 Token 账本**：`in=46 tok`（181 字符），`out=5 tok`（17 字符），公式 `ceil(len(text) / 4)`；按输入 `$0.30/1M`、输出 `$1.20/1M` 计算（`$0.000020/次`）。延迟为 Flash 档参考值，非实时公网请求。

## 5. 真实开源代表项目实测（`huggingface/pybot`）

| 仓库 | Commit | Python | 纯标准库 | LOC | 权重文件 | 冷启动 P50 / P95 | 单轮延迟 P50 / P95 | 峰值 RSS | 测试提示数 | 3 种子确定性 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `huggingface/pybot` | `7d63c7f` | `3.9.6` | `true` | 586,266 | 0 | 12,533.57 ms / 17,261.54 ms | 624.03 ms / 1,115.31 ms | 167.33 MiB | 20 | `true` |

> **实证说明**：`huggingface/pybot` 为纯标准库 Python 规则引擎（530 个文件、586,266 行非空 Python 代码行，109 个模块 / 97 个处理器），实测 `weight_files=0`、`network_imports=0`、冷启动 P50 `12,533.57 ms`、单轮延迟 P50 `624.03 ms`、峰值 RSS `167.33 MiB`，且 3 种子跨进程输出逐字节完全一致。这正体现了“零权重纯代码”与“超小编译产物（35–44 行）”之间的真实工程谱系。

## 6. 测量口径与复现方式

- 冷启动：丢弃 `1` 次预热，独立拉起 `N=21` 次新子进程。PyTorch CPU/MPS 冷启动按设备在三赛道共用的同构 4,545 参数 `MLP(4->64->SiLU->64->SiLU->1)` 上各测 `N=21` 次（纯代码按赛道逐一独立测量）。
- 延迟：预热 `500` 次后关闭 GC（`gc.disable()`），PyTorch 单线程 `inference_mode()`，MPS 每次调用后同步且输入张量预置在目标设备上。
- 所有 PyTorch 对比均在 CPU 与 MPS 上加载**完全同一份实训 `64x64` SiLU MLP 权重**（绝非随机初始化权重）。
- 回执哈希规则：移除 `receipt_sha256` 字段后按 `sort_keys=True, separators=(',', ':'), ensure_ascii=False` 序列化并计算 UTF-8 SHA-256。
- 诚实说明：`compile_tokens` / `compile_cost_usd` 为透明估算的离线合成预算，`cloud_llm_api` 费用与延迟为透明参考账本而非本次实时账单。

```bash
ZTH_TORCH_PYTHON=<path-to-torch-python> ZTH_CACHE_DIR=<external-cache-dir> \
  python3 benchmarks/run_m1max.py --verify
```
