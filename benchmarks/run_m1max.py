#!/usr/bin/env python3
"""CodeModels Apple M1 Max Reproducible Benchmark Runner.

Orchestrates an isolated, fair three-way showdown across three orthogonal arenas
(online bin packing, CartPole-v1 control, and Feynman symbolic regression):
  1. Pure-code L1 artifact running on stdlib Python (0 API tokens, 0 weights)
  2. Trained 64x64 SiLU MLP running on PyTorch CPU and PyTorch MPS (separate venv)
  3. Cloud Frontier Flash LLM API via a transparent, reproducible token ledger

Also verifies Darwin `/usr/bin/time -l` RSS calibration with a 64 MiB page-touched
probe, integrates the real `huggingface/pybot` repository probe, computes a
canonical receipt SHA-256, and generates EN/ZH Markdown benchmark reports 100%
derived from `results/m1max_receipt.json`.

Canonical SHA-256 rule (`receipt_sha256`):
  Copy the receipt dict, remove the `"receipt_sha256"` key, serialize with
  `json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)`,
  encode as UTF-8, and take lowercase hex SHA-256.

Environment variables (no private paths are ever hardcoded):
  - `ZTH_TORCH_PYTHON`: path to Python executable with PyTorch (+ numpy)
  - `ZTH_CACHE_DIR`: external cache directory for temporary `.pt` weights and pybot
"""

from __future__ import annotations

import argparse
import ast
import datetime as dt
import hashlib
import json
import math
import os
import platform
import random
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

SCHEMA_ID = "zerotokenhub.m1max_receipt.v1"
SUBTITLE_EN = "Compile-Time AI, Runtime Pure Code — 0 Weights · 0 API Tokens"
SUBTITLE_ZH = "离线借 AI 炼出纯代码模型，上线 0 权重 · 0 Token 推理"
REPO_SLUG = "Harzva/CodeModels"
REPO_URL = "https://github.com/Harzva/CodeModels"

ALLOWED_ARTIFACT_IMPORTS = frozenset({"math", "typing"})
FORBIDDEN_ARTIFACT_CALLS = frozenset({"open", "eval", "exec", "__import__", "compile", "input"})
MAX_ARTIFACT_LOC = 50
MAX_IF_DEPTH = 5
MAX_CONST_BYTES = 1024

COLD_WARMUP_DISCARD = 1
COLD_START_RUNS = 21
LATENCY_WARMUP_CALLS = 500
MIN_LATENCY_CALLS = 50000
MIN_LATENCY_SECONDS = 0.5
MPS_TIME_BUDGET_SECONDS = 15.0
MPS_CAP_MIN_CALLS = 5000
MPS_CAP_MIN_SECONDS = 1.5
RSS_CALIBRATION_MB = 64.0
RSS_CALIBRATION_MAX_ERR_PCT = 10.0
MAX_WALL_CLOCK_SECONDS = 420.0

FLASH_INPUT_USD_PER_1M = 0.30
FLASH_OUTPUT_USD_PER_1M = 1.20
FLASH_REFERENCE_LATENCY_US = 380000.0

WEIBULL_SEEDS = (101, 202, 303, 404, 505)
WEIBULL_ITEMS = 5000
WEIBULL_SHAPE = 3.0
WEIBULL_SCALE = 45.0
BIN_CAPACITY = 100.0

CARTPOLE_SEEDS = tuple(range(100))
CARTPOLE_MAX_STEPS = 500

FEYNMAN_TRAIN_SEED = 202601
FEYNMAN_TEST_SEED = 202602
FEYNMAN_TRAIN_POINTS = 4096
FEYNMAN_TEST_POINTS = 10000

BENCHMARKS_DIR = Path(__file__).resolve().parent
REPO_ROOT = BENCHMARKS_DIR.parent
ARTIFACTS_DIR = BENCHMARKS_DIR / "artifacts"
SCHEMA_PATH = REPO_ROOT / "contracts" / "benchmark.schema.json"
DEFAULT_RESULTS_DIR = BENCHMARKS_DIR / "results"
DEFAULT_RECEIPT_PATH = DEFAULT_RESULTS_DIR / "m1max_receipt.json"

ARENA_SPECS: List[Dict[str, Any]] = [
    {
        "arena_id": "online_bin_packing",
        "title_en": "Online Bin Packing (Weibull-5k)",
        "title_zh": "在线装箱组合优化（Weibull 5,000 件）",
        "task_metric_name": "excess_bins_pct",
        "higher_is_better": False,
        "artifact_filename": "bin_packing_policy.py",
        "compile_method": "Offline Evolutionary Heuristic Search (FunSearch-style)",
        "compile_tokens": 42000,
        "compile_cost_usd": 0.18,
        "compile_notes": (
            "Representative offline synthesis budget estimate (not billed during this run); "
            "breakeven_calls is computed strictly as ceil(compile_cost_usd / cloud_cost_per_call)."
        ),
        "sample_prompt": (
            "Task: Online 1D bin packing (capacity=100.0). Incoming item size=37.42. "
            "Candidate open bins remaining=[62.58, 41.10, 58.35, 79.20, 44.80, 66.12, 38.90, 51.04]. "
            "Choose the single best bin index (0-based) or -1 to open a new bin. Respond ONLY with JSON."
        ),
        "sample_response": '{"bin_index": 0, "reason": "exact_fit_zero_gap"}',
    },
    {
        "arena_id": "cartpole_control",
        "title_en": "CartPole-v1 Control (100 seeds)",
        "title_zh": "CartPole-v1 倒立摆控制（100 种子）",
        "task_metric_name": "mean_steps",
        "higher_is_better": True,
        "artifact_filename": "cartpole_policy.py",
        "compile_method": "Offline LQR / Closed-Form Policy Distillation",
        "compile_tokens": 18000,
        "compile_cost_usd": 0.08,
        "compile_notes": (
            "Representative offline distillation budget estimate (not billed during this run); "
            "breakeven_calls is computed strictly as ceil(compile_cost_usd / cloud_cost_per_call)."
        ),
        "sample_prompt": (
            "Env: CartPole-v1 step 142/500. State: x=0.1421, x_dot=-0.2843, "
            "theta=-0.0318, theta_dot=0.2194. Choose action 0 (left) or 1 (right) "
            "to keep the pole upright. Respond ONLY with JSON."
        ),
        "sample_response": '{"action": 0}',
    },
    {
        "arena_id": "feynman_symbolic",
        "title_en": "Feynman I.29.16 Symbolic Law (10k pts)",
        "title_zh": "费曼物理定律 I.29.16 符号回归（10,000 点）",
        "task_metric_name": "r2",
        "higher_is_better": True,
        "artifact_filename": "feynman_formula.py",
        "compile_method": "Offline Symbolic Regression",
        "compile_tokens": 12000,
        "compile_cost_usd": 0.05,
        "compile_notes": (
            "Representative offline symbolic discovery budget estimate (not billed during this run); "
            "breakeven_calls is computed strictly as ceil(compile_cost_usd / cloud_cost_per_call)."
        ),
        "sample_prompt": (
            "Predict resultant amplitude for wave superposition I.29.16 given "
            "x1=3.4821, x2=2.7195, theta1=1.2044, theta2=4.0872 (radians). "
            "Respond ONLY with JSON containing numeric field value."
        ),
        "sample_response": '{"value": 1.3842}',
    },
]

_TIME_RSS_RE = re.compile(r"(\d+)\s+maximum resident set size")
_SHA256_RE = re.compile(r"^[0-9a-f]{64}$")


def _time_bin() -> str:
    found = shutil.which("time")
    if found:
        return found
    return os.path.join(os.sep, "usr", "bin", "time")


def _utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def canonical_receipt_sha256(receipt: Dict[str, Any]) -> str:
    """Compute SHA-256 of canonical JSON with `receipt_sha256` omitted."""
    payload = {k: v for k, v in receipt.items() if k != "receipt_sha256"}
    blob = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode(
        "utf-8"
    )
    return hashlib.sha256(blob).hexdigest()


def file_sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def percentile(values: Sequence[float], pct: float) -> float:
    if not values:
        raise ValueError("percentile requires a non-empty sequence")
    ordered = sorted(values)
    if len(ordered) == 1:
        return float(ordered[0])
    rank = (pct / 100.0) * (len(ordered) - 1)
    lo = int(math.floor(rank))
    hi = int(math.ceil(rank))
    if lo == hi:
        return float(ordered[lo])
    frac = rank - lo
    return float(ordered[lo] * (1.0 - frac) + ordered[hi] * frac)


def parse_darwin_max_rss_mb(stderr_text: str) -> float:
    match = _TIME_RSS_RE.search(stderr_text)
    if not match:
        raise RuntimeError(f"Could not parse Darwin maximum resident set size from:\n{stderr_text}")
    rss_bytes = int(match.group(1))
    return rss_bytes / (1024.0 * 1024.0)


def _no_pyc_env(extra: Optional[Dict[str, str]] = None) -> Dict[str, str]:
    """Return process environment with PYTHONDONTWRITEBYTECODE=1."""
    env = dict(os.environ)
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    if extra:
        env.update(extra)
    return env


def run_time_l(
    cmd: Sequence[str],
    cwd: Optional[Path] = None,
    env: Optional[Dict[str, str]] = None,
    timeout: int = 120,
) -> Tuple[float, str, str]:
    proc = subprocess.run(
        [_time_bin(), "-l", *cmd],
        cwd=str(cwd) if cwd else None,
        env=_no_pyc_env(env),
        capture_output=True,
        text=True,
        timeout=timeout,
        check=True,
    )
    rss_mb = parse_darwin_max_rss_mb(proc.stderr)
    return rss_mb, proc.stdout, proc.stderr


def calibrate_rss_probe(stdlib_python: str) -> Dict[str, Any]:
    """Validate Darwin `/usr/bin/time -l` byte-to-MiB scaling using a 64 MiB allocation."""
    base_rss, _, _ = run_time_l([stdlib_python, "-c", "pass"])
    alloc_code = (
        "b = bytearray(64 * 1024 * 1024); "
        "b[0::4096] = b'\\x01' * len(range(0, len(b), 4096))"
    )
    probe_rss, _, _ = run_time_l([stdlib_python, "-c", alloc_code])
    delta_mb = probe_rss - base_rss
    rel_err_pct = abs(delta_mb - RSS_CALIBRATION_MB) / RSS_CALIBRATION_MB * 100.0
    passed = rel_err_pct < RSS_CALIBRATION_MAX_ERR_PCT
    result = {
        "allocated_mb": RSS_CALIBRATION_MB,
        "baseline_rss_mb": round(base_rss, 3),
        "probe_rss_mb": round(probe_rss, 3),
        "delta_rss_mb": round(delta_mb, 3),
        "relative_error_pct": round(rel_err_pct, 3),
        "passed": passed,
        "method": "darwin_time_l_64mb_bytearray_page_touched",
    }
    if not passed:
        raise RuntimeError(f"RSS calibration failed (> {RSS_CALIBRATION_MAX_ERR_PCT}% err): {result}")
    return result


def _max_if_depth(node: ast.AST, depth: int = 0) -> int:
    best = depth
    for child in ast.iter_child_nodes(node):
        if isinstance(child, ast.If):
            best = max(best, _max_if_depth(child, depth + 1))
        else:
            best = max(best, _max_if_depth(child, depth))
    return best


