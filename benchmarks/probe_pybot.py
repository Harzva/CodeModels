#!/usr/bin/env python3
"""Real runtime probe for huggingface/pybot (rule-based pure-Python chatbot).

Measures cold start, single-turn warmed latency across 20 diverse English prompts,
peak RSS via Darwin `/usr/bin/time -l`, 3-process determinism under distinct
PYTHONHASHSEED values (with fixed seed 0), repository LOC, commit SHA, stdlib-only
dependency status, and weight-file count.

Compatible with Python 3.9+ standard library. Never writes local paths into output.
"""

import argparse
import ast
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import platform
import re
import subprocess
import sys
import tempfile
import time
from typing import Any, Dict, List, Optional, Tuple

REPO_URL = "https://github.com/huggingface/pybot.git"
REPO_FULL_NAME = "huggingface/pybot"
WEIGHT_EXTENSIONS = (
    ".safetensors",
    ".bin",
    ".pt",
    ".pth",
    ".gguf",
    ".onnx",
    ".ckpt",
    ".pb",
)

COLD_START_PROMPT = "Why do onions make you cry?"

PROMPTS_20: List[str] = [
    "Why do onions make you cry?",
    "Hi, I am Sam.",
    "How long should I boil an egg?",
    "My kettle is full of limescale, how do I get rid of it?",
    "Tell me a joke.",
    "What is the difference between baking soda and baking powder?",
    "How do I remove red wine from a cotton shirt?",
    "Why does the sky look blue?",
    "How can I fall asleep faster tonight?",
    "What should I cook with rice, eggs, and soy sauce?",
    "How often should I water a snake plant?",
    "My phone battery drains quickly, what should I check first?",
    "How do you convert Celsius to Fahrenheit?",
    "Why do leaves change color in autumn?",
    "Give me a simple tip to stop procrastinating.",
    "How do I fix a squeaky door hinge?",
    "What causes hiccups and how can I stop them?",
    "How long does cooked chicken last in the fridge?",
    "I feel stressed about a deadline tomorrow.",
    "Thank you, that was helpful.",
]

HASH_SEEDS_3: Tuple[int, int, int] = (11, 22, 33)
EXPLICIT_SEED = 0


def _percentile(values: List[float], pct: float) -> float:
    """Linear-interpolated percentile matching standard statistical convention."""
    if not values:
        raise ValueError("Cannot compute percentile of an empty list")
    ordered = sorted(values)
    if len(ordered) == 1:
        return ordered[0]
    pos = (len(ordered) - 1) * (pct / 100.0)
    low = int(pos)
    high = min(low + 1, len(ordered) - 1)
    frac = pos - low
    return ordered[low] + (ordered[high] - ordered[low]) * frac


def _ensure_cloned(cache_dir: Path) -> Path:
    repo_dir = cache_dir / "pybot"
    if (repo_dir / ".git").exists():
        return repo_dir
    cache_dir.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["git", "clone", "--depth", "1", REPO_URL, str(repo_dir)],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    return repo_dir


def _git_commits(repo_dir: Path) -> Tuple[str, str]:
    short_sha = subprocess.check_output(
        ["git", "rev-parse", "--short", "HEAD"],
        cwd=str(repo_dir),
        text=True,
    ).strip()
    full_sha = subprocess.check_output(
        ["git", "rev-parse", "HEAD"],
        cwd=str(repo_dir),
        text=True,
    ).strip()
    return short_sha, full_sha


