from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

from zth import __version__
from zth.exporter import export_site
from zth.schema_check import validate_repo


def _default_repo_root() -> Path:
    cwd = Path.cwd()
    if (cwd / "contracts" / "constants.json").is_file():
        return cwd
    pkg_root = Path(__file__).resolve().parents[2]
    if (pkg_root / "contracts" / "constants.json").is_file():
        return pkg_root
    return cwd


def _emit_json(payload: dict[str, Any]) -> None:
    print(json.dumps(payload, indent=2, ensure_ascii=False))


def _build_parser(prog: str = "codemodels") -> argparse.ArgumentParser:
    default_root = str(_default_repo_root())
    parser = argparse.ArgumentParser(
        prog=prog,
        description="CodeModels CLI (alias: zth): schema validation, air-gapped verification, offline compile, benchmark, and export.",
    )
    parser.add_argument("--version", action="version", version=f"{prog} {__version__}")

    subparsers = parser.add_subparsers(dest="command", required=True)

    p_validate = subparsers.add_parser("validate", help="Validate schemas, mock policy, RSS calibration, and path hygiene.")
    p_validate.add_argument("--repo-root", default=default_root, help="Path to repository root.")
    p_validate.add_argument("--allow-mock", action="store_true", help="Allow mock data fallback and is_mock=true.")
    p_validate.add_argument("--json", action="store_true", help="Emit JSON output.")

    p_verify = subparsers.add_parser("verify", help="Run static AST and air-gapped subprocess verification on a Python artifact.")
    p_verify.add_argument("artifact", help="Path to candidate Python artifact.")
    p_verify.add_argument("--timeout", type=float, default=5.0, help="Subprocess timeout in seconds.")
    p_verify.add_argument("--json", action="store_true", help="Emit JSON output.")

    p_compile = subparsers.add_parser("compile", help="Offline-compile a standalone zero-token policy (0 API keys).")
    p_compile.add_argument("--offline", action="store_true", help="Confirm offline zero-token compilation mode.")
    p_compile.add_argument(
        "--task",
        required=True,
        choices=["bin_packing", "cartpole", "feynman"],
        help="Target benchmark task.",
    )
    p_compile.add_argument("--out-dir", default=None, help="Output directory for policy.py and compile_receipt.json.")
    p_compile.add_argument("--generations", type=int, default=40, help="Evolutionary generations (>= 1).")
    p_compile.add_argument("--seed", type=int, default=42, help="Deterministic random seed.")
    p_compile.add_argument("--json", action="store_true", help="Emit JSON output.")

    p_bench = subparsers.add_parser("bench", help="Delegate to benchmarks/run_m1max.py.")
    p_bench.add_argument("--repo-root", default=default_root, help="Path to repository root.")
    p_bench.add_argument("extra_args", nargs=argparse.REMAINDER, help="Extra arguments forwarded to run_m1max.py.")

    p_export = subparsers.add_parser("export", help="Deterministically export docs/data JSONs and bilingual READMEs.")
    p_export.add_argument("--repo-root", default=default_root, help="Path to repository root.")
    p_export.add_argument("--allow-mock", action="store_true", help="Allow mock data fallback and is_mock=true.")
    p_export.add_argument("--json", action="store_true", help="Emit JSON output.")

    return parser


def _cmd_validate(args: argparse.Namespace) -> int:
    result = validate_repo(args.repo_root, allow_mock=bool(args.allow_mock))
    if args.json:
        _emit_json(result)
    else:
        status = "PASS" if result["passed"] else "FAIL"
        print(f"zth validate: {status} (allow_mock={result['allow_mock']}, sources={result['sources']})")
        for warning in result["warnings"]:
            print(f"  WARN: {warning}", file=sys.stderr)
        for error in result["errors"]:
            print(f"  ERROR: {error}", file=sys.stderr)
    return 0 if result["passed"] else 1