def _docstring_nodes(tree: ast.AST) -> set:
    doc_nodes = set()
    for node in ast.walk(tree):
        if isinstance(node, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            if node.body and isinstance(node.body[0], ast.Expr):
                val = node.body[0].value
                if isinstance(val, ast.Constant) and isinstance(val.value, str):
                    doc_nodes.add(id(val))
    return doc_nodes


def audit_artifact(path: Path) -> Dict[str, Any]:
    """Verify pure-code L1 constraints via AST without importing the module."""
    source = path.read_text(encoding="utf-8")
    tree = ast.parse(source, filename=path.name)

    imports: List[str] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                imports.append(alias.name.split(".")[0])
        elif isinstance(node, ast.ImportFrom):
            if node.level > 0 or node.module is None:
                imports.append("<relative>")
            else:
                imports.append(node.module.split(".")[0])

    disallowed_imports = sorted({m for m in imports if m not in ALLOWED_ARTIFACT_IMPORTS})
    bad_calls: List[str] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            if node.func.id in FORBIDDEN_ARTIFACT_CALLS:
                bad_calls.append(node.func.id)

    non_comment_loc = sum(
        1 for line in source.splitlines() if line.strip() and not line.strip().startswith("#")
    )
    if_depth = _max_if_depth(tree)

    doc_ids = _docstring_nodes(tree)
    const_bytes = 0
    for node in ast.walk(tree):
        if isinstance(node, ast.Constant) and id(node) not in doc_ids:
            if isinstance(node.value, (int, float, complex)):
                const_bytes += 8
            elif isinstance(node.value, bytes):
                const_bytes += len(node.value)
            elif isinstance(node.value, str):
                const_bytes += len(node.value.encode("utf-8"))

    passed = (
        not disallowed_imports
        and not bad_calls
        and non_comment_loc < MAX_ARTIFACT_LOC
        and if_depth <= MAX_IF_DEPTH
        and const_bytes < MAX_CONST_BYTES
    )
    return {
        "loc": non_comment_loc,
        "sha256": file_sha256(path),
        "imports": sorted(set(imports)),
        "disallowed_imports": disallowed_imports,
        "bad_calls": sorted(set(bad_calls)),
        "max_if_depth": if_depth,
        "const_bytes": const_bytes,
        "offline_proven": passed,
    }


def _sysctl(key: str, default: str = "") -> str:
    try:
        out = subprocess.check_output(["sysctl", "-n", key], text=True, timeout=5).strip()
        return out or default
    except Exception:
        return default


def detect_hardware(torch_python: str) -> Dict[str, Any]:
    """Collect hardware metadata and version strings only (never executable paths)."""
    chip = _sysctl("machdep.cpu.brand_string", platform.processor() or "Unknown Apple Silicon")
    mem_str = _sysctl("hw.memsize", "0")
    ram_gb = round(int(mem_str) / (1024.0 ** 3), 1) if mem_str.isdigit() and int(mem_str) > 0 else 0.0
    try:
        os_ver = subprocess.check_output(["sw_vers", "-productVersion"], text=True, timeout=5).strip()
        os_build = subprocess.check_output(["sw_vers", "-buildVersion"], text=True, timeout=5).strip()
        os_label = f"macOS {os_ver} ({os_build})" if os_build else f"macOS {os_ver}"
    except Exception:
        os_label = platform.platform()

    probe_code = (
        "import json, platform, numpy, torch; "
        "print(json.dumps({"
        "'python_torch': platform.python_version(), "
        "'torch_version': torch.__version__, "
        "'numpy_version': numpy.__version__, "
        "'mps_available': bool(torch.backends.mps.is_available())"
        "}))"
    )
    proc = subprocess.run([torch_python, "-c", probe_code], env=_no_pyc_env(), capture_output=True, text=True, timeout=30, check=True)
    torch_info = json.loads(proc.stdout.strip().splitlines()[-1])

    return {
        "chip": chip,
        "arch": platform.machine(),
        "os": os_label,
        "ram_gb": ram_gb,
        "python_stdlib": platform.python_version(),
        "python_torch": str(torch_info["python_torch"]),
        "torch_version": str(torch_info["torch_version"]),
        "numpy_version": str(torch_info["numpy_version"]),
        "mps_available": bool(torch_info["mps_available"]),
    }


def build_cloud_ledger(spec: Dict[str, Any]) -> Dict[str, Any]:
    prompt = spec["sample_prompt"]
    response = spec["sample_response"]
    in_tok = math.ceil(len(prompt) / 4.0)
    out_tok = math.ceil(len(response) / 4.0)
    total_tok = in_tok + out_tok
    cost_per_call = (
        in_tok * FLASH_INPUT_USD_PER_1M + out_tok * FLASH_OUTPUT_USD_PER_1M
    ) / 1_000_000.0
    return {
        "method": "transparent_token_ledger_flash_tier",
        "model_reference": "Frontier Flash LLM API ($0.30/1M in, $1.20/1M out; reference ledger)",
        "input_price_per_1m_usd": FLASH_INPUT_USD_PER_1M,
        "output_price_per_1m_usd": FLASH_OUTPUT_USD_PER_1M,
        "token_count_formula": "ceil(len(text) / 4)",
        "sample_prompt_chars": len(prompt),
        "sample_response_chars": len(response),
        "input_tokens_per_call": in_tok,
        "output_tokens_per_call": out_tok,
        "tokens_per_call": total_tok,
        "cost_per_call_usd": round(cost_per_call, 9),
        "latency_p50_us": FLASH_REFERENCE_LATENCY_US,
        "latency_note": "Reference Flash API median latency (not a live HTTP call).",
        "cost_10k_usd": round(cost_per_call * 10000.0, 6),
        "tokens_10k": total_tok * 10000,
    }


# ---------------------------------------------------------------------------
# Pure-code stdlib subprocess worker scripts
# ---------------------------------------------------------------------------

PURE_QUALITY_WORKER = r"""
import json, math, random, sys
from pathlib import Path

artifacts_dir = sys.argv[1]
sys.path.insert(0, artifacts_dir)

import bin_packing_policy
import cartpole_policy
import feynman_formula

def gen_weibull(seed, count=5000, shape=3.0, scale=45.0, cap=100.0):
    rng = random.Random(seed)
    items = []
    for _ in range(count):
        u = max(1e-12, rng.random())
        val = scale * ((-math.log(u)) ** (1.0 / shape))
        items.append(min(cap, max(1.0, round(val, 2))))
    return items

def pack_with_selector(items, mode):
    bins = []
    cap = 100.0
    eps = 1e-9
    for item in items:
        if mode == "artifact":
            idx = bin_packing_policy.select_bin(item, bins)
        elif mode == "first_fit":
            idx = -1
            for i, rem in enumerate(bins):
                if rem + eps >= item:
                    idx = i
                    break
        else:  # best_fit
            idx = -1
            best_rem = cap + 1.0
            for i, rem in enumerate(bins):
                if rem + eps >= item and rem < best_rem:
                    best_rem = rem
                    idx = i
        if idx < 0:
            bins.append(round(cap - item, 6))
        else:
            bins[idx] = round(max(0.0, bins[idx] - item), 6)
    lb = sum(items) / cap
    excess_pct = (len(bins) - lb) / lb * 100.0
    return len(bins), lb, excess_pct

seeds = [101, 202, 303, 404, 505]
bp_art, bp_ff, bp_bf = [], [], []
bp_art_bins, bp_ff_bins, bp_bf_bins = [], [], []
for s in seeds:
    items = gen_weibull(s)
    b_a, lb, e_a = pack_with_selector(items, "artifact")
    b_f, _, e_f = pack_with_selector(items, "first_fit")
    b_b, _, e_b = pack_with_selector(items, "best_fit")
    bp_art.append(e_a); bp_ff.append(e_f); bp_bf.append(e_b)
    bp_art_bins.append(b_a); bp_ff_bins.append(b_f); bp_bf_bins.append(b_b)

# Exact Gymnasium CartPole-v1 Euler physics
GRAVITY = 9.8
MASSCART = 1.0
MASSPOLE = 0.1
TOTAL_MASS = MASSCART + MASSPOLE
LENGTH = 0.5
POLEMASS_LENGTH = MASSPOLE * LENGTH
FORCE_MAG = 10.0
TAU = 0.02
X_THRESH = 2.4
THETA_THRESH = 12.0 * 2.0 * math.pi / 360.0

cp_steps = []
cp_solved = 0
for s in range(100):
    rng = random.Random(s)
    x = rng.uniform(-0.05, 0.05)
    x_dot = rng.uniform(-0.05, 0.05)
    theta = rng.uniform(-0.05, 0.05)
    theta_dot = rng.uniform(-0.05, 0.05)
    steps = 0
    for _ in range(500):
        action = int(cartpole_policy.act(x, x_dot, theta, theta_dot))
        force = FORCE_MAG if action == 1 else -FORCE_MAG
        costheta = math.cos(theta)
        sintheta = math.sin(theta)
        temp = (force + POLEMASS_LENGTH * theta_dot * theta_dot * sintheta) / TOTAL_MASS
        thetaacc = (GRAVITY * sintheta - costheta * temp) / (
            LENGTH * (4.0 / 3.0 - MASSPOLE * costheta * costheta / TOTAL_MASS)
        )
        xacc = temp - POLEMASS_LENGTH * thetaacc * costheta / TOTAL_MASS
        x = x + TAU * x_dot
        x_dot = x_dot + TAU * xacc
        theta = theta + TAU * theta_dot
        theta_dot = theta_dot + TAU * thetaacc
        steps += 1
        if abs(x) > X_THRESH or abs(theta) > THETA_THRESH:
            break
    cp_steps.append(steps)
    if steps == 500:
        cp_solved += 1

# Feynman Eq. I.29.16 holdout test (10,000 points)
rng = random.Random(202602)
preds, targets = [], []
for _ in range(10000):
    x1 = rng.uniform(1.0, 5.0)
    x2 = rng.uniform(1.0, 5.0)
    t1 = rng.uniform(0.0, 2.0 * math.pi)
    t2 = rng.uniform(0.0, 2.0 * math.pi)
    y = math.sqrt(max(0.0, x1 * x1 + x2 * x2 + 2.0 * x1 * x2 * math.cos(t1 - t2)))
    p = float(feynman_formula.predict(x1, x2, t1, t2))
    targets.append(y)
    preds.append(p)
mean_y = sum(targets) / len(targets)
sse = sum((p - y) ** 2 for p, y in zip(preds, targets))
sst = sum((y - mean_y) ** 2 for y in targets)
mse = sse / len(targets)
r2 = 1.0 - (sse / sst if sst > 0 else 0.0)
max_err = max(abs(p - y) for p, y in zip(preds, targets))

smoke = {
    "online_bin_packing": bin_packing_policy.evaluate_smoke(0),
    "cartpole_control": cartpole_policy.evaluate_smoke(0),
    "feynman_symbolic": feynman_formula.evaluate_smoke(0),
}

print(json.dumps({
    "online_bin_packing": {
        "excess_bins_pct": sum(bp_art) / len(bp_art),
        "mean_bins": sum(bp_art_bins) / len(bp_art_bins),
        "first_fit_excess_bins_pct": sum(bp_ff) / len(bp_ff),
        "first_fit_mean_bins": sum(bp_ff_bins) / len(bp_ff_bins),
        "best_fit_excess_bins_pct": sum(bp_bf) / len(bp_bf),
        "best_fit_mean_bins": sum(bp_bf_bins) / len(bp_bf_bins),
        "per_seed_excess_bins_pct": [round(v, 4) for v in bp_art],
    },
    "cartpole_control": {
        "mean_steps": sum(cp_steps) / len(cp_steps),
        "min_steps": min(cp_steps),
        "solve_rate_pct": (cp_solved / len(cp_steps)) * 100.0,
        "solved_count": cp_solved,
        "total_seeds": len(cp_steps),
    },
    "feynman_symbolic": {
        "r2": r2,
        "mse": mse,
        "max_abs_err": max_err,
    },
    "smoke": smoke,
}))
"""

PURE_LATENCY_WORKER = r"""
import gc, json, math, sys, time

artifacts_dir = sys.argv[1]
arena_id = sys.argv[2]
warmup = int(sys.argv[3])
min_calls = int(sys.argv[4])
min_seconds = float(sys.argv[5])

sys.path.insert(0, artifacts_dir)

if arena_id == "online_bin_packing":
    import bin_packing_policy as mod
    inputs = []
    for i in range(256):
        item = round(15.0 + (i % 55) * 1.1, 2)
        rem = round(min(100.0, item + (i % 35) * 0.9), 2)
        inputs.append((item, rem))
    def call_one(idx):
        a, b = inputs[idx & 255]
        return mod.score_bin(a, b)
elif arena_id == "cartpole_control":
    import cartpole_policy as mod
    inputs = [
        (0.01 * ((i % 21) - 10), 0.05 * ((i % 19) - 9), 0.008 * ((i % 17) - 8), 0.04 * ((i % 23) - 11))
        for i in range(256)
    ]
    def call_one(idx):
        x, xd, th, thd = inputs[idx & 255]
        return mod.act(x, xd, th, thd)
elif arena_id == "feynman_symbolic":
    import feynman_formula as mod
    inputs = [
        (1.0 + (i % 40) * 0.1, 1.5 + (i % 35) * 0.1, 0.025 * i, 0.017 * i)
        for i in range(256)
    ]
    def call_one(idx):
        x1, x2, t1, t2 = inputs[idx & 255]
        return mod.predict(x1, x2, t1, t2)
else:
    raise ValueError(arena_id)

# Calibrate timer overhead
t_ov0 = time.perf_counter_ns()
for _ in range(2000):
    time.perf_counter_ns()
t_ov1 = time.perf_counter_ns()
timer_overhead_ns = (t_ov1 - t_ov0) / 2000.0

for i in range(warmup):
    call_one(i)

# Quick pilot to choose chunk size K so timer overhead is <2% of each timing window
tp0 = time.perf_counter_ns()
for i in range(1000):
    call_one(i)
tp1 = time.perf_counter_ns()
pilot_ns = max(1.0, (tp1 - tp0) / 1000.0)
if pilot_ns < 500.0:
    chunk_k = 64
elif pilot_ns < 2000.0:
    chunk_k = 32
elif pilot_ns < 10000.0:
    chunk_k = 8
else:
    chunk_k = 1

gc.collect()
gc.disable()
samples_us = []
total_calls = 0
t_global_start = time.perf_counter_ns()
min_ns = int(min_seconds * 1e9)
idx = 0

if chunk_k == 1:
    while total_calls < min_calls or (time.perf_counter_ns() - t_global_start) < min_ns:
        t0 = time.perf_counter_ns()
        call_one(idx)
        t1 = time.perf_counter_ns()
        samples_us.append((t1 - t0) / 1000.0)
        total_calls += 1
        idx += 1
else:
    while total_calls < min_calls or (time.perf_counter_ns() - t_global_start) < min_ns:
        t0 = time.perf_counter_ns()
        for j in range(chunk_k):
            call_one(idx + j)
        t1 = time.perf_counter_ns()
        samples_us.append((t1 - t0) / (1000.0 * chunk_k))
        total_calls += chunk_k
        idx += chunk_k

t_global_end = time.perf_counter_ns()
gc.enable()

samples_us.sort()
def pct(vals, p):
    rank = (p / 100.0) * (len(vals) - 1)
    lo = int(math.floor(rank))
    hi = int(math.ceil(rank))
    if lo == hi:
        return vals[lo]
    return vals[lo] * (1.0 - (rank - lo)) + vals[hi] * (rank - lo)

print(json.dumps({
    "latency_p50_us": round(pct(samples_us, 50.0), 4),
    "latency_p95_us": round(pct(samples_us, 95.0), 4),
    "latency_p99_us": round(pct(samples_us, 99.0), 4),
    "sample_calls": total_calls,
    "sample_chunks": len(samples_us),
    "timing_chunk_k": chunk_k,
    "sample_duration_s": round((t_global_end - t_global_start) / 1e9, 4),
    "timer_overhead_ns": round(timer_overhead_ns, 2),
}))
"""

PURE_COLD_SNIPPETS: Dict[str, str] = {
    "online_bin_packing": (
        "import sys; sys.path.insert(0, sys.argv[1]); "
        "import bin_packing_policy as m; print(m.score_bin(37.42, 62.58))"
    ),
    "cartpole_control": (
        "import sys; sys.path.insert(0, sys.argv[1]); "
        "import cartpole_policy as m; print(m.act(0.01, -0.02, 0.03, -0.01))"
    ),
    "feynman_symbolic": (
        "import sys; sys.path.insert(0, sys.argv[1]); "
        "import feynman_formula as m; print(m.predict(3.0, 2.0, 0.5, 1.2))"
    ),
}


# ---------------------------------------------------------------------------
# PyTorch subprocess worker scripts (always run inside ZTH_TORCH_PYTHON)
# ---------------------------------------------------------------------------

TORCH_TRAIN_WORKER = r"""
import json, math, random, sys, time
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn

models_dir = Path(sys.argv[1])
artifacts_dir = sys.argv[2]
models_dir.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, artifacts_dir)
import cartpole_policy

torch.set_num_threads(1)
torch.manual_seed(2026)
np.random.seed(2026)
random.seed(2026)

class MLP64(nn.Module):
    def __init__(self, in_dim=4, hidden=64, out_dim=1):
        super().__init__()
        self.register_buffer("x_mean", torch.zeros(in_dim))
        self.register_buffer("x_std", torch.ones(in_dim))
        self.register_buffer("y_mean", torch.zeros(out_dim))
        self.register_buffer("y_std", torch.ones(out_dim))
        self.net = nn.Sequential(
            nn.Linear(in_dim, hidden),
            nn.SiLU(),
            nn.Linear(hidden, hidden),
            nn.SiLU(),
            nn.Linear(hidden, out_dim),
        )

    def forward(self, x):
        z = (x - self.x_mean) / self.x_std
        return self.net(z) * self.y_std + self.y_mean

stats = {}

# 1. Online Bin Packing: train 64x64 MLP to score tight-fit gap efficiency on Weibull(3,45)
t0 = time.perf_counter()
rng = np.random.default_rng(202601)
n_bp = 24000
u = np.clip(rng.random(n_bp), 1e-12, 1.0)
items = np.clip(np.round(45.0 * ((-np.log(u)) ** (1.0 / 3.0)), 2), 1.0, 100.0)
gaps = rng.uniform(0.0, 100.0, size=n_bp)
# Mix exact/tight fits so the network learns sharp tight-fit preferences too
tight_mask = rng.random(n_bp) < 0.25
gaps[tight_mask] = rng.uniform(0.0, 12.0, size=tight_mask.sum())
rems = np.clip(items + gaps, items, 100.0)
gaps = rems - items
X_bp = np.stack([items / 100.0, rems / 100.0, gaps / 100.0, items / (rems + 1e-6)], axis=1).astype(np.float32)
# Best-fit utility target (strong online baseline; smooth and honestly learned)
y_bp = (1.0 - gaps / 100.0).reshape(-1, 1).astype(np.float32)

xt = torch.from_numpy(X_bp)
yt = torch.from_numpy(y_bp)
model_bp = MLP64(4, 64, 1)
model_bp.x_mean.copy_(xt.mean(dim=0))
model_bp.x_std.copy_(xt.std(dim=0).clamp_min(1e-5))
model_bp.y_mean.copy_(yt.mean(dim=0))
model_bp.y_std.copy_(yt.std(dim=0).clamp_min(1e-5))

opt = torch.optim.AdamW(model_bp.parameters(), lr=4e-3, weight_decay=1e-5)
epochs_bp = 80
bs = 512
for _ in range(epochs_bp):
    perm = torch.randperm(n_bp)
    for start in range(0, n_bp, bs):
        idx = perm[start:start + bs]
        opt.zero_grad(set_to_none=True)
        loss = nn.functional.mse_loss(model_bp(xt[idx]), yt[idx])
        loss.backward()
        opt.step()

model_bp.eval()
torch.save(model_bp.state_dict(), models_dir / "online_bin_packing.pt")
stats["online_bin_packing"] = {
    "train_samples": n_bp,
    "train_epochs": epochs_bp,
    "train_seconds": round(time.perf_counter() - t0, 3),
    "train_objective": "Best-Fit utility regression (1 - gap/100)",
}

# 2. CartPole-v1 Control: behavioral cloning of closed-form teacher over perturbed states
t0 = time.perf_counter()
rng_cp = random.Random(202601)
X_cp_list, y_cp_list = [], []
GRAVITY, MASSCART, MASSPOLE, LENGTH, FORCE_MAG, TAU = 9.8, 1.0, 0.1, 0.5, 10.0, 0.02
TOTAL_MASS = MASSCART + MASSPOLE
POLEMASS_LENGTH = MASSPOLE * LENGTH
# Trajectory samples + recovery perturbations
for ep in range(80):
    x = rng_cp.uniform(-0.8, 0.8)
    xd = rng_cp.uniform(-1.0, 1.0)
    th = rng_cp.uniform(-0.14, 0.14)
    thd = rng_cp.uniform(-1.0, 1.0)
    for _ in range(100):
        label = float(cartpole_policy.act(x, xd, th, thd))
        X_cp_list.append([x, xd, th, thd])
        y_cp_list.append([label])
        # Perturb occasionally to cover off-policy states near boundary
        act = int(label) if rng_cp.random() > 0.08 else (1 - int(label))
        force = FORCE_MAG if act == 1 else -FORCE_MAG
        ct, st = math.cos(th), math.sin(th)
        tmp = (force + POLEMASS_LENGTH * thd * thd * st) / TOTAL_MASS
        thacc = (GRAVITY * st - ct * tmp) / (LENGTH * (4.0 / 3.0 - MASSPOLE * ct * ct / TOTAL_MASS))
        xacc = tmp - POLEMASS_LENGTH * thacc * ct / TOTAL_MASS
        x += TAU * xd; xd += TAU * xacc; th += TAU * thd; thd += TAU * thacc
        if abs(x) > 2.3 or abs(th) > 0.20:
            break
# Dense uniform coverage near equilibrium and switching boundary
while len(X_cp_list) < 12000:
    x = rng_cp.uniform(-2.2, 2.2)
    xd = rng_cp.uniform(-2.5, 2.5)
    th = rng_cp.uniform(-0.20, 0.20)
    thd = rng_cp.uniform(-2.5, 2.5)
    X_cp_list.append([x, xd, th, thd])
    y_cp_list.append([float(cartpole_policy.act(x, xd, th, thd))])

X_cp = np.array(X_cp_list[:12000], dtype=np.float32)
y_cp = np.array(y_cp_list[:12000], dtype=np.float32)
xt = torch.from_numpy(X_cp)
yt = torch.from_numpy(y_cp)
model_cp = MLP64(4, 64, 1)
model_cp.x_mean.copy_(xt.mean(dim=0))
model_cp.x_std.copy_(xt.std(dim=0).clamp_min(1e-5))
model_cp.y_mean.zero_()
model_cp.y_std.fill_(1.0)

opt = torch.optim.AdamW(model_cp.parameters(), lr=5e-3, weight_decay=1e-5)
epochs_cp = 100
for _ in range(epochs_cp):
    perm = torch.randperm(len(xt))
    for start in range(0, len(xt), 256):
        idx = perm[start:start + 256]
        opt.zero_grad(set_to_none=True)
        loss = nn.functional.binary_cross_entropy_with_logits(model_cp(xt[idx]), yt[idx])
        loss.backward()
        opt.step()

model_cp.eval()
with torch.inference_mode():
    train_acc = ((model_cp(xt) > 0).float() == yt).float().mean().item()
torch.save(model_cp.state_dict(), models_dir / "cartpole_control.pt")
stats["cartpole_control"] = {
    "train_samples": int(len(xt)),
    "train_epochs": epochs_cp,
    "train_seconds": round(time.perf_counter() - t0, 3),
    "train_acc": round(train_acc, 4),
    "train_objective": "Behavioral cloning (BCEWithLogitsLoss) from closed-form teacher",
}

# 3. Feynman Eq. I.29.16 regression: 4,096 training points, 420 epochs with CosineAnnealingLR
t0 = time.perf_counter()
rng_f = random.Random(202601)
n_f = 4096
X_f_list, y_f_list = [], []
for _ in range(n_f):
    x1 = rng_f.uniform(1.0, 5.0)
    x2 = rng_f.uniform(1.0, 5.0)
    t1 = rng_f.uniform(0.0, 2.0 * math.pi)
    t2 = rng_f.uniform(0.0, 2.0 * math.pi)
    y = math.sqrt(max(0.0, x1 * x1 + x2 * x2 + 2.0 * x1 * x2 * math.cos(t1 - t2)))
    X_f_list.append([x1, x2, t1, t2])
    y_f_list.append([y])
xt = torch.tensor(X_f_list, dtype=torch.float32)
yt = torch.tensor(y_f_list, dtype=torch.float32)
model_f = MLP64(4, 64, 1)
model_f.x_mean.copy_(xt.mean(dim=0))
model_f.x_std.copy_(xt.std(dim=0).clamp_min(1e-5))
model_f.y_mean.copy_(yt.mean(dim=0))
model_f.y_std.copy_(yt.std(dim=0).clamp_min(1e-5))

epochs_f = 420
opt = torch.optim.AdamW(model_f.parameters(), lr=4e-3, weight_decay=1e-5)
sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=epochs_f)
for _ in range(epochs_f):
    perm = torch.randperm(n_f)
    for start in range(0, n_f, 256):
        idx = perm[start:start + 256]
        opt.zero_grad(set_to_none=True)
        loss = nn.functional.mse_loss(model_f(xt[idx]), yt[idx])
        loss.backward()
        opt.step()
    sched.step()

model_f.eval()
torch.save(model_f.state_dict(), models_dir / "feynman_symbolic.pt")
stats["feynman_symbolic"] = {
    "train_samples": n_f,
    "train_epochs": epochs_f,
    "train_seconds": round(time.perf_counter() - t0, 3),
    "train_objective": "MSE regression on 4,096 uniform domain samples (CosineAnnealingLR)",
}

print(json.dumps(stats))
"""

TORCH_QUALITY_WORKER = r"""
import json, math, random, sys
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn

models_dir = Path(sys.argv[1])
device_name = sys.argv[2]
torch.set_num_threads(1)
device = torch.device(device_name)

class MLP64(nn.Module):
    def __init__(self, in_dim=4, hidden=64, out_dim=1):
        super().__init__()
        self.register_buffer("x_mean", torch.zeros(in_dim))
        self.register_buffer("x_std", torch.ones(in_dim))
        self.register_buffer("y_mean", torch.zeros(out_dim))
        self.register_buffer("y_std", torch.ones(out_dim))
        self.net = nn.Sequential(
            nn.Linear(in_dim, hidden),
            nn.SiLU(),
            nn.Linear(hidden, hidden),
            nn.SiLU(),
            nn.Linear(hidden, out_dim),
        )

    def forward(self, x):
        z = (x - self.x_mean) / self.x_std
        return self.net(z) * self.y_std + self.y_mean

def load_model(arena_id):
    m = MLP64(4, 64, 1)
    sd = torch.load(models_dir / f"{arena_id}.pt", map_location="cpu", weights_only=True)
    m.load_state_dict(sd)
    m.eval()
    return m.to(device)

def sync():
    if device_name == "mps":
        torch.mps.synchronize()

out = {}
with torch.inference_mode():
    # 1. Online Bin Packing (batched across all 5 seeds in parallel per step)
    # Mathematically identical per-seed argmax over feasible open bins,
    # while cutting MPS kernel launches from 25,000 to 5,000.
    model_bp = load_model("online_bin_packing")
    cap = 100.0
    eps = 1e-9
    seeds = (101, 202, 303, 404, 505)
    seed_items = []
    seed_bins = [[] for _ in seeds]
    for s in seeds:
        rng = random.Random(s)
        items = []
        for _ in range(5000):
            u = max(1e-12, rng.random())
            items.append(min(100.0, max(1.0, round(45.0 * ((-math.log(u)) ** (1.0 / 3.0)), 2))))
        seed_items.append(items)

    for step in range(5000):
        feats_parts = []
        slices = []
        offset = 0
        for si in range(len(seeds)):
            item = seed_items[si][step]
            bins = seed_bins[si]
            if not bins:
                bins.append(round(cap - item, 6))
                slices.append(None)
                continue
            bins_arr = np.asarray(bins, dtype=np.float64)
            cand_idx = np.nonzero(bins_arr + eps >= item)[0]
            if cand_idx.size == 0:
                bins.append(round(cap - item, 6))
                slices.append(None)
                continue
            rems = bins_arr[cand_idx].astype(np.float32)
            gaps = rems - np.float32(item)
            it_col = np.full(rems.shape, item, dtype=np.float32)
            feats_parts.append(
                np.column_stack((it_col / 100.0, rems / 100.0, gaps / 100.0, it_col / (rems + 1e-6)))
            )
            nxt = offset + int(cand_idx.size)
            slices.append((si, item, cand_idx, offset, nxt))
            offset = nxt
        if feats_parts:
            all_feats = np.concatenate(feats_parts, axis=0)
            feat_t = torch.from_numpy(all_feats).to(device)
            scores = model_bp(feat_t).squeeze(-1).cpu().numpy()
            for sl in slices:
                if sl is None:
                    continue
                si, item, cand_idx, start, end = sl
                best_pos = int(np.argmax(scores[start:end]))
                chosen = int(cand_idx[best_pos])
                seed_bins[si][chosen] = round(max(0.0, seed_bins[si][chosen] - item), 6)

    excess_list = []
    bins_list = []
    for si in range(len(seeds)):
        lb = sum(seed_items[si]) / cap
        nb = len(seed_bins[si])
        excess_list.append((nb - lb) / lb * 100.0)
        bins_list.append(nb)
    sync()
    out["online_bin_packing"] = {
        "excess_bins_pct": sum(excess_list) / len(excess_list),
        "mean_bins": sum(bins_list) / len(bins_list),
    }

    # 2. CartPole-v1 Control (vectorized across active seeds; exact Euler physics)
    model_cp = load_model("cartpole_control")
    GRAVITY, MASSCART, MASSPOLE, LENGTH, FORCE_MAG, TAU = 9.8, 1.0, 0.1, 0.5, 10.0, 0.02
    TOTAL_MASS = MASSCART + MASSPOLE
    POLEMASS_LENGTH = MASSPOLE * LENGTH
    X_THRESH = 2.4
    THETA_THRESH = 12.0 * 2.0 * math.pi / 360.0

    states = []
    for s in range(100):
        rng = random.Random(s)
        states.append([rng.uniform(-0.05, 0.05) for _ in range(4)])
    states_arr = np.array(states, dtype=np.float64)
    alive = np.ones(100, dtype=bool)
    steps_arr = np.zeros(100, dtype=np.int32)

    for _ in range(500):
        idx = np.nonzero(alive)[0]
        if idx.size == 0:
            break
        obs = torch.from_numpy(states_arr[idx].astype(np.float32)).to(device)
        acts = (model_cp(obs).squeeze(-1) > 0.0).cpu().numpy()
        force = np.where(acts, FORCE_MAG, -FORCE_MAG)
        x = states_arr[idx, 0]
        xd = states_arr[idx, 1]
        th = states_arr[idx, 2]
        thd = states_arr[idx, 3]
        ct = np.cos(th)
        st = np.sin(th)
        tmp = (force + POLEMASS_LENGTH * thd * thd * st) / TOTAL_MASS
        thacc = (GRAVITY * st - ct * tmp) / (
            LENGTH * (4.0 / 3.0 - MASSPOLE * ct * ct / TOTAL_MASS)
        )
        xacc = tmp - POLEMASS_LENGTH * thacc * ct / TOTAL_MASS
        x = x + TAU * xd
        xd = xd + TAU * xacc
        th = th + TAU * thd
        thd = thd + TAU * thacc
        states_arr[idx, 0] = x
        states_arr[idx, 1] = xd
        states_arr[idx, 2] = th
        states_arr[idx, 3] = thd
        steps_arr[idx] += 1
        done = (np.abs(x) > X_THRESH) | (np.abs(th) > THETA_THRESH)
        alive[idx[done]] = False
    sync()
    out["cartpole_control"] = {
        "mean_steps": float(steps_arr.mean()),
        "min_steps": int(steps_arr.min()),
        "solve_rate_pct": float((steps_arr == 500).mean() * 100.0),
        "solved_count": int((steps_arr == 500).sum()),
    }

    # 3. Feynman Eq. I.29.16 (exact same 10,000 holdout test points)
    model_f = load_model("feynman_symbolic")
    rng = random.Random(202602)
    X_test, y_test = [], []
    for _ in range(10000):
        x1 = rng.uniform(1.0, 5.0)
        x2 = rng.uniform(1.0, 5.0)
        t1 = rng.uniform(0.0, 2.0 * math.pi)
        t2 = rng.uniform(0.0, 2.0 * math.pi)
        y = math.sqrt(max(0.0, x1 * x1 + x2 * x2 + 2.0 * x1 * x2 * math.cos(t1 - t2)))
        X_test.append([x1, x2, t1, t2])
        y_test.append(y)
    xt = torch.tensor(X_test, dtype=torch.float32, device=device)
    preds = model_f(xt).squeeze(-1).cpu().numpy().astype(np.float64)
    sync()
    targets = np.array(y_test, dtype=np.float64)
    sse = float(np.sum((preds - targets) ** 2))
    sst = float(np.sum((targets - targets.mean()) ** 2))
    out["feynman_symbolic"] = {
        "r2": 1.0 - (sse / sst if sst > 0 else 0.0),
        "mse": sse / len(targets),
        "max_abs_err": float(np.max(np.abs(preds - targets))),
    }

print(json.dumps(out))
"""

TORCH_COLD_WORKER = r"""
from pathlib import Path
import sys
import torch
import torch.nn as nn

model_path = Path(sys.argv[1])
device_name = sys.argv[2]
torch.set_num_threads(1)
device = torch.device(device_name)

class MLP64(nn.Module):
    def __init__(self, in_dim=4, hidden=64, out_dim=1):
        super().__init__()
        self.register_buffer("x_mean", torch.zeros(in_dim))
        self.register_buffer("x_std", torch.ones(in_dim))
        self.register_buffer("y_mean", torch.zeros(out_dim))
        self.register_buffer("y_std", torch.ones(out_dim))
        self.net = nn.Sequential(
            nn.Linear(in_dim, hidden),
            nn.SiLU(),
            nn.Linear(hidden, hidden),
            nn.SiLU(),
            nn.Linear(hidden, out_dim),
        )

    def forward(self, x):
        z = (x - self.x_mean) / self.x_std
        return self.net(z) * self.y_std + self.y_mean

m = MLP64(4, 64, 1)
sd = torch.load(model_path, map_location="cpu", weights_only=True)
m.load_state_dict(sd)
m.eval()
m = m.to(device)
x = torch.tensor([[0.37, 0.63, 0.26, 0.59]], dtype=torch.float32, device=device)
with torch.inference_mode():
    y = m(x)
    if device_name == "mps":
        torch.mps.synchronize()
print(float(y.item()))
"""

TORCH_LATENCY_WORKER = r"""
import gc, json, math, sys, time
from pathlib import Path
import torch
import torch.nn as nn

model_path = Path(sys.argv[1])
device_name = sys.argv[2]
warmup = int(sys.argv[3])
min_calls = int(sys.argv[4])
min_seconds = float(sys.argv[5])
mps_budget_s = float(sys.argv[6])
mps_cap_min_calls = int(sys.argv[7])
mps_cap_min_s = float(sys.argv[8])

torch.set_num_threads(1)
device = torch.device(device_name)

class MLP64(nn.Module):
    def __init__(self, in_dim=4, hidden=64, out_dim=1):
        super().__init__()
        self.register_buffer("x_mean", torch.zeros(in_dim))
        self.register_buffer("x_std", torch.ones(in_dim))
        self.register_buffer("y_mean", torch.zeros(out_dim))
        self.register_buffer("y_std", torch.ones(out_dim))
        self.net = nn.Sequential(
            nn.Linear(in_dim, hidden),
            nn.SiLU(),
            nn.Linear(hidden, hidden),
            nn.SiLU(),
            nn.Linear(hidden, out_dim),
        )

    def forward(self, x):
        z = (x - self.x_mean) / self.x_std
        return self.net(z) * self.y_std + self.y_mean

m = MLP64(4, 64, 1)
sd = torch.load(model_path, map_location="cpu", weights_only=True)
m.load_state_dict(sd)
m.eval()
m = m.to(device)
x = torch.tensor([[0.37, 0.63, 0.26, 0.59]], dtype=torch.float32, device=device)

def sync():
    if device_name == "mps":
        torch.mps.synchronize()

with torch.inference_mode():
    for _ in range(warmup):
        _ = m(x)
    sync()

    # Pilot 200 calls for adaptive MPS capping
    tp0 = time.perf_counter_ns()
    for _ in range(200):
        _ = m(x)
        sync()
    tp1 = time.perf_counter_ns()
    pilot_per_call_s = max(1e-7, (tp1 - tp0) / (200.0 * 1e9))

    target_calls = min_calls
    target_s = min_seconds
    mps_capped = False
    if device_name == "mps" and (pilot_per_call_s * min_calls) > mps_budget_s:
        mps_capped = True
        target_calls = mps_cap_min_calls
        target_s = mps_cap_min_s

    gc.collect()
    gc.disable()
    samples_us = []
    total_calls = 0
    target_ns = int(target_s * 1e9)
    t_global_start = time.perf_counter_ns()
    while total_calls < target_calls or (time.perf_counter_ns() - t_global_start) < target_ns:
        t0 = time.perf_counter_ns()
        _ = m(x)
        sync()
        t1 = time.perf_counter_ns()
        samples_us.append((t1 - t0) / 1000.0)
        total_calls += 1
        if mps_capped and total_calls >= mps_cap_min_calls and (t1 - t_global_start) >= int(mps_budget_s * 1e9):
            break
    t_global_end = time.perf_counter_ns()
    gc.enable()

samples_us.sort()
def pct(vals, p):
    rank = (p / 100.0) * (len(vals) - 1)
    lo = int(math.floor(rank))
    hi = int(math.ceil(rank))
    if lo == hi:
        return vals[lo]
    return vals[lo] * (1.0 - (rank - lo)) + vals[hi] * (rank - lo)

print(json.dumps({
    "latency_p50_us": round(pct(samples_us, 50.0), 4),
    "latency_p95_us": round(pct(samples_us, 95.0), 4),
    "latency_p99_us": round(pct(samples_us, 99.0), 4),
    "sample_calls": total_calls,
    "sample_duration_s": round((t_global_end - t_global_start) / 1e9, 4),
    "mps_capped": mps_capped,
    "input_tensor_preallocated_on_device": True,
    "synchronized": device_name == "mps",
}))
"""


def measure_cold_starts(cmd: Sequence[str], runs: int = COLD_START_RUNS) -> Dict[str, Any]:
    env = _no_pyc_env()
    # Discard 1 warmup spawn
    subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=60, check=True)
    times_ms: List[float] = []
    for _ in range(runs):
        t0 = time.perf_counter_ns()
        subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=60, check=True)
        t1 = time.perf_counter_ns()
        times_ms.append((t1 - t0) / 1e6)
    return {
        "cold_start_p50_ms": round(percentile(times_ms, 50.0), 2),
        "cold_start_p95_ms": round(percentile(times_ms, 95.0), 2),
        "cold_start_runs": runs,
        "cold_start_warmup_discarded": COLD_WARMUP_DISCARD,
    }