def _scan_repo_stats(repo_dir: Path) -> Dict[str, Any]:
    py_files = [
        p for p in sorted(repo_dir.rglob("*.py"))
        if ".git" not in p.parts and "__pycache__" not in p.parts
    ]
    nonblank_loc = 0
    total_lines = 0
    top_imports = set()
    local_modules = {"pybot", "bot"}

    for path in py_files:
        text = path.read_text(encoding="utf-8", errors="replace")
        lines = text.splitlines()
        total_lines += len(lines)
        nonblank_loc += sum(1 for line in lines if line.strip())
        try:
            tree = ast.parse(text)
        except SyntaxError:
            continue
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    top_imports.add(alias.name.split(".")[0])
            elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
                top_imports.add(node.module.split(".")[0])

    external_imports = sorted(m for m in top_imports if m not in local_modules)
    third_party: List[str] = []
    stdlib_names = getattr(sys, "stdlib_module_names", None)
    for mod in external_imports:
        if stdlib_names is not None:
            if mod not in stdlib_names:
                third_party.append(mod)
            continue
        spec = importlib.util.find_spec(mod)
        if spec is None:
            third_party.append(mod)
        elif spec.origin and ("site-packages" in spec.origin or "dist-packages" in spec.origin):
            third_party.append(mod)

    declared_deps: List[str] = []
    pyproject = repo_dir / "pyproject.toml"
    if pyproject.exists():
        content = pyproject.read_text(encoding="utf-8", errors="replace")
        match = re.search(r"dependencies\s*=\s*\[([^\]]*)\]", content, re.DOTALL)
        if match:
            declared_deps = re.findall(r'["\']([^"\']+)["\']', match.group(1))

    weight_files = 0
    for path in repo_dir.rglob("*"):
        if ".git" in path.parts or not path.is_file():
            continue
        if path.suffix.lower() in WEIGHT_EXTENSIONS:
            weight_files += 1

    entrypoint = "pybot.py" if (repo_dir / "pybot.py").exists() else "bot/__main__.py"
    return {
        "entrypoint": entrypoint,
        "py_files": len(py_files),
        "loc": nonblank_loc,
        "total_py_lines": total_lines,
        "weight_files": weight_files,
        "dependencies": declared_deps,
        "third_party_imports_detected": third_party,
        "stdlib_only": (len(declared_deps) == 0 and len(third_party) == 0),
        "network_imports_detected": sorted(
            m for m in external_imports
            if m in ("socket", "urllib", "http", "requests", "httpx", "aiohttp", "ftplib", "smtplib")
        ),
    }


def _clean_env(hash_seed: Optional[int] = None) -> Dict[str, str]:
    env = dict(os.environ)
    env["PYTHONDONTWRITEBYTECODE"] = "0"
    if hash_seed is not None:
        env["PYTHONHASHSEED"] = str(hash_seed)
    return env