def _cmd_verify(args: argparse.Namespace) -> int:
    if args.timeout <= 0:
        print("zth verify: --timeout must be positive", file=sys.stderr)
        return 2
    try:
        from zth.verify import verify_artifact
    except Exception as exc:
        print(f"zth verify: failed to load verifier: {exc}", file=sys.stderr)
        return 1
    try:
        result = verify_artifact(args.artifact, timeout_sec=args.timeout)
    except Exception as exc:
        if args.json:
            _emit_json({"passed": False, "error": str(exc)})
        else:
            print(f"zth verify: FAIL ({exc})", file=sys.stderr)
        return 1
    if args.json:
        _emit_json(result)
    else:
        status = "PASS" if result.get("passed") else "FAIL"
        backend = result.get("isolation_backend", "unknown")
        print(f"zth verify: {status} ({result.get('artifact_path', args.artifact)}, backend={backend})")
        for violation in result.get("violations", []):
            code = violation.get("code", "VIOLATION")
            loc = f"{violation.get('file', '?')}:{violation.get('line', 0)}"
            print(f"  [{code}] {loc} {violation.get('message', '')}", file=sys.stderr)
    return 0 if result.get("passed") else 1


def _cmd_compile(args: argparse.Namespace) -> int:
    if not args.offline:
        print("zth compile: --offline flag is required (online LLM compile is disabled).", file=sys.stderr)
        return 2
    if args.generations < 1:
        print("zth compile: --generations must be >= 1", file=sys.stderr)
        return 2
    try:
        from zth.compile_offline import compile_offline
    except Exception as exc:
        print(f"zth compile: failed to load offline compiler: {exc}", file=sys.stderr)
        return 1
    try:
        result = compile_offline(
            args.task,
            out_dir=args.out_dir,
            generations=args.generations,
            seed=args.seed,
        )
    except ValueError as exc:
        print(f"zth compile: invalid arguments ({exc})", file=sys.stderr)
        return 2
    except Exception as exc:
        if args.json:
            _emit_json({"passed": False, "error": str(exc)})
        else:
            print(f"zth compile: FAIL ({exc})", file=sys.stderr)
        return 1
    if args.json:
        _emit_json(result)
    else:
        print(
            f"zth compile: PASS (task={result.get('task')}, policy={result.get('policy_path')}, "
            f"loc={result.get('policy_loc')}, improvement_pct={result.get('improvement_pct')})"
        )
    return 0


def _cmd_bench(args: argparse.Namespace) -> int:
    root = Path(args.repo_root).resolve()
    script = root / "benchmarks" / "run_m1max.py"
    if not script.is_file():
        print(f"zth bench: benchmark script not found: {script}", file=sys.stderr)
        return 1
    extra = list(args.extra_args or [])
    if extra and extra[0] == "--":
        extra = extra[1:]
    try:
        completed = subprocess.run(
            [sys.executable, str(script), *extra],
            cwd=str(root),
            check=False,
        )
    except OSError as exc:
        print(f"zth bench: failed to execute {script}: {exc}", file=sys.stderr)
        return 1
    return int(completed.returncode)


def _cmd_export(args: argparse.Namespace) -> int:
    try:
        result = export_site(args.repo_root, allow_mock=bool(args.allow_mock))
    except (ValueError, FileNotFoundError, OSError) as exc:
        if args.json:
            _emit_json({"passed": False, "error": str(exc)})
        else:
            print(f"zth export: FAIL ({exc})", file=sys.stderr)
        return 1
    if args.json:
        _emit_json(result)
    else:
        print(
            f"zth export: PASS (files={len(result['written'])}, total_entries={result['total_entries']}, "
            f"is_mock_used={result['is_mock_used']}, hero_gif_present={result['hero_gif_present']})"
        )
    return 0


def main(argv: list[str] | None = None, *, prog: str | None = None) -> int:
    resolved_prog = prog
    if not resolved_prog:
        argv0 = Path(sys.argv[0]).name if sys.argv else ""
        resolved_prog = "zth" if "zth" in argv0 else "codemodels"
    parser = _build_parser(prog=resolved_prog)
    try:
        args = parser.parse_args(argv)
    except SystemExit as exc:
        code = exc.code
        if code is None:
            return 0
        if isinstance(code, int):
            return code
        return 2

    if args.command == "validate":
        return _cmd_validate(args)
    if args.command == "verify":
        return _cmd_verify(args)
    if args.command == "compile":
        return _cmd_compile(args)
    if args.command == "bench":
        return _cmd_bench(args)
    if args.command == "export":
        return _cmd_export(args)
    print(f"zth: unknown command {args.command!r}", file=sys.stderr)
    return 2