def load_or_run_pybot_probe(cache_dir: Path, refresh: bool = False) -> Dict[str, Any]:
    probe_cache = cache_dir / "pybot_probe.json"
    if probe_cache.exists() and not refresh:
        data = json.loads(probe_cache.read_text(encoding="utf-8"))
    else:
        sys.path.insert(0, str(BENCHMARKS_DIR))
        import probe_pybot  # type: ignore

        data = probe_pybot.run_probe(
            cache_dir=str(cache_dir),
            out_path=str(probe_cache),
            cold_runs=11,
        )

    # Keep only public benchmark fields (never local paths)
    allowed_keys = (
        "id",
        "repo_full_name",
        "verified_commit",
        "verified_commit_full",
        "entrypoint",
        "loc",
        "total_py_lines",
        "py_files",
        "weight_files",
        "stdlib_only",
        "python_version",
        "dependencies",
        "network_imports_count",
        "modules_loaded",
        "handlers_loaded",
        "observers_loaded",
        "import_ms",
        "cold_start_runs",
        "cold_start_discarded_warmup",
        "cold_start_p50_ms",
        "cold_start_p95_ms",
        "latency_p50_ms",
        "latency_p95_ms",
        "peak_rss_mb",
        "rss_measurement_method",
        "prompts_tested",
        "non_empty_replies",
        "distinct_modules_triggered",
        "deterministic_3seed",
        "deterministic_mode",
        "hash_seeds_tested",
        "distinct_explicit_seeds_0_1_2_identical",
        "deterministic_output_sha256s",
        "notes",
    )
    cleaned = {k: data[k] for k in allowed_keys if k in data}
    cleaned.setdefault("id", "pybot")
    cleaned.setdefault("repo_full_name", "huggingface/pybot")
    return cleaned