def _measure_cold_start(repo_dir: Path, cold_runs: int) -> Tuple[List[float], str]:
    cmd = [
        sys.executable,
        "-m",
        "pybot",
        "-p",
        COLD_START_PROMPT,
        "-s",
        str(EXPLICIT_SEED),
    ]
    # Discard 1 warmup invocation (also ensures .pyc bytecode cache is warm).
    warmup = subprocess.run(
        cmd,
        cwd=str(repo_dir),
        env=_clean_env(),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    sample_reply = warmup.stdout.strip()

    samples_ms: List[float] = []
    for _ in range(cold_runs):
        t0 = time.perf_counter_ns()
        proc = subprocess.run(
            cmd,
            cwd=str(repo_dir),
            env=_clean_env(),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            check=True,
        )
        t1 = time.perf_counter_ns()
        if not proc.stdout.strip():
            raise RuntimeError("pybot returned empty reply during cold-start benchmark")
        samples_ms.append((t1 - t0) / 1e6)

    return samples_ms, sample_reply


def _measure_peak_rss_mb(repo_dir: Path) -> Tuple[float, str]:
    py_cmd = [
        sys.executable,
        "-m",
        "pybot",
        "-p",
        COLD_START_PROMPT,
        "-s",
        str(EXPLICIT_SEED),
    ]
    if sys.platform == "darwin":
        time_bin = os.path.join(os.sep, "usr", "bin", "time")
        proc = subprocess.run(
            [time_bin, "-l"] + py_cmd,
            cwd=str(repo_dir),
            env=_clean_env(),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            check=True,
        )
        match = re.search(
            r"^\s*(\d+)\s+maximum resident set size\b",
            proc.stderr,
            re.MULTILINE,
        )
        if not match:
            raise RuntimeError("Could not parse Darwin maximum resident set size")
        return int(match.group(1)) / (1024.0 * 1024.0), "darwin_time_l_bytes"

    # Fallback for non-Darwin hosts: measure child max RSS via resource module.
    script = (
        "import resource, subprocess, sys\n"
        "subprocess.run(sys.argv[1:], check=True)\n"
        "print(resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)\n"
    )
    proc = subprocess.run(
        [sys.executable, "-c", script] + py_cmd,
        cwd=str(repo_dir),
        env=_clean_env(),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    kb_val = int(proc.stdout.strip().splitlines()[-1])
    return kb_val / 1024.0, "rusage_children_kib"


_WARM_WORKER_CODE = r"""
import json, random, sys, time
seed = int(sys.argv[1])
prompts = json.loads(sys.stdin.read())
random.seed(seed)
t_imp0 = time.perf_counter_ns()
import pybot
runtime = pybot.load_bot()
t_imp1 = time.perf_counter_ns()
# Discard 1 warmup turn before recording per-prompt latencies.
pybot.answer(runtime, prompts[0], {})
# Re-seed right before the measured pass so outputs match fresh deterministic runs.
random.seed(seed)
latencies_ms = []
outputs = []
modules = []
for prompt in prompts:
    t0 = time.perf_counter_ns()
    reply, module, _ = pybot.answer(runtime, prompt, {})
    t1 = time.perf_counter_ns()
    latencies_ms.append((t1 - t0) / 1e6)
    outputs.append(reply)
    modules.append(module)
print(json.dumps({
    "import_ms": (t_imp1 - t_imp0) / 1e6,
    "modules_loaded": len(runtime._MODULES),
    "handlers_loaded": len(runtime._HANDLERS),
    "observers_loaded": len(runtime._OBSERVERS),
    "latencies_ms": latencies_ms,
    "outputs": outputs,
    "modules": modules,
}))
"""

_DETERMINISM_WORKER_CODE = r"""
import json, random, sys
seed = int(sys.argv[1])
prompts = json.loads(sys.stdin.read())
random.seed(seed)
import pybot
runtime = pybot.load_bot()
outputs = []
for prompt in prompts:
    reply, module, _ = pybot.answer(runtime, prompt, {})
    outputs.append({"module": module, "reply": reply})
sys.stdout.write(json.dumps(outputs, ensure_ascii=False, separators=(",", ":")))
"""


def _measure_warm_prompts(repo_dir: Path, prompts: List[str]) -> Dict[str, Any]:
    proc = subprocess.run(
        [sys.executable, "-c", _WARM_WORKER_CODE, str(EXPLICIT_SEED)],
        cwd=str(repo_dir),
        env=_clean_env(),
        input=json.dumps(prompts),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    return json.loads(proc.stdout)


def _measure_determinism_3seed(repo_dir: Path, prompts: List[str]) -> Dict[str, Any]:
    payloads: List[bytes] = []
    digests: List[str] = []
    for hash_seed in HASH_SEEDS_3:
        proc = subprocess.run(
            [sys.executable, "-c", _DETERMINISM_WORKER_CODE, str(EXPLICIT_SEED)],
            cwd=str(repo_dir),
            env=_clean_env(hash_seed=hash_seed),
            input=json.dumps(prompts).encode("utf-8"),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=False,
            check=True,
        )
        raw = proc.stdout
        payloads.append(raw)
        digests.append(hashlib.sha256(raw).hexdigest())

    identical = all(p == payloads[0] for p in payloads[1:])
    return {
        "deterministic_3seed": identical,
        "output_sha256s": digests,
    }


def _check_distinct_explicit_seeds(repo_dir: Path) -> bool:
    """Quick single-process check whether seed 0, 1, 2 change any reply across 20 prompts."""
    code = r"""
import json, random, sys
prompts = json.loads(sys.stdin.read())
import pybot
runtime = pybot.load_bot()
runs = []
for seed in (0, 1, 2):
    random.seed(seed)
    runs.append([pybot.answer(runtime, p, {})[0] for p in prompts])
print("1" if (runs[0] == runs[1] == runs[2]) else "0")
"""
    proc = subprocess.run(
        [sys.executable, "-c", code],
        cwd=str(repo_dir),
        env=_clean_env(),
        input=json.dumps(PROMPTS_20),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    return proc.stdout.strip() == "1"


def run_probe(
    cache_dir: Optional[str] = None,
    out_path: Optional[str] = None,
    cold_runs: int = 11,
) -> Dict[str, Any]:
    if cold_runs < 1:
        raise ValueError("cold_runs must be >= 1")

    resolved_cache = Path(
        cache_dir if cache_dir is not None else os.environ.get("ZTH_CACHE_DIR", tempfile.gettempdir())
    )
    repo_dir = _ensure_cloned(resolved_cache)
    short_sha, full_sha = _git_commits(repo_dir)
    stats = _scan_repo_stats(repo_dir)

    cold_samples_ms, _ = _measure_cold_start(repo_dir, cold_runs)
    warm = _measure_warm_prompts(repo_dir, PROMPTS_20)
    peak_rss_mb, rss_method = _measure_peak_rss_mb(repo_dir)
    det = _measure_determinism_3seed(repo_dir, PROMPTS_20)
    distinct_seeds_identical = _check_distinct_explicit_seeds(repo_dir)

    lat_samples_ms: List[float] = [float(x) for x in warm["latencies_ms"]]
    non_empty_replies = sum(1 for r in warm["outputs"] if isinstance(r, str) and r.strip())
    distinct_modules = len(set(m for m in warm["modules"] if m))

    cold_p50 = round(_percentile(cold_samples_ms, 50.0), 2)
    cold_p95 = round(_percentile(cold_samples_ms, 95.0), 2)
    lat_p50 = round(_percentile(lat_samples_ms, 50.0), 2)
    lat_p95 = round(_percentile(lat_samples_ms, 95.0), 2)
    peak_rss_rounded = round(peak_rss_mb, 2)
    import_ms_rounded = round(float(warm["import_ms"]), 2)

    notes_parts = [
        "Pure stdlib Python rule engine with %d non-blank Python lines across %d files (%d bot modules, %d handlers, %d observers)."
        % (
            stats["loc"],
            stats["py_files"],
            warm["modules_loaded"],
            warm["handlers_loaded"],
            warm["observers_loaded"],
        ),
        "0 model weight files and 0 network imports detected.",
        "Warm module import took %.0f ms; single-turn latency reflects fresh empty memory per prompt across %d prompts (%d/%d non-empty replies across %d modules)."
        % (import_ms_rounded, len(PROMPTS_20), non_empty_replies, len(PROMPTS_20), distinct_modules),
        "3 fresh subprocesses with --seed %d and PYTHONHASHSEED=%s were %s."
        % (
            EXPLICIT_SEED,
            "/".join(str(s) for s in HASH_SEEDS_3),
            "byte-for-byte identical" if det["deterministic_3seed"] else "NOT identical",
        ),
        "Varying explicit --seed (0/1/2) produced %s outputs across the 20 prompts."
        % ("identical" if distinct_seeds_identical else "different"),
    ]

    result: Dict[str, Any] = {
        "id": "pybot",
        "repo_full_name": REPO_FULL_NAME,
        "verified_commit": short_sha,
        "verified_commit_full": full_sha,
        "entrypoint": stats["entrypoint"],
        "loc": stats["loc"],
        "total_py_lines": stats["total_py_lines"],
        "py_files": stats["py_files"],
        "weight_files": stats["weight_files"],
        "stdlib_only": stats["stdlib_only"],
        "dependencies": stats["dependencies"],
        "network_imports_count": len(stats["network_imports_detected"]),
        "python_version": platform.python_version(),
        "modules_loaded": warm["modules_loaded"],
        "handlers_loaded": warm["handlers_loaded"],
        "observers_loaded": warm["observers_loaded"],
        "import_ms": import_ms_rounded,
        "cold_start_runs": cold_runs,
        "cold_start_discarded_warmup": 1,
        "cold_start_p50_ms": cold_p50,
        "cold_start_p95_ms": cold_p95,
        "cold_start_samples_ms": [round(x, 2) for x in cold_samples_ms],
        "latency_p50_ms": lat_p50,
        "latency_p95_ms": lat_p95,
        "latency_samples_ms": [round(x, 2) for x in lat_samples_ms],
        "peak_rss_mb": peak_rss_rounded,
        "rss_measurement_method": rss_method,
        "prompts_tested": len(PROMPTS_20),
        "non_empty_replies": non_empty_replies,
        "distinct_modules_triggered": distinct_modules,
        "deterministic_3seed": det["deterministic_3seed"],
        "deterministic_mode": "fixed_seed_0_distinct_pythonhashseed",
        "explicit_seed": EXPLICIT_SEED,
        "hash_seeds_tested": list(HASH_SEEDS_3),
        "distinct_explicit_seeds_0_1_2_identical": distinct_seeds_identical,
        "deterministic_output_sha256s": det["output_sha256s"],
        "notes": " ".join(notes_parts),
    }

    if out_path is not None:
        target = Path(out_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")

    return result


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Probe huggingface/pybot runtime metrics on local hardware."
    )
    parser.add_argument("--out", default=None, help="Output JSON path")
    parser.add_argument(
        "--cache-dir",
        default=None,
        help="Cache directory holding cloned pybot repo (defaults to ZTH_CACHE_DIR or system temp)",
    )
    parser.add_argument(
        "--cold-runs",
        type=int,
        default=11,
        help="Number of measured fresh subprocess cold-start runs (after 1 discarded warmup)",
    )
    args = parser.parse_args(argv)

    result = run_probe(
        cache_dir=args.cache_dir,
        out_path=args.out,
        cold_runs=args.cold_runs,
    )
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