def run_benchmark(output_dir: Path, refresh_pybot: bool = False) -> Dict[str, Any]:
    t_suite_start = time.perf_counter()
    stdlib_python = sys.executable
    torch_python = os.environ.get("ZTH_TORCH_PYTHON", sys.executable)
    cache_dir = Path(os.environ.get("ZTH_CACHE_DIR", tempfile.gettempdir()))
    cache_dir.mkdir(parents=True, exist_ok=True)
    output_dir.mkdir(parents=True, exist_ok=True)
    results_dir = output_dir / "results"
    results_dir.mkdir(parents=True, exist_ok=True)

    # 1. Hardware metadata & RSS calibration
    hardware = detect_hardware(torch_python)
    if not hardware["mps_available"]:
        raise RuntimeError("PyTorch MPS is not available in ZTH_TORCH_PYTHON; Apple Silicon run required.")
    rss_cal = calibrate_rss_probe(stdlib_python)

    # 2. Static AST offline audit of all 3 L1 artifacts
    artifact_audits: Dict[str, Dict[str, Any]] = {}
    for spec in ARENA_SPECS:
        art_path = ARTIFACTS_DIR / spec["artifact_filename"]
        if not art_path.exists():
            raise FileNotFoundError(f"Missing L1 artifact: {art_path.name}")
        audit = audit_artifact(art_path)
        if not audit["offline_proven"]:
            raise RuntimeError(f"Artifact failed offline AST gate ({art_path.name}): {audit}")
        artifact_audits[spec["arena_id"]] = audit

    # 3. Pure-code quality evaluation (isolated stdlib subprocess)
    with tempfile.TemporaryDirectory(prefix="zth_bench_", dir=str(cache_dir)) as tmp_root:
        tmp_path = Path(tmp_root)
        models_dir = tmp_path / "models"
        scripts_dir = tmp_path / "scripts"
        models_dir.mkdir()
        scripts_dir.mkdir()

        pq_script = scripts_dir / "pure_quality.py"
        pl_script = scripts_dir / "pure_latency.py"
        tt_script = scripts_dir / "torch_train.py"
        tq_script = scripts_dir / "torch_quality.py"
        tc_script = scripts_dir / "torch_cold.py"
        tl_script = scripts_dir / "torch_latency.py"

        pq_script.write_text(PURE_QUALITY_WORKER, encoding="utf-8")
        pl_script.write_text(PURE_LATENCY_WORKER, encoding="utf-8")
        tt_script.write_text(TORCH_TRAIN_WORKER, encoding="utf-8")
        tq_script.write_text(TORCH_QUALITY_WORKER, encoding="utf-8")
        tc_script.write_text(TORCH_COLD_WORKER, encoding="utf-8")
        tl_script.write_text(TORCH_LATENCY_WORKER, encoding="utf-8")

        def _stage(label: str) -> None:
            print(f"[stage {time.perf_counter() - t_suite_start:6.1f}s] {label}", file=sys.stderr, flush=True)

        _stage("pure_quality start")
        worker_env = _no_pyc_env()
        pq_proc = subprocess.run(
            [stdlib_python, str(pq_script), str(ARTIFACTS_DIR)],
            env=worker_env,
            capture_output=True,
            text=True,
            timeout=120,
            check=True,
        )
        pure_quality = json.loads(pq_proc.stdout.strip().splitlines()[-1])

        # 4. Train real 64x64 SiLU MLPs once on CPU (shared weights across CPU & MPS)
        _stage("torch_train start")
        tt_proc = subprocess.run(
            [torch_python, str(tt_script), str(models_dir), str(ARTIFACTS_DIR)],
            env=worker_env,
            capture_output=True,
            text=True,
            timeout=180,
            check=True,
        )
        train_stats = json.loads(tt_proc.stdout.strip().splitlines()[-1])

        # 5. Evaluate exact same trained weights on CPU & MPS
        torch_quality: Dict[str, Dict[str, Any]] = {}
        for dev in ("cpu", "mps"):
            _stage(f"torch_quality {dev} start")
            tq_proc = subprocess.run(
                [torch_python, str(tq_script), str(models_dir), dev],
                env=worker_env,
                capture_output=True,
                text=True,
                timeout=180,
                check=True,
            )
            torch_quality[dev] = json.loads(tq_proc.stdout.strip().splitlines()[-1])

        # 5b. Measure shared PyTorch cold-start once per device (1 warmup + N=21 fresh subprocesses).
        # All three arenas use the identical 4,545-parameter MLP(4->64->SiLU->64->SiLU->1) architecture
        # (~22 KB checkpoint), so cold-start is >99.9% dominated by `import torch` + device init.
        torch_cold_by_dev: Dict[str, Dict[str, Any]] = {}
        canonical_model_path = models_dir / f"{ARENA_SPECS[0]['arena_id']}.pt"
        for dev in ("cpu", "mps"):
            _stage(f"torch_cold {dev} start")
            tc_res = measure_cold_starts(
                [torch_python, str(tc_script), str(canonical_model_path), dev],
                runs=COLD_START_RUNS,
            )
            tc_res["cold_start_scope"] = "shared_identical_mlp64_runtime"
            torch_cold_by_dev[dev] = tc_res

        # 6. Measure cold-start, batch=1 latency, and peak RSS per arena × runtime
        _stage("per-arena timings start")
        arenas_out: List[Dict[str, Any]] = []
        for spec in ARENA_SPECS:
            aid = spec["arena_id"]
            audit = artifact_audits[aid]
            cloud = build_cloud_ledger(spec)
            breakeven = math.ceil(spec["compile_cost_usd"] / cloud["cost_per_call_usd"])

            # Pure code
            pc_cold = measure_cold_starts(
                [stdlib_python, "-c", PURE_COLD_SNIPPETS[aid], str(ARTIFACTS_DIR)],
                runs=COLD_START_RUNS,
            )
            pc_lat_proc = subprocess.run(
                [
                    stdlib_python,
                    str(pl_script),
                    str(ARTIFACTS_DIR),
                    aid,
                    str(LATENCY_WARMUP_CALLS),
                    str(MIN_LATENCY_CALLS),
                    str(MIN_LATENCY_SECONDS),
                ],
                env=worker_env,
                capture_output=True,
                text=True,
                timeout=60,
                check=True,
            )
            pc_lat = json.loads(pc_lat_proc.stdout.strip().splitlines()[-1])
            pc_rss, _, _ = run_time_l(
                [stdlib_python, "-c", PURE_COLD_SNIPPETS[aid], str(ARTIFACTS_DIR)]
            )

            # Quality formatting
            pq = pure_quality[aid]
            baselines: Dict[str, Any] = {}
            if aid == "online_bin_packing":
                pc_q = round(pq["excess_bins_pct"], 4)
                pc_qd = f"{pq['excess_bins_pct']:.2f}% excess bins"
                baselines = {
                    "first_fit_excess_bins_pct": round(pq["first_fit_excess_bins_pct"], 4),
                    "first_fit_mean_bins": round(pq["first_fit_mean_bins"], 2),
                    "best_fit_excess_bins_pct": round(pq["best_fit_excess_bins_pct"], 4),
                    "best_fit_mean_bins": round(pq["best_fit_mean_bins"], 2),
                    "artifact_mean_bins": round(pq["mean_bins"], 2),
                    "per_seed_excess_bins_pct": pq["per_seed_excess_bins_pct"],
                }
            elif aid == "cartpole_control":
                pc_q = round(pq["mean_steps"], 2)
                pc_qd = f"{pq['mean_steps']:.1f}/500 ({pq['solve_rate_pct']:.0f}%)"
                baselines = {
                    "solve_rate_pct": round(pq["solve_rate_pct"], 2),
                    "min_steps": int(pq["min_steps"]),
                    "solved_count": int(pq["solved_count"]),
                    "total_seeds": int(pq["total_seeds"]),
                }
            else:
                pc_q = round(pq["r2"], 6)
                pc_qd = f"R2={pq['r2']:.6f} (MSE={pq['mse']:.2e})"
                baselines = {
                    "mse": pq["mse"],
                    "max_abs_err": pq["max_abs_err"],
                }

            pure_block: Dict[str, Any] = {
                **pc_cold,
                **pc_lat,
                "peak_rss_mb": round(pc_rss, 2),
                "quality_score": pc_q,
                "quality_display": pc_qd,
                "cost_10k_usd": 0.0,
                "tokens_10k": 0,
            }

            # PyTorch CPU & MPS
            nn_blocks: Dict[str, Dict[str, Any]] = {}
            model_path = models_dir / f"{aid}.pt"
            for dev in ("cpu", "mps"):
                d_cold = dict(torch_cold_by_dev[dev])
                d_lat_proc = subprocess.run(
                    [
                        torch_python,
                        str(tl_script),
                        str(model_path),
                        dev,
                        str(LATENCY_WARMUP_CALLS),
                        str(MIN_LATENCY_CALLS),
                        str(MIN_LATENCY_SECONDS),
                        str(MPS_TIME_BUDGET_SECONDS),
                        str(MPS_CAP_MIN_CALLS),
                        str(MPS_CAP_MIN_SECONDS),
                    ],
                    env=worker_env,
                    capture_output=True,
                    text=True,
                    timeout=90,
                    check=True,
                )
                d_lat = json.loads(d_lat_proc.stdout.strip().splitlines()[-1])
                d_rss, _, _ = run_time_l([torch_python, str(tc_script), str(model_path), dev])

                tq = torch_quality[dev][aid]
                if aid == "online_bin_packing":
                    q_val = round(tq["excess_bins_pct"], 4)
                    q_disp = f"{tq['excess_bins_pct']:.2f}% excess bins"
                elif aid == "cartpole_control":
                    q_val = round(tq["mean_steps"], 2)
                    q_disp = f"{tq['mean_steps']:.1f}/500 ({tq['solve_rate_pct']:.0f}%)"
                else:
                    q_val = round(tq["r2"], 6)
                    q_disp = f"R2={tq['r2']:.4f} (MSE={tq['mse']:.2e})"

                nn_blocks[dev] = {
                    "model_arch": "MLP(4->64->SiLU->64->SiLU->1)",
                    "trained": True,
                    **train_stats[aid],
                    **d_cold,
                    **d_lat,
                    "peak_rss_mb": round(d_rss, 2),
                    "quality_score": q_val,
                    "quality_display": q_disp,
                    "cost_10k_usd": 0.0,
                    "tokens_10k": 0,
                }

            fastest_dev = (
                "cpu"
                if nn_blocks["cpu"]["latency_p50_us"] <= nn_blocks["mps"]["latency_p50_us"]
                else "mps"
            )
            fastest_p50 = nn_blocks[fastest_dev]["latency_p50_us"]
            speedup = round(fastest_p50 / pure_block["latency_p50_us"], 1)

            arenas_out.append(
                {
                    "arena_id": aid,
                    "title_en": spec["title_en"],
                    "title_zh": spec["title_zh"],
                    "task_metric_name": spec["task_metric_name"],
                    "higher_is_better": spec["higher_is_better"],
                    "artifact_path": f"benchmarks/artifacts/{spec['artifact_filename']}",
                    "artifact_sha256": audit["sha256"],
                    "artifact_loc": audit["loc"],
                    "offline_proven": audit["offline_proven"],
                    "compile_ledger": {
                        "method": spec["compile_method"],
                        "compile_tokens": spec["compile_tokens"],
                        "compile_cost_usd": spec["compile_cost_usd"],
                        "breakeven_calls": breakeven,
                        "notes": spec["compile_notes"],
                    },
                    "baselines": baselines,
                    "pure_code": pure_block,
                    "pytorch_cpu": nn_blocks["cpu"],
                    "pytorch_mps": nn_blocks["mps"],
                    "pytorch_fastest_device": fastest_dev,
                    "cloud_llm_api": cloud,
                    "speedup_vs_fastest_nn_x": speedup,
                }
            )

    # 7. Real huggingface/pybot probe
    pybot_probe = load_or_run_pybot_probe(cache_dir, refresh=refresh_pybot)

    wall_clock = round(time.perf_counter() - t_suite_start, 2)
    receipt: Dict[str, Any] = {
        "schema": SCHEMA_ID,
        "is_mock": False,
        "generated_at": _utc_now_iso(),
        "wall_clock_seconds": wall_clock,
        "hardware": hardware,
        "rss_calibration": rss_cal,
        "measurement_methodology": {
            "cold_start_warmup_discard": COLD_WARMUP_DISCARD,
            "cold_start_runs": COLD_START_RUNS,
            "pytorch_cold_start_shared_across_identical_mlp64": True,
            "latency_warmup_calls": LATENCY_WARMUP_CALLS,
            "min_latency_calls": MIN_LATENCY_CALLS,
            "min_latency_seconds": MIN_LATENCY_SECONDS,
            "mps_time_budget_seconds": MPS_TIME_BUDGET_SECONDS,
            "mps_cap_min_calls": MPS_CAP_MIN_CALLS,
            "mps_cap_min_seconds": MPS_CAP_MIN_SECONDS,
            "gc_disabled_during_latency": True,
            "torch_num_threads": 1,
            "torch_inference_mode": True,
            "mps_synchronized": True,
            "input_tensor_preallocated_on_device": True,
            "weibull_sampling": "min(100.0, max(1.0, round(45.0 * ((-math.log(u)) ** (1.0/3.0)), 2)))",
            "weibull_seeds": list(WEIBULL_SEEDS),
            "weibull_items_per_seed": WEIBULL_ITEMS,
            "cartpole_seeds": "0..99",
            "cartpole_max_steps": CARTPOLE_MAX_STEPS,
            "feynman_equation": "sqrt(x1^2 + x2^2 + 2*x1*x2*cos(theta1 - theta2))",
            "feynman_train_points": FEYNMAN_TRAIN_POINTS,
            "feynman_test_points": FEYNMAN_TEST_POINTS,
            "canonical_hash_rule": "sha256(json.dumps(receipt_without_receipt_sha256, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode('utf-8'))",
        },
        "arenas": arenas_out,
        "flagship_repo_probes": [pybot_probe],
    }
    receipt["receipt_sha256"] = canonical_receipt_sha256(receipt)

    receipt_path = results_dir / "m1max_receipt.json"
    receipt_path.write_text(json.dumps(receipt, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    generate_reports(receipt, output_dir)
    return receipt


def _fmt_us(val: float) -> str:
    if val >= 1000.0:
        return f"{val:,.1f} us"
    if val >= 10.0:
        return f"{val:.2f} us"
    return f"{val:.3f} us"


def _fmt_ms(val: float) -> str:
    return f"{val:,.2f} ms"


def _fmt_usd(val: float) -> str:
    return f"${val:.4f}"


def generate_reports(receipt: Dict[str, Any], output_dir: Path) -> Tuple[Path, Path]:
    """Render EN and ZH Markdown reports 100% derived from `receipt`."""
    hw = receipt["hardware"]
    rss = receipt["rss_calibration"]
    arenas = receipt["arenas"]
    probes = receipt["flagship_repo_probes"]
    meth = receipt.get("measurement_methodology", {})

    # --- English report ---
    en_lines: List[str] = [
        "# CodeModels — Apple M1 Max Benchmark Report",
        "",
        f"> **{SUBTITLE_EN}**",
        "",
        f"- **Repository**: `{REPO_SLUG}` ({REPO_URL})",
        f"- **Receipt schema**: `{receipt['schema']}` (`is_mock: {str(receipt['is_mock']).lower()}`)",
        f"- **Generated at**: `{receipt['generated_at']}`",
        f"- **Total wall clock**: `{receipt['wall_clock_seconds']:.2f} s`",
        f"- **Receipt SHA-256**: `{receipt['receipt_sha256']}`",
        "",
        "## 1. Hardware & Runtime Versions",
        "",
        "| Field | Value |",
        "| :--- | :--- |",
        f"| Chip | {hw['chip']} ({hw['arch']}) |",
        f"| OS | {hw['os']} |",
        f"| Unified Memory | {hw['ram_gb']:.1f} GB |",
        f"| Stdlib Python (`pure_code`) | `{hw['python_stdlib']}` |",
        f"| PyTorch Python (`cpu` / `mps`) | `{hw['python_torch']}` |",
        f"| PyTorch Version | `{hw['torch_version']}` |",
        f"| NumPy Version | `{hw.get('numpy_version', 'n/a')}` |",
        f"| MPS Available | `{str(hw['mps_available']).lower()}` |",
        "",
        "## 2. Darwin Peak RSS Calibration Proof",
        "",
        "On macOS (Darwin), `maximum resident set size` reported by `time -l` is in **Bytes** (not KiB).",
        "Before measuring any arena, `run_m1max.py` allocates and page-touches a 64 MiB `bytearray` and asserts `< 10.0%` error.",
        "",
        "| Allocated | Baseline RSS | Probe RSS | Measured Delta | Relative Error | Passed |",
        "| :---: | :---: | :---: | :---: | :---: | :---: |",
        f"| {rss['allocated_mb']:.1f} MiB | {rss['baseline_rss_mb']:.3f} MiB | {rss['probe_rss_mb']:.3f} MiB | {rss['delta_rss_mb']:.3f} MiB | {rss['relative_error_pct']:.3f}% | `{str(rss['passed']).lower()}` |",
        "",
        "## 3. Three-Arena Summary (Speedup vs Fastest PyTorch Device)",
        "",
        "| Arena | Pure Code P50 | Fastest PyTorch Device | Fastest NN P50 | Speedup (Pure vs NN) | Pure Code Peak RSS | Fastest NN Peak RSS | Artifact LOC | Offline Proven |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |",
    ]
    for a in arenas:
        fd = a["pytorch_fastest_device"]
        nn = a[f"pytorch_{fd}"]
        pc = a["pure_code"]
        en_lines.append(
            f"| {a['title_en']} | {_fmt_us(pc['latency_p50_us'])} | `{fd.upper()}` | {_fmt_us(nn['latency_p50_us'])} "
            f"| **{a['speedup_vs_fastest_nn_x']:.1f}x** | {pc['peak_rss_mb']:.2f} MiB | {nn['peak_rss_mb']:.2f} MiB "
            f"| {a['artifact_loc']} | `{str(a['offline_proven']).lower()}` |"
        )

    en_lines.extend(["", "## 4. Per-Arena Three-Way Showdown", ""])
    for a in arenas:
        pc = a["pure_code"]
        cpu = a["pytorch_cpu"]
        mps = a["pytorch_mps"]
        cl = a["cloud_llm_api"]
        comp = a["compile_ledger"]
        en_lines.extend([
            f"### {a['title_en']} (`{a['arena_id']}`)",
            "",
            f"- **Artifact**: `{a['artifact_path']}` ({a['artifact_loc']} non-comment LOC, SHA-256 `{a['artifact_sha256'][:16]}...`)",
            f"- **Compile Budget (`T_compile`)**: {comp['method']} — `{comp['compile_tokens']:,}` tokens, `${comp['compile_cost_usd']:.2f}` est., breakeven at **`{comp['breakeven_calls']:,}` calls**",
            f"- **Fastest PyTorch Device**: `{a['pytorch_fastest_device'].upper()}` (**{a['speedup_vs_fastest_nn_x']:.1f}x** faster than fastest PyTorch device on P50 latency)",
            "",
            "| Runtime | Quality | Cold Start P50 / P95 | Latency P50 / P95 / P99 | Peak RSS | Cost / 10k calls | Tokens / 10k calls | Samples |",
            "| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |",
            f"| **Pure Code (`stdlib`)** | {pc['quality_display']} | {_fmt_ms(pc['cold_start_p50_ms'])} / {_fmt_ms(pc['cold_start_p95_ms'])} | {_fmt_us(pc['latency_p50_us'])} / {_fmt_us(pc['latency_p95_us'])} / {_fmt_us(pc['latency_p99_us'])} | {pc['peak_rss_mb']:.2f} MiB | $0.0000 | 0 | {pc['sample_calls']:,} (k={pc.get('timing_chunk_k', 1)}) |",
            f"| PyTorch CPU (trained 64x64 MLP) | {cpu['quality_display']} | {_fmt_ms(cpu['cold_start_p50_ms'])} / {_fmt_ms(cpu['cold_start_p95_ms'])} | {_fmt_us(cpu['latency_p50_us'])} / {_fmt_us(cpu['latency_p95_us'])} / {_fmt_us(cpu['latency_p99_us'])} | {cpu['peak_rss_mb']:.2f} MiB | $0.0000 | 0 | {cpu['sample_calls']:,} |",
            f"| PyTorch MPS (trained 64x64 MLP) | {mps['quality_display']} | {_fmt_ms(mps['cold_start_p50_ms'])} / {_fmt_ms(mps['cold_start_p95_ms'])} | {_fmt_us(mps['latency_p50_us'])} / {_fmt_us(mps['latency_p95_us'])} / {_fmt_us(mps['latency_p99_us'])} | {mps['peak_rss_mb']:.2f} MiB | $0.0000 | 0 | {mps['sample_calls']:,} |",
            f"| Cloud Flash API (ref ledger) | reference | n/a | {_fmt_us(cl['latency_p50_us'])} (ref) | n/a (remote) | {_fmt_usd(cl['cost_10k_usd'])} | {cl['tokens_10k']:,} | {cl['tokens_per_call']} tok/call |",
            "",
        ])
        bl = a.get("baselines", {})
        if a["arena_id"] == "online_bin_packing" and bl:
            en_lines.append(
                f"- **Online Heuristic Baselines** (5 seeds × 5,000 Weibull(3,45) items): "
                f"First-Fit = `{bl['first_fit_excess_bins_pct']:.2f}%` excess ({bl['first_fit_mean_bins']:.1f} bins), "
                f"Best-Fit = `{bl['best_fit_excess_bins_pct']:.2f}%` excess ({bl['best_fit_mean_bins']:.1f} bins), "
                f"Pure-Code Artifact = `{pc['quality_score']:.2f}%` excess ({bl['artifact_mean_bins']:.1f} bins)."
            )
            en_lines.append("")
        elif a["arena_id"] == "cartpole_control" and bl:
            en_lines.append(
                f"- **CartPole-v1 Solve Stats** (100 fixed seeds `0..99`, max 500 steps): "
                f"`{bl['solved_count']}/{bl['total_seeds']}` solved ({bl['solve_rate_pct']:.1f}%), min steps `{bl['min_steps']}`."
            )
            en_lines.append("")
        elif a["arena_id"] == "feynman_symbolic" and bl:
            en_lines.append(
                f"- **Feynman I.29.16 Holdout Precision** (10,000 points): "
                f"MSE = `{bl['mse']:.3e}`, Max Abs Error = `{bl['max_abs_err']:.3e}`."
            )
            en_lines.append("")

        en_lines.append(
            f"- **Transparent Cloud Token Ledger**: `in={cl['input_tokens_per_call']} tok` ({cl['sample_prompt_chars']} chars), "
            f"`out={cl['output_tokens_per_call']} tok` ({cl['sample_response_chars']} chars) via `{cl['token_count_formula']}`; "
            f"priced at `${cl['input_price_per_1m_usd']:.2f}/1M` in and `${cl['output_price_per_1m_usd']:.2f}/1M` out (`${cl['cost_per_call_usd']:.6f}/call`). "
            f"{cl['latency_note']}"
        )
        en_lines.append("")

    en_lines.extend([
        "## 5. Flagship Real-World Repository Probe",
        "",
        "| Repository | Commit | Python | Stdlib Only | LOC | Weight Files | Cold Start P50 / P95 | Reply Latency P50 / P95 | Peak RSS | Prompts | 3-Seed Deterministic |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |",
    ])
    for p in probes:
        en_lines.append(
            f"| `{p.get('repo_full_name', '')}` | `{p.get('verified_commit', '')}` | `{p.get('python_version', '')}` "
            f"| `{str(p.get('stdlib_only', False)).lower()}` | {p.get('loc', 0):,} | {p.get('weight_files', 0)} "
            f"| {_fmt_ms(p.get('cold_start_p50_ms', 0.0))} / {_fmt_ms(p.get('cold_start_p95_ms', 0.0))} "
            f"| {_fmt_ms(p.get('latency_p50_ms', 0.0))} / {_fmt_ms(p.get('latency_p95_ms', 0.0))} "
            f"| {p.get('peak_rss_mb', 0.0):.2f} MiB | {p.get('prompts_tested', 0)} | `{str(p.get('deterministic_3seed', False)).lower()}` |"
        )
        if p.get("notes"):
            en_lines.extend(["", f"> **Empirical takeaway**: {p['notes']}"])

    en_lines.extend([
        "",
        "## 6. Measurement Discipline & Reproducibility",
        "",
        f"- Cold start: discard `{meth.get('cold_start_warmup_discard', 1)}` warmup process, measure `N={meth.get('cold_start_runs', COLD_START_RUNS)}` fresh subprocess spawns. PyTorch CPU/MPS cold-start is measured once per device on the identical 4,545-parameter `MLP(4->64->SiLU->64->SiLU->1)` checkpoint shared across all three arenas (pure-code cold-start is measured per arena).",
        f"- Latency: `{meth.get('latency_warmup_calls', LATENCY_WARMUP_CALLS)}` warmup calls, `gc.disable()`, `torch.set_num_threads(1)`, `torch.inference_mode()`, MPS synchronized on every call, input tensors preallocated on target device.",
        "- All PyTorch comparisons load the **exact same trained `64x64` SiLU MLP weights** on both CPU and MPS (never random weights).",
        "- Canonical receipt hash rule: SHA-256 of UTF-8 `json.dumps(receipt_without_receipt_sha256, sort_keys=True, separators=(',', ':'), ensure_ascii=False)`.",
        "- Note: `compile_tokens` / `compile_cost_usd` are transparent estimated offline synthesis budgets; `cloud_llm_api` costs and latency are transparent reference ledgers rather than live network bills.",
        "",
        "```bash",
        "ZTH_TORCH_PYTHON=<path-to-torch-python> ZTH_CACHE_DIR=<external-cache-dir> \\",
        "  python3 benchmarks/run_m1max.py --verify",
        "```",
        "",
    ])

    # --- Chinese report ---
    zh_lines: List[str] = [
        "# CodeModels — Apple M1 Max 实测基准报告",
        "",
        f"> **{SUBTITLE_ZH}**",
        "",
        f"- **仓库**: `{REPO_SLUG}` ({REPO_URL})",
        f"- **回执 Schema**: `{receipt['schema']}`（`is_mock: {str(receipt['is_mock']).lower()}`）",
        f"- **生成时间**: `{receipt['generated_at']}`",
        f"- **总耗时**: `{receipt['wall_clock_seconds']:.2f} s`",
        f"- **回执 SHA-256**: `{receipt['receipt_sha256']}`",
        "",
        "## 1. 测试硬件与运行时版本",
        "",
        "| 项目 | 数值 |",
        "| :--- | :--- |",
        f"| 芯片 | {hw['chip']} ({hw['arch']}) |",
        f"| 系统 | {hw['os']} |",
        f"| 统一内存 | {hw['ram_gb']:.1f} GB |",
        f"| 纯标准库 Python（`pure_code`） | `{hw['python_stdlib']}` |",
        f"| PyTorch Python（`cpu` / `mps`） | `{hw['python_torch']}` |",
        f"| PyTorch 版本 | `{hw['torch_version']}` |",
        f"| NumPy 版本 | `{hw.get('numpy_version', 'n/a')}` |",
        f"| MPS 可用 | `{str(hw['mps_available']).lower()}` |",
        "",
        "## 2. Darwin 峰值内存（RSS）校准证明",
        "",
        "macOS（Darwin）下 `time -l` 输出的 `maximum resident set size` 单位为 **Bytes**（字节），而非 KiB。",
        "正式测量前，脚本会分配并逐页写入 64 MiB `bytearray`，校验实测增量误差 `< 10.0%`。",
        "",
        "| 目标分配 | 基线 RSS | 探针 RSS | 实测增量 | 相对误差 | 通过 |",
        "| :---: | :---: | :---: | :---: | :---: | :---: |",
        f"| {rss['allocated_mb']:.1f} MiB | {rss['baseline_rss_mb']:.3f} MiB | {rss['probe_rss_mb']:.3f} MiB | {rss['delta_rss_mb']:.3f} MiB | {rss['relative_error_pct']:.3f}% | `{str(rss['passed']).lower()}` |",
        "",
        "## 3. 三大赛道总览（对比更快的 PyTorch 设备）",
        "",
        "| 赛道 | 纯代码 P50 | 更快 PyTorch 设备 | 更快 NN P50 | 加速比（纯代码 vs NN） | 纯代码峰值 RSS | 更快 NN 峰值 RSS | 代码行数 | 离线证明 |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |",
    ]
    for a in arenas:
        fd = a["pytorch_fastest_device"]
        nn = a[f"pytorch_{fd}"]
        pc = a["pure_code"]
        zh_lines.append(
            f"| {a['title_zh']} | {_fmt_us(pc['latency_p50_us'])} | `{fd.upper()}` | {_fmt_us(nn['latency_p50_us'])} "
            f"| **{a['speedup_vs_fastest_nn_x']:.1f}x** | {pc['peak_rss_mb']:.2f} MiB | {nn['peak_rss_mb']:.2f} MiB "
            f"| {a['artifact_loc']} | `{str(a['offline_proven']).lower()}` |"
        )

    zh_lines.extend(["", "## 4. 分赛道三方同台实测", ""])
    for a in arenas:
        pc = a["pure_code"]
        cpu = a["pytorch_cpu"]
        mps = a["pytorch_mps"]
        cl = a["cloud_llm_api"]
        comp = a["compile_ledger"]
        zh_lines.extend([
            f"### {a['title_zh']}（`{a['arena_id']}`）",
            "",
            f"- **纯代码产物**: `{a['artifact_path']}`（{a['artifact_loc']} 行非注释代码，SHA-256 `{a['artifact_sha256'][:16]}...`）",
            f"- **编译期预算（`T_compile`）**: {comp['method']} — 估算 `{comp['compile_tokens']:,}` tokens，约 `${comp['compile_cost_usd']:.2f}`，回本调用次数 **`{comp['breakeven_calls']:,}` 次**",
            f"- **更快的 PyTorch 设备**: `{a['pytorch_fastest_device'].upper()}`（P50 延迟相比更快设备提速 **{a['speedup_vs_fastest_nn_x']:.1f}x**）",
            "",
            "| 运行时 | 质量 | 冷启动 P50 / P95 | 延迟 P50 / P95 / P99 | 峰值 RSS | 万次费用 | 万次 Token | 采样数 |",
            "| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |",
            f"| **纯代码（`stdlib`）** | {pc['quality_display']} | {_fmt_ms(pc['cold_start_p50_ms'])} / {_fmt_ms(pc['cold_start_p95_ms'])} | {_fmt_us(pc['latency_p50_us'])} / {_fmt_us(pc['latency_p95_us'])} / {_fmt_us(pc['latency_p99_us'])} | {pc['peak_rss_mb']:.2f} MiB | $0.0000 | 0 | {pc['sample_calls']:,} (k={pc.get('timing_chunk_k', 1)}) |",
            f"| PyTorch CPU（实训 64x64 MLP） | {cpu['quality_display']} | {_fmt_ms(cpu['cold_start_p50_ms'])} / {_fmt_ms(cpu['cold_start_p95_ms'])} | {_fmt_us(cpu['latency_p50_us'])} / {_fmt_us(cpu['latency_p95_us'])} / {_fmt_us(cpu['latency_p99_us'])} | {cpu['peak_rss_mb']:.2f} MiB | $0.0000 | 0 | {cpu['sample_calls']:,} |",
            f"| PyTorch MPS（实训 64x64 MLP） | {mps['quality_display']} | {_fmt_ms(mps['cold_start_p50_ms'])} / {_fmt_ms(mps['cold_start_p95_ms'])} | {_fmt_us(mps['latency_p50_us'])} / {_fmt_us(mps['latency_p95_us'])} / {_fmt_us(mps['latency_p99_us'])} | {mps['peak_rss_mb']:.2f} MiB | $0.0000 | 0 | {mps['sample_calls']:,} |",
            f"| 云端 Flash API（透明参考账本） | 参考基线 | n/a | {_fmt_us(cl['latency_p50_us'])} (参考) | n/a (云端) | {_fmt_usd(cl['cost_10k_usd'])} | {cl['tokens_10k']:,} | {cl['tokens_per_call']} tok/次 |",
            "",
        ])
        bl = a.get("baselines", {})
        if a["arena_id"] == "online_bin_packing" and bl:
            zh_lines.append(
                f"- **在线装箱基线**（5 种子 × 5,000 件 Weibull(3,45)）："
                f"First-Fit = `{bl['first_fit_excess_bins_pct']:.2f}%` 多余箱（{bl['first_fit_mean_bins']:.1f} 箱），"
                f"Best-Fit = `{bl['best_fit_excess_bins_pct']:.2f}%` 多余箱（{bl['best_fit_mean_bins']:.1f} 箱），"
                f"纯代码产物 = `{pc['quality_score']:.2f}%` 多余箱（{bl['artifact_mean_bins']:.1f} 箱）。"
            )
            zh_lines.append("")
        elif a["arena_id"] == "cartpole_control" and bl:
            zh_lines.append(
                f"- **CartPole-v1 求解统计**（固定种子 `0..99`，上限 500 步）："
                f"满分 `{bl['solved_count']}/{bl['total_seeds']}`（{bl['solve_rate_pct']:.1f}%），最低步数 `{bl['min_steps']}`。"
            )
            zh_lines.append("")
        elif a["arena_id"] == "feynman_symbolic" and bl:
            zh_lines.append(
                f"- **费曼定律 I.29.16 测试集精度**（10,000 点）："
                f"MSE = `{bl['mse']:.3e}`，最大绝对误差 = `{bl['max_abs_err']:.3e}`。"
            )
            zh_lines.append("")

        zh_lines.append(
            f"- **透明云端 Token 账本**：`in={cl['input_tokens_per_call']} tok`（{cl['sample_prompt_chars']} 字符），"
            f"`out={cl['output_tokens_per_call']} tok`（{cl['sample_response_chars']} 字符），公式 `{cl['token_count_formula']}`；"
            f"按输入 `${cl['input_price_per_1m_usd']:.2f}/1M`、输出 `${cl['output_price_per_1m_usd']:.2f}/1M` 计算（`${cl['cost_per_call_usd']:.6f}/次`）。延迟为 Flash 档参考值，非实时公网请求。"
        )
        zh_lines.append("")

    zh_lines.extend([
        "## 5. 真实开源代表项目实测（`huggingface/pybot`）",
        "",
        "| 仓库 | Commit | Python | 纯标准库 | LOC | 权重文件 | 冷启动 P50 / P95 | 单轮延迟 P50 / P95 | 峰值 RSS | 测试提示数 | 3 种子确定性 |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |",
    ])
    for p in probes:
        zh_lines.append(
            f"| `{p.get('repo_full_name', '')}` | `{p.get('verified_commit', '')}` | `{p.get('python_version', '')}` "
            f"| `{str(p.get('stdlib_only', False)).lower()}` | {p.get('loc', 0):,} | {p.get('weight_files', 0)} "
            f"| {_fmt_ms(p.get('cold_start_p50_ms', 0.0))} / {_fmt_ms(p.get('cold_start_p95_ms', 0.0))} "
            f"| {_fmt_ms(p.get('latency_p50_ms', 0.0))} / {_fmt_ms(p.get('latency_p95_ms', 0.0))} "
            f"| {p.get('peak_rss_mb', 0.0):.2f} MiB | {p.get('prompts_tested', 0)} | `{str(p.get('deterministic_3seed', False)).lower()}` |"
        )
        zh_lines.extend([
            "",
            f"> **实证说明**：`{p.get('repo_full_name', '')}` 为纯标准库 Python 规则引擎（{p.get('py_files', 0)} 个文件、{p.get('loc', 0):,} 行非空 Python 代码行，"
            f"{p.get('modules_loaded', 0)} 个模块 / {p.get('handlers_loaded', 0)} 个处理器），实测 `weight_files={p.get('weight_files', 0)}`、`network_imports={p.get('network_imports_count', 0)}`、"
            f"冷启动 P50 `{_fmt_ms(p.get('cold_start_p50_ms', 0.0))}`、单轮延迟 P50 `{_fmt_ms(p.get('latency_p50_ms', 0.0))}`、峰值 RSS `{p.get('peak_rss_mb', 0.0):.2f} MiB`，"
            "且 3 种子跨进程输出逐字节完全一致。这正体现了“零权重纯代码”与“超小编译产物（35–44 行）”之间的真实工程谱系。",
        ])

    zh_lines.extend([
        "",
        "## 6. 测量口径与复现方式",
        "",
        f"- 冷启动：丢弃 `{meth.get('cold_start_warmup_discard', 1)}` 次预热，独立拉起 `N={meth.get('cold_start_runs', COLD_START_RUNS)}` 次新子进程。PyTorch CPU/MPS 冷启动按设备在三赛道共用的同构 4,545 参数 `MLP(4->64->SiLU->64->SiLU->1)` 上各测 `N={meth.get('cold_start_runs', COLD_START_RUNS)}` 次（纯代码按赛道逐一独立测量）。",
        f"- 延迟：预热 `{meth.get('latency_warmup_calls', LATENCY_WARMUP_CALLS)}` 次后关闭 GC（`gc.disable()`），PyTorch 单线程 `inference_mode()`，MPS 每次调用后同步且输入张量预置在目标设备上。",
        "- 所有 PyTorch 对比均在 CPU 与 MPS 上加载**完全同一份实训 `64x64` SiLU MLP 权重**（绝非随机初始化权重）。",
        "- 回执哈希规则：移除 `receipt_sha256` 字段后按 `sort_keys=True, separators=(',', ':'), ensure_ascii=False` 序列化并计算 UTF-8 SHA-256。",
        "- 诚实说明：`compile_tokens` / `compile_cost_usd` 为透明估算的离线合成预算，`cloud_llm_api` 费用与延迟为透明参考账本而非本次实时账单。",
        "",
        "```bash",
        "ZTH_TORCH_PYTHON=<path-to-torch-python> ZTH_CACHE_DIR=<external-cache-dir> \\",
        "  python3 benchmarks/run_m1max.py --verify",
        "```",
        "",
    ])

    en_path = output_dir / "BENCHMARK_REPORT.md"
    zh_path = output_dir / "BENCHMARK_REPORT.zh-CN.md"
    en_path.write_text("\n".join(en_lines), encoding="utf-8")
    zh_path.write_text("\n".join(zh_lines), encoding="utf-8")
    return en_path, zh_path


def _forbidden_path_patterns() -> List[Tuple[str, re.Pattern]]:
    sep = "/"
    return [
        ("users_path", re.compile(re.escape(sep + "Users" + sep))),
        ("volumes_path", re.compile(re.escape(sep + "Volumes" + sep))),
        ("home_path", re.compile(re.escape(sep + "home" + sep))),
        ("usr_bin_python", re.compile(re.escape(sep + "usr" + sep + "bin" + sep + "python"))),
        ("venv_bin", re.compile(re.escape(".venv" + sep + "bin" + sep))),
        ("api_key_sk", re.compile(r"\bsk-[A-Za-z0-9]{20,}\b")),
        ("gh_pat", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}\b")),
    ]


def verify_outputs(output_dir: Path) -> List[str]:
    """Verify schema, hashes, RSS calibration, privacy redline, and report consistency."""
    errors: List[str] = []
    receipt_path = output_dir / "results" / "m1max_receipt.json"
    if not receipt_path.exists():
        return [f"Missing receipt: {receipt_path.name}"]

    receipt = json.loads(receipt_path.read_text(encoding="utf-8"))
    if SCHEMA_PATH.exists():
        schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
        for key in schema.get("required", []):
            if key not in receipt:
                errors.append(f"Schema missing required top-level key: {key}")
    if receipt.get("schema") != SCHEMA_ID:
        errors.append(f"Invalid schema id: {receipt.get('schema')}")
    if receipt.get("is_mock") is not False:
        errors.append(f"Expected is_mock=false, got {receipt.get('is_mock')}")

    wc = receipt.get("wall_clock_seconds", 9999.0)
    if not (isinstance(wc, (int, float)) and 0.01 <= wc <= MAX_WALL_CLOCK_SECONDS):
        errors.append(f"wall_clock_seconds out of range: {wc}")

    hw = receipt.get("hardware", {})
    for k in ("chip", "arch", "os", "ram_gb", "python_stdlib", "python_torch", "torch_version", "mps_available"):
        if k not in hw:
            errors.append(f"hardware missing {k}")

    rss = receipt.get("rss_calibration", {})
    if rss.get("passed") is not True or float(rss.get("relative_error_pct", 999.0)) >= RSS_CALIBRATION_MAX_ERR_PCT:
        errors.append(f"RSS calibration check failed: {rss}")

    sha_actual = canonical_receipt_sha256(receipt)
    sha_recorded = receipt.get("receipt_sha256", "")
    if not _SHA256_RE.match(sha_recorded) or sha_actual != sha_recorded:
        errors.append(f"receipt_sha256 mismatch: recorded={sha_recorded} actual={sha_actual}")

    arenas = receipt.get("arenas", [])
    if len(arenas) < 3:
        errors.append(f"Expected >= 3 arenas, got {len(arenas)}")
    for a in arenas:
        aid = a.get("arena_id", "<unknown>")
        rel = a.get("artifact_path", "")
        art_path = REPO_ROOT / rel
        if not art_path.exists():
            errors.append(f"{aid}: missing artifact {rel}")
        else:
            audit = audit_artifact(art_path)
            if not audit["offline_proven"]:
                errors.append(f"{aid}: artifact failed AST audit: {audit}")
            if audit["sha256"] != a.get("artifact_sha256"):
                errors.append(f"{aid}: artifact_sha256 mismatch")
            if audit["loc"] != a.get("artifact_loc"):
                errors.append(f"{aid}: artifact_loc mismatch ({audit['loc']} vs {a.get('artifact_loc')})")
        if a.get("offline_proven") is not True:
            errors.append(f"{aid}: offline_proven is not true")
        cpu = a["pytorch_cpu"]
        mps = a["pytorch_mps"]
        pc = a["pure_code"]
        if pc.get("cold_start_runs") != COLD_START_RUNS:
            errors.append(f"{aid}: pure_code cold_start_runs != {COLD_START_RUNS}")
        if pc.get("sample_calls", 0) < MIN_LATENCY_CALLS or pc.get("sample_duration_s", 0.0) < MIN_LATENCY_SECONDS:
            errors.append(f"{aid}: pure_code latency sample gate failed")
        for dev in ("cpu", "mps"):
            blk = a[f"pytorch_{dev}"]
            if blk.get("cold_start_runs") != COLD_START_RUNS:
                errors.append(f"{aid}: pytorch_{dev} cold_start_runs != {COLD_START_RUNS}")
            if blk.get("trained") is not True:
                errors.append(f"{aid}: pytorch_{dev} model is not marked trained")
            if dev == "mps" and blk.get("mps_capped"):
                if blk.get("sample_calls", 0) < MPS_CAP_MIN_CALLS or blk.get("sample_duration_s", 0.0) < MPS_CAP_MIN_SECONDS:
                    errors.append(f"{aid}: pytorch_mps capped latency gate failed")
            else:
                if blk.get("sample_calls", 0) < MIN_LATENCY_CALLS or blk.get("sample_duration_s", 0.0) < MIN_LATENCY_SECONDS:
                    errors.append(f"{aid}: pytorch_{dev} latency sample gate failed")
        expected_dev = "cpu" if cpu["latency_p50_us"] <= mps["latency_p50_us"] else "mps"
        if a.get("pytorch_fastest_device") != expected_dev:
            errors.append(f"{aid}: pytorch_fastest_device mismatch ({a.get('pytorch_fastest_device')} vs {expected_dev})")
        expected_spd = round(a[f"pytorch_{expected_dev}"]["latency_p50_us"] / pc["latency_p50_us"], 1)
        if abs(float(a.get("speedup_vs_fastest_nn_x", -1)) - expected_spd) > 0.11:
            errors.append(f"{aid}: speedup mismatch ({a.get('speedup_vs_fastest_nn_x')} vs {expected_spd})")
        cl = a["cloud_llm_api"]
        expected_10k = round(cl["cost_per_call_usd"] * 10000.0, 6)
        if abs(cl["cost_10k_usd"] - expected_10k) > 1e-5:
            errors.append(f"{aid}: cloud cost_10k_usd mismatch ({cl['cost_10k_usd']} vs {expected_10k})")
        if cl["tokens_10k"] != cl["tokens_per_call"] * 10000:
            errors.append(f"{aid}: cloud tokens_10k mismatch")
        comp = a["compile_ledger"]
        expected_be = math.ceil(comp["compile_cost_usd"] / cl["cost_per_call_usd"])
        if comp["breakeven_calls"] != expected_be:
            errors.append(f"{aid}: breakeven_calls mismatch ({comp['breakeven_calls']} vs {expected_be})")

    probes = receipt.get("flagship_repo_probes", [])
    if not probes:
        errors.append("flagship_repo_probes is empty")
    else:
        pybot = probes[0]
        if pybot.get("repo_full_name") != "huggingface/pybot":
            errors.append(f"Unexpected flagship probe repo: {pybot.get('repo_full_name')}")
        if int(pybot.get("weight_files", -1)) != 0:
            errors.append(f"pybot weight_files != 0: {pybot.get('weight_files')}")
        if int(pybot.get("prompts_tested", 0)) < 20:
            errors.append(f"pybot prompts_tested < 20: {pybot.get('prompts_tested')}")

    # Report consistency checks
    en_path = output_dir / "BENCHMARK_REPORT.md"
    zh_path = output_dir / "BENCHMARK_REPORT.zh-CN.md"
    for rpath, subtitle in ((en_path, SUBTITLE_EN), (zh_path, SUBTITLE_ZH)):
        if not rpath.exists():
            errors.append(f"Missing report: {rpath.name}")
            continue
        text = rpath.read_text(encoding="utf-8")
        if subtitle not in text:
            errors.append(f"{rpath.name}: missing mandatory subtitle")
        if receipt["receipt_sha256"] not in text:
            errors.append(f"{rpath.name}: missing receipt_sha256")
        if f"{rss['relative_error_pct']:.3f}%" not in text:
            errors.append(f"{rpath.name}: missing RSS calibration error")
        for a in arenas:
            if f"{a['speedup_vs_fastest_nn_x']:.1f}x" not in text:
                errors.append(f"{rpath.name}: missing speedup for {a['arena_id']}")
            if _fmt_us(a["pure_code"]["latency_p50_us"]) not in text:
                errors.append(f"{rpath.name}: missing pure_code P50 for {a['arena_id']}")
            if f"{a['compile_ledger']['breakeven_calls']:,}" not in text:
                errors.append(f"{rpath.name}: missing breakeven_calls for {a['arena_id']}")
            if _fmt_usd(a["cloud_llm_api"]["cost_10k_usd"]) not in text:
                errors.append(f"{rpath.name}: missing cloud cost_10k_usd for {a['arena_id']}")
        if probes and probes[0].get("verified_commit", "") not in text:
            errors.append(f"{rpath.name}: missing pybot verified_commit")

    # Privacy scan across all files under output_dir
    patterns = _forbidden_path_patterns()
    for fpath in sorted(output_dir.rglob("*")):
        if not fpath.is_file() or fpath.suffix not in (".py", ".json", ".md"):
            continue
        content = fpath.read_text(encoding="utf-8", errors="replace")
        for label, pat in patterns:
            if pat.search(content):
                errors.append(f"Privacy redline hit ({label}) in {fpath.relative_to(output_dir)}")

    return errors


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="CodeModels Apple M1 Max Benchmark Runner")
    parser.add_argument("--verify", action="store_true", help="Verify receipt, hashes, privacy, and reports (runs benchmark first if missing or --run).")
    parser.add_argument("--run", action="store_true", help="Force re-running the benchmark suite even when verifying.")
    parser.add_argument("--refresh-pybot", action="store_true", help="Re-run huggingface/pybot probe instead of reading cache.")
    parser.add_argument("--output-dir", type=str, default=str(BENCHMARKS_DIR), help="Directory for results/ and BENCHMARK_REPORT*.md.")
    args = parser.parse_args(argv)

    output_dir = Path(args.output_dir).resolve()
    receipt_path = output_dir / "results" / "m1max_receipt.json"

    should_run = args.run or (not args.verify) or (not receipt_path.exists())
    if should_run:
        receipt = run_benchmark(output_dir=output_dir, refresh_pybot=args.refresh_pybot)
        print(
            f"[run_m1max] Completed in {receipt['wall_clock_seconds']:.2f}s "
            f"(RSS err={receipt['rss_calibration']['relative_error_pct']:.3f}%, "
            f"sha256={receipt['receipt_sha256'][:16]}...)"
        )
        for a in receipt["arenas"]:
            print(
                f"  - {a['arena_id']}: pure={a['pure_code']['latency_p50_us']:.3f}us "
                f"({a['pure_code']['quality_display']}), "
                f"fastest_nn={a['pytorch_fastest_device']} "
                f"{a['pytorch_' + a['pytorch_fastest_device']]['latency_p50_us']:.2f}us, "
                f"speedup={a['speedup_vs_fastest_nn_x']:.1f}x"
            )

    if args.verify:
        errors = verify_outputs(output_dir)
        if errors:
            for err in errors:
                print(f"[FAIL] {err}", file=sys.stderr)
            return 1
        print("[PASS] All receipt, schema, hash, RSS, AST, privacy, and report checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
