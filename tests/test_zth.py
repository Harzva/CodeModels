"""Adversarial QA and end-to-end unit tests for ZeroTokenHub (zth).

Python 3.9.6 standard library only. Never mutates repo/docs, repo/README.md,
repo/contracts, or repo/templates — all validation/export/compile tests operate
inside temporary directories.
"""

from __future__ import annotations

import copy
import hashlib
import inspect
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import unittest

REPO_ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = REPO_ROOT / "src"
CONTRACTS_DIR = REPO_ROOT / "contracts"
TEMPLATES_DIR = REPO_ROOT / "templates"

if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

# Dynamically constructed so this test file never embeds literal private paths.
_USERS_TOKEN = chr(47) + "Users" + chr(47)
_VOLUMES_TOKEN = chr(47) + "Volumes" + chr(47)

VALID_COMMIT = "7d63c7fbebb44c7e466e5c8b5c1f341ab767929e"
VALID_SHA256 = "a" * 64


def _load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def _write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(data, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )


def _make_valid_catalog(*, is_mock: bool = False) -> dict:
    catalog = copy.deepcopy(_load_json(CONTRACTS_DIR / "mock_catalog.json"))
    catalog["is_mock"] = is_mock
    for entry in catalog["entries"]:
        if entry["verified_commit"] == "main000":
            entry["verified_commit"] = "1234567890abcdef1234567890abcdef12345678"
    catalog["total_entries"] = len(catalog["entries"])
    return catalog


def _make_valid_disqualified(*, is_mock: bool = False) -> dict:
    disq = copy.deepcopy(_load_json(CONTRACTS_DIR / "mock_disqualified.json"))
    disq["is_mock"] = is_mock
    return disq


def _make_valid_receipt(*, is_mock: bool = False) -> dict:
    receipt = copy.deepcopy(_load_json(CONTRACTS_DIR / "mock_receipt.json"))
    receipt["is_mock"] = is_mock
    # Ensure schema minItems: 3 on arenas is satisfied.
    if len(receipt["arenas"]) < 3:
        base = receipt["arenas"][0]
        extra_specs = [
            ("cartpole_control", "CartPole Control", "倒立摆控制", "mean_steps", True),
            ("feynman_symbolic", "Feynman Symbolic Regression", "费曼物理方程回归", "r2_score", True),
        ]
        for arena_id, title_en, title_zh, metric_name, hib in extra_specs:
            item = copy.deepcopy(base)
            item["arena_id"] = arena_id
            item["title_en"] = title_en
            item["title_zh"] = title_zh
            item["task_metric_name"] = metric_name
            item["higher_is_better"] = hib
            receipt["arenas"].append(item)
    receipt["receipt_sha256"] = VALID_SHA256
    return receipt


def _stage_repo(
    root: Path,
    *,
    include_primary: bool = True,
    catalog: dict | None = None,
    disqualified: dict | None = None,
    receipt: dict | None = None,
    patch_mock_catalog_valid_hex: bool = False,
) -> Path:
    """Copy contracts and templates into root, optionally populating primary data."""
    shutil.copytree(CONTRACTS_DIR, root / "contracts")
    shutil.copytree(TEMPLATES_DIR, root / "templates")

    if patch_mock_catalog_valid_hex:
        mock_cat = _load_json(root / "contracts" / "mock_catalog.json")
        for entry in mock_cat["entries"]:
            if entry["verified_commit"] == "main000":
                entry["verified_commit"] = "1234567890abcdef1234567890abcdef12345678"
        _write_json(root / "contracts" / "mock_catalog.json", mock_cat)

    if include_primary:
        _write_json(
            root / "data" / "catalog.json",
            catalog if catalog is not None else _make_valid_catalog(is_mock=False),
        )
        _write_json(
            root / "data" / "disqualified.json",
            disqualified if disqualified is not None else _make_valid_disqualified(is_mock=False),
        )
        _write_json(
            root / "benchmarks" / "results" / "m1max_receipt.json",
            receipt if receipt is not None else _make_valid_receipt(is_mock=False),
        )
    return root


def _clean_artifact_source() -> str:
    return textwrap.dedent(
        """\
        \"\"\"Pure stdlib deterministic heuristic.\"\"\"
        import math


        def score_bin(item: float, bin_rem: float) -> float:
            slack = bin_rem - item
            if slack < 0.0:
                return -1e9
            return -(slack + 0.05 * math.sqrt(slack))


        def predict(x):
            item, bin_rem = x[0], x[1]
            return round(score_bin(float(item), float(bin_rem)), 6)


        def evaluate_smoke(seed: int):
            item = 10.0 + float((seed * 7) % 23)
            rem = 50.0 + float((seed * 11) % 30)
            return {
                "seed": int(seed),
                "score": round(score_bin(item, rem), 6),
                "pred": predict((item, rem)),
            }
        """
    )


def _invoke_dynamic_gate(
    verify_mod,
    artifact_path: Path,
    *,
    timeout_sec: float = 5.0,
    smoke_seeds: tuple[int, ...] = (0, 1, 2),
) -> dict:
    """Invoke Gate B directly when exposed, adapting strictly to signature."""
    fn = getattr(verify_mod, "_run_dynamic_gate", None)
    if fn is None:
        raise AssertionError("zth.verify must expose _run_dynamic_gate for isolated Gate B tests")
    sig = inspect.signature(fn)
    kwargs = {}
    for name in sig.parameters:
        if name == "timeout_sec":
            kwargs[name] = timeout_sec
        elif name == "smoke_seeds":
            kwargs[name] = smoke_seeds
    # Call with artifact_path (and if signature expects a second positional arg, e.g. closure files).
    params = [
        p
        for p in sig.parameters.values()
        if p.kind in (inspect.Parameter.POSITIONAL_ONLY, inspect.Parameter.POSITIONAL_OR_KEYWORD)
    ]
    if len(params) >= 2 and params[1].default is inspect.Parameter.empty:
        return fn(artifact_path, [artifact_path], **kwargs)
    return fn(artifact_path, **kwargs)


class TestSchemaValidation(unittest.TestCase):
    def test_valid_real_shaped_fixture_passes(self) -> None:
        from zth.schema_check import validate_repo

        with tempfile.TemporaryDirectory() as tmp:
            root = _stage_repo(Path(tmp))
            result = validate_repo(root, allow_mock=False)
            self.assertTrue(result["passed"], msg=str(result))
            self.assertEqual(result["errors"], [])
            self.assertEqual(result["private_path_hits"], [])
            self.assertFalse(result["allow_mock"])

    def test_rejects_is_mock_true_without_allow_mock(self) -> None:
        from zth.schema_check import validate_repo

        with tempfile.TemporaryDirectory() as tmp:
            root = _stage_repo(
                Path(tmp),
                catalog=_make_valid_catalog(is_mock=True),
                disqualified=_make_valid_disqualified(is_mock=True),
                receipt=_make_valid_receipt(is_mock=True),
            )
            result = validate_repo(root, allow_mock=False)
            self.assertFalse(result["passed"])
            joined = "\n".join(result["errors"]).lower()
            self.assertIn("mock", joined)

    def test_allows_mock_fallback_with_valid_hex_commit(self) -> None:
        from zth.schema_check import validate_repo

        with tempfile.TemporaryDirectory() as tmp:
            # Ensure mock_receipt also has >= 3 arenas for strict schema match.
            root = _stage_repo(Path(tmp), include_primary=False, patch_mock_catalog_valid_hex=True)
            mock_receipt = _make_valid_receipt(is_mock=True)
            _write_json(root / "contracts" / "mock_receipt.json", mock_receipt)
            result = validate_repo(root, allow_mock=True)
            self.assertTrue(result["passed"], msg=str(result))
            self.assertTrue(result["allow_mock"])
            sources_str = json.dumps(result["sources"])
            self.assertIn("mock", sources_str.lower())

    def test_rejects_invalid_verified_commit_main000(self) -> None:
        from zth.schema_check import validate_repo

        with tempfile.TemporaryDirectory() as tmp:
            catalog = _make_valid_catalog(is_mock=False)
            catalog["entries"][0]["verified_commit"] = "main000"
            root = _stage_repo(Path(tmp), catalog=catalog)
            result = validate_repo(root, allow_mock=False)
            self.assertFalse(result["passed"])
            joined = "\n".join(result["errors"])
            self.assertIn("verified_commit", joined)

    def test_stock_mock_catalog_main000_flagged_honestly(self) -> None:
        from zth.schema_check import validate_repo

        with tempfile.TemporaryDirectory() as tmp:
            root = _stage_repo(Path(tmp), include_primary=False, patch_mock_catalog_valid_hex=False)
            result = validate_repo(root, allow_mock=True)
            self.assertFalse(result["passed"])
            joined = "\n".join(result["errors"])
            self.assertIn("verified_commit", joined)

    def test_rejects_rss_calibration_error_above_10_pct_and_false_passed(self) -> None:
        from zth.schema_check import validate_repo

        with tempfile.TemporaryDirectory() as tmp:
            receipt = _make_valid_receipt(is_mock=False)
            receipt["rss_calibration"]["relative_error_pct"] = 10.5
            root = _stage_repo(Path(tmp), receipt=receipt)
            result = validate_repo(root, allow_mock=False)
            self.assertFalse(result["passed"])
            joined = "\n".join(result["errors"])
            self.assertTrue("relative_error_pct" in joined or "rss_calibration" in joined)

        with tempfile.TemporaryDirectory() as tmp:
            receipt = _make_valid_receipt(is_mock=False)
            receipt["rss_calibration"]["passed"] = False
            root = _stage_repo(Path(tmp), receipt=receipt)
            result = validate_repo(root, allow_mock=False)
            self.assertFalse(result["passed"])

    def test_rejects_missing_required_keys_wrong_enum_and_bool_as_int(self) -> None:
        from zth.schema_check import validate_repo

        # Missing required key
        with tempfile.TemporaryDirectory() as tmp:
            catalog = _make_valid_catalog(is_mock=False)
            del catalog["entries"][0]["artifact_entrypoint_url"]
            root = _stage_repo(Path(tmp), catalog=catalog)
            res = validate_repo(root, allow_mock=False)
            self.assertFalse(res["passed"])
            self.assertIn("artifact_entrypoint_url", "\n".join(res["errors"]))

        # Wrong enum value
        with tempfile.TemporaryDirectory() as tmp:
            catalog = _make_valid_catalog(is_mock=False)
            catalog["entries"][0]["tier"] = "L9_bogus"
            root = _stage_repo(Path(tmp), catalog=catalog)
            res = validate_repo(root, allow_mock=False)
            self.assertFalse(res["passed"])

        # Boolean masquerading as integer (isinstance(True, int) pitfall)
        with tempfile.TemporaryDirectory() as tmp:
            catalog = _make_valid_catalog(is_mock=False)
            catalog["entries"][0]["stars"] = True
            root = _stage_repo(Path(tmp), catalog=catalog)
            res = validate_repo(root, allow_mock=False)
            self.assertFalse(res["passed"])

        # total_entries mismatch and duplicate ids
        with tempfile.TemporaryDirectory() as tmp:
            catalog = _make_valid_catalog(is_mock=False)
            catalog["entries"].append(copy.deepcopy(catalog["entries"][0]))
            catalog["total_entries"] = 99
            root = _stage_repo(Path(tmp), catalog=catalog)
            res = validate_repo(root, allow_mock=False)
            self.assertFalse(res["passed"])

    def test_detects_dynamically_injected_private_paths(self) -> None:
        from zth.schema_check import scan_private_paths, validate_repo

        with tempfile.TemporaryDirectory() as tmp:
            root = _stage_repo(Path(tmp))
            bad_note = root / "docs" / "leak.txt"
            bad_note.parent.mkdir(parents=True, exist_ok=True)
            bad_note.write_text(
                f"alpha={_USERS_TOKEN}alice/secret\nbeta={_VOLUMES_TOKEN}disk/data\n",
                encoding="utf-8",
            )
            hits = scan_private_paths(root)
            self.assertGreaterEqual(len(hits), 2)
            res = validate_repo(root, allow_mock=False)
            self.assertFalse(res["passed"])
            self.assertGreaterEqual(len(res["private_path_hits"]), 2)


class TestStaticGateA(unittest.TestCase):
    def _verify_source(self, source: str, filename: str = "cand.py") -> dict:
        from zth.verify import verify_artifact

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / filename
            path.write_text(source, encoding="utf-8")
            return verify_artifact(path, timeout_sec=2.0)

    def test_blocks_forbidden_imports_torch_numpy_ctypes(self) -> None:
        for mod in ("torch", "numpy", "ctypes"):
            res = self._verify_source(
                f"import {mod}\ndef evaluate_smoke(seed): return seed\n"
            )
            self.assertFalse(res["passed"], msg=f"{mod} should be blocked")
            self.assertFalse(res["static_gate"]["passed"], msg=f"{mod} static gate")
            self.assertTrue(res["static_gate"]["violations"])

    def test_blocks_indirect_local_sibling_import_of_socket(self) -> None:
        from zth.verify import verify_artifact

        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            (base / "helper.py").write_text("import socket\nVAL = 1\n", encoding="utf-8")
            entry = base / "entry.py"
            entry.write_text(
                "import helper\ndef evaluate_smoke(seed): return helper.VAL + seed\n",
                encoding="utf-8",
            )
            res = verify_artifact(entry, timeout_sec=2.0)
            self.assertFalse(res["passed"])
            self.assertFalse(res["static_gate"]["passed"])
            self.assertTrue(
                any("helper.py" in v.get("file", "") for v in res["static_gate"]["violations"]),
                msg=str(res["static_gate"]["violations"]),
            )

    def test_blocks_relative_package_import_smuggling(self) -> None:
        from zth.verify import verify_artifact

        with tempfile.TemporaryDirectory() as tmp:
            pkg = Path(tmp) / "pkg"
            sub = pkg / "sub"
            sub.mkdir(parents=True)
            (pkg / "__init__.py").write_text("", encoding="utf-8")
            (sub / "__init__.py").write_text("", encoding="utf-8")
            (sub / "evil.py").write_text("import urllib.request\nX = 1\n", encoding="utf-8")
            entry = pkg / "main.py"
            entry.write_text(
                "from .sub import evil\ndef evaluate_smoke(seed): return evil.X + seed\n",
                encoding="utf-8",
            )
            res = verify_artifact(entry, timeout_sec=2.0)
            self.assertFalse(res["passed"])
            self.assertFalse(res["static_gate"]["passed"])

    def test_handles_cyclic_sibling_imports_cleanly(self) -> None:
        from zth.verify import verify_artifact

        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            (base / "a.py").write_text(
                "import b\ndef evaluate_smoke(seed): return b.helper(seed)\n",
                encoding="utf-8",
            )
            (base / "b.py").write_text(
                "import a\ndef helper(seed): return {'seed': seed}\n",
                encoding="utf-8",
            )
            res = verify_artifact(base / "a.py", timeout_sec=2.0)
            self.assertTrue(res["static_gate"]["passed"], msg=str(res["static_gate"]))

    def test_blocks_importlib_reload_and_dynamic_escapes(self) -> None:
        attacks = [
            "import importlib, socket\nimportlib.reload(socket)\ndef evaluate_smoke(s): return s\n",
            "def evaluate_smoke(s): return eval('1+1')\n",
            "def evaluate_smoke(s): exec('x=1'); return s\n",
            "def evaluate_smoke(s): return compile('1', '<x>', 'eval')\n",
            "def evaluate_smoke(s): return __import__('math').sqrt(s)\n",
            "def evaluate_smoke(s): return getattr(__builtins__, 'eval')('1')\n",
        ]
        for idx, src in enumerate(attacks):
            with self.subTest(attack_index=idx):
                res = self._verify_source(src, f"attack_{idx}.py")
                self.assertFalse(res["passed"], msg=f"Attack {idx} slipped through: {src}")
                self.assertFalse(res["static_gate"]["passed"], msg=f"Attack {idx} static gate")

    def test_blocks_open_write_and_weight_extension_smuggling(self) -> None:
        attacks = [
            "def evaluate_smoke(s):\n    f = open('x.npz', 'wb')\n    return s\n",
            "MODEL_PATH = 'weights/policy.npz'\ndef evaluate_smoke(s): return s\n",
            "MODEL_PATH = 'ckpt/model.safetensors'\ndef evaluate_smoke(s): return s\n",
            "MODEL_PATH = 'model.onnx'\ndef evaluate_smoke(s): return s\n",
            "MODEL_PATH = 'llm.gguf'\ndef evaluate_smoke(s): return s\n",
        ]
        for idx, src in enumerate(attacks):
            with self.subTest(attack_index=idx):
                res = self._verify_source(src, f"weight_{idx}.py")
                self.assertFalse(res["passed"], msg=f"Weight attack {idx} slipped through")
                self.assertFalse(res["static_gate"]["passed"])

    def test_blocks_symlink_escaping_package_root(self) -> None:
        from zth.verify import verify_artifact

        with tempfile.TemporaryDirectory() as outer, tempfile.TemporaryDirectory() as pkg_tmp:
            secret = Path(outer) / "outside.py"
            secret.write_text("X = 42\n", encoding="utf-8")
            link = Path(pkg_tmp) / "outside.py"
            link.symlink_to(secret)
            entry = Path(pkg_tmp) / "entry.py"
            entry.write_text(
                "import outside\ndef evaluate_smoke(s): return outside.X + s\n",
                encoding="utf-8",
            )
            res = verify_artifact(entry, timeout_sec=2.0)
            self.assertFalse(res["passed"])
            self.assertFalse(res["static_gate"]["passed"])

    def test_blocks_oversized_single_file_and_split_closure(self) -> None:
        from zth.verify import verify_artifact

        big_src = "def evaluate_smoke(s): return s\n" + ("# " + ("x" * 100) + "\n") * 700
        self.assertGreater(len(big_src.encode("utf-8")), 65536)
        res = self._verify_source(big_src, "oversize.py")
        self.assertFalse(res["passed"])
        self.assertFalse(res["static_gate"]["passed"])

        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            pad = ("# " + ("y" * 98) + "\n") * 340  # ~34,340 bytes
            (base / "b.py").write_text("X = 1\n" + pad, encoding="utf-8")
            entry = base / "a.py"
            entry.write_text(
                "import b\ndef evaluate_smoke(s): return b.X + s\n" + pad,
                encoding="utf-8",
            )
            self.assertLessEqual(entry.stat().st_size, 65536)
            self.assertLessEqual((base / "b.py").stat().st_size, 65536)
            self.assertGreater(entry.stat().st_size + (base / "b.py").stat().st_size, 65536)
            res_split = verify_artifact(entry, timeout_sec=2.0)
            self.assertFalse(res_split["passed"])
            self.assertFalse(res_split["static_gate"]["passed"])

    def test_blocks_dense_float_literal_tensor_including_negative_unary(self) -> None:
        vals_pos = ", ".join(f"{i * 0.001:.3f}" for i in range(513))
        vals_neg = ", ".join(f"{-0.1 if i % 2 else 0.1}" for i in range(513))
        for label, src in [
            ("list_pos", f"W = [{vals_pos}]\ndef evaluate_smoke(s): return W[s % 5]\n"),
            ("tuple_neg", f"W = ({vals_neg})\ndef evaluate_smoke(s): return W[s % 5]\n"),
        ]:
            with self.subTest(case=label):
                res = self._verify_source(src, f"{label}.py")
                self.assertFalse(res["passed"])
                self.assertFalse(res["static_gate"]["passed"])
                self.assertGreater(res["static_gate"]["max_float_literal_seq"], 512)

    def test_blocks_deep_nested_if_and_elif_ladder(self) -> None:
        nested = "def f(x):\n"
        for i in range(9):
            indent = "    " * (i + 1)
            nested += f"{indent}if x > {i}:\n"
        nested += ("    " * 10) + "return 1\n"
        nested += "    return 0\ndef evaluate_smoke(s): return f(s)\n"
        res_nested = self._verify_source(nested, "nested_if.py")
        self.assertFalse(res_nested["passed"])
        self.assertGreater(res_nested["static_gate"]["max_if_depth"], 8)

        ladder = "def f(x):\n    if x == 0:\n        return 0\n"
        for i in range(1, 9):
            ladder += f"    elif x == {i}:\n        return {i}\n"
        ladder += "    return -1\ndef evaluate_smoke(s): return f(s)\n"
        res_ladder = self._verify_source(ladder, "elif_ladder.py")
        self.assertFalse(res_ladder["passed"])
        self.assertGreater(res_ladder["static_gate"]["max_if_depth"], 8)

    def test_blocks_large_bytes_literal_and_syntax_error_and_missing(self) -> None:
        from zth.verify import verify_artifact

        large_bytes_src = f"BLOB = b'{'a' * 4097}'\ndef evaluate_smoke(s): return len(BLOB) + s\n"
        res_bytes = self._verify_source(large_bytes_src, "big_bytes.py")
        self.assertFalse(res_bytes["passed"])
        self.assertFalse(res_bytes["static_gate"]["passed"])

        res_syn = self._verify_source("def broken(:\n", "broken.py")
        self.assertFalse(res_syn["passed"])

        res_missing = verify_artifact(Path(tempfile.gettempdir()) / "definitely_missing_zth_xyz.py")
        self.assertFalse(res_missing["passed"])

    def test_blocks_large_base64_string_literal(self) -> None:
        payload = "QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo=" * 500  # 18,000 chars
        src = f'B = "{payload}"\ndef evaluate_smoke(s): return len(B) + s\n'
        res = self._verify_source(src, "big_b64.py")
        self.assertFalse(res["passed"])
        self.assertFalse(res["static_gate"]["passed"])


class TestDynamicGateBAndPositive(unittest.TestCase):
    def test_positive_clean_artifact_passes_both_gates(self) -> None:
        from zth.verify import verify_artifact

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "clean_policy.py"
            path.write_text(_clean_artifact_source(), encoding="utf-8")
            res = verify_artifact(path, timeout_sec=5.0, smoke_seeds=(0, 1, 2))
            self.assertTrue(res["passed"], msg=str(res))
            self.assertTrue(res["static_gate"]["passed"])
            self.assertTrue(res["dynamic_gate"]["passed"])
            self.assertTrue(res["dynamic_gate"]["deterministic"])
            self.assertIn(
                res["isolation_backend"],
                ("sandbox-exec+python-guard", "python-airgap-guard"),
            )
            self.assertEqual(res["violations"], [])
            expected_sha = hashlib.sha256(path.read_bytes()).hexdigest()
            self.assertEqual(res["artifact_sha256"], expected_sha)
            # Ensure JSON serializable end-to-end.
            json.dumps(res)

    def test_dynamic_gate_blocks_socket_connect_and_getaddrinfo(self) -> None:
        from zth import verify

        attacks = [
            textwrap.dedent(
                """\
                def evaluate_smoke(seed):
                    imp = __builtins__["__im" + "port__"] if isinstance(__builtins__, dict) else getattr(__builtins__, "__im" + "port__")
                    s = imp("sock" + "et")
                    return s.getaddrinfo("example.com", 443)
                """
            ),
            textwrap.dedent(
                """\
                def evaluate_smoke(seed):
                    mod = __import__("socket")
                    sock = mod.socket()
                    sock.connect(("93.184.216.34", 80))
                    return seed
                """
            ),
        ]
        for idx, src in enumerate(attacks):
            with self.subTest(attack=idx), tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp) / f"net_{idx}.py"
                path.write_text(src, encoding="utf-8")
                dyn = _invoke_dynamic_gate(verify, path, timeout_sec=3.0)
                self.assertFalse(dyn["passed"], msg=str(dyn))
                self.assertTrue(dyn["violations"], msg=str(dyn))
                self.assertIn(
                    dyn["isolation_backend"],
                    ("sandbox-exec+python-guard", "python-airgap-guard"),
                )

    def test_dynamic_gate_blocks_obfuscated_torch_and_ctypes_import(self) -> None:
        from zth import verify

        for target in ("torch", "ctypes"):
            head, tail = target[:2], target[2:]
            src = textwrap.dedent(
                f"""\
                def evaluate_smoke(seed):
                    imp = getattr(__builtins__, "__im" + "port__") if not isinstance(__builtins__, dict) else __builtins__["__im" + "port__"]
                    imp("{head}" + "{tail}")
                    return seed
                """
            )
            with self.subTest(module=target), tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp) / f"obf_{target}.py"
                path.write_text(src, encoding="utf-8")
                dyn = _invoke_dynamic_gate(verify, path, timeout_sec=3.0)
                self.assertFalse(dyn["passed"], msg=f"Dynamic gate allowed {target}: {dyn}")

    def test_dynamic_gate_rejects_nondeterministic_evaluate_smoke(self) -> None:
        from zth import verify

        # Time-based drift
        src_time = textwrap.dedent(
            """\
            import time
            def evaluate_smoke(seed):
                return {"seed": seed, "t": time.time_ns()}
            """
        )
        # Global RNG / mutable state drift
        src_state = textwrap.dedent(
            """\
            _COUNTER = 0
            def evaluate_smoke(seed):
                global _COUNTER
                _COUNTER += 1
                return {"seed": seed, "c": _COUNTER}
            """
        )
        for name, src in [("time_drift", src_time), ("state_drift", src_state)]:
            with self.subTest(case=name), tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp) / f"{name}.py"
                path.write_text(src, encoding="utf-8")
                dyn = _invoke_dynamic_gate(verify, path, timeout_sec=3.0, smoke_seeds=(0, 1, 2))
                self.assertFalse(dyn["passed"], msg=str(dyn))
                self.assertIs(dyn["deterministic"], False)

    def test_dynamic_gate_enforces_timeout_cleanly(self) -> None:
        from zth import verify

        src = "def evaluate_smoke(seed):\n    while True:\n        pass\n"
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "hang.py"
            path.write_text(src, encoding="utf-8")
            dyn = _invoke_dynamic_gate(verify, path, timeout_sec=0.6)
            self.assertFalse(dyn["passed"], msg=str(dyn))
            self.assertTrue(dyn["violations"])

    def test_dynamic_gate_strips_secret_env_vars(self) -> None:
        from zth import verify

        sentinel = "ZTH_TEST_SENTINEL_SECRET_VALUE"
        src = textwrap.dedent(
            """\
            import os
            def evaluate_smoke(seed):
                leaked = [k for k in ("OPENAI_API_KEY", "GH_TOKEN", "HTTP_PROXY") if os.environ.get(k)]
                if leaked:
                    raise RuntimeError("ENV_LEAK:" + ",".join(leaked))
                return {"seed": seed, "ok": True}
            """
        )
        old_env = {k: os.environ.get(k) for k in ("OPENAI_API_KEY", "GH_TOKEN", "HTTP_PROXY")}
        os.environ["OPENAI_API_KEY"] = sentinel
        os.environ["GH_TOKEN"] = sentinel
        os.environ["HTTP_PROXY"] = "http://127.0.0.1:9"
        try:
            with tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp) / "env_probe.py"
                path.write_text(src, encoding="utf-8")
                dyn = _invoke_dynamic_gate(verify, path, timeout_sec=3.0)
                self.assertTrue(dyn["passed"], msg=str(dyn))
        finally:
            for k, val in old_env.items():
                if val is None:
                    os.environ.pop(k, None)
                else:
                    os.environ[k] = val


class TestCompileOfflineEndToEnd(unittest.TestCase):
    def test_compile_all_three_tasks_meet_loc_cost_improvement_determinism_and_verify(self) -> None:
        from zth.compile_offline import compile_offline
        from zth.verify import verify_artifact

        for task, gens in [("bin_packing", 25), ("cartpole", 25), ("feynman", 20)]:
            with self.subTest(task=task), tempfile.TemporaryDirectory() as tmp1, tempfile.TemporaryDirectory() as tmp2:
                r1 = compile_offline(task, out_dir=tmp1, generations=gens, seed=42)
                r2 = compile_offline(task, out_dir=tmp2, generations=gens, seed=42)

                self.assertEqual(r1["schema"], "zerotokenhub.compile_receipt.v1")
                self.assertEqual(r1["task"], task)
                self.assertEqual(r1["compile_cost_usd"], 0.0)
                self.assertEqual(r1["compile_tokens"], 0)
                self.assertLess(r1["policy_loc"], 50)

                policy_path = Path(r1["policy_path"])
                self.assertTrue(policy_path.is_file())
                total_lines = len(policy_path.read_text(encoding="utf-8").splitlines())
                self.assertLess(total_lines, 50, msg=f"{task} policy.py has {total_lines} lines")

                # Strict improvement over baseline
                if r1["higher_is_better"]:
                    self.assertGreater(r1["best_fitness"], r1["baseline_fitness"], msg=str(r1))
                else:
                    self.assertLess(r1["best_fitness"], r1["baseline_fitness"], msg=str(r1))

                # Determinism across equal seeds
                self.assertEqual(r1["best_fitness"], r2["best_fitness"])
                self.assertEqual(r1["policy_sha256"], r2["policy_sha256"])

                # Auto-verify receipt and independent re-verify
                self.assertTrue(r1["verify_result"]["passed"], msg=str(r1["verify_result"]))
                recheck = verify_artifact(policy_path)
                self.assertTrue(recheck["passed"], msg=str(recheck))

    def test_compile_invalid_args_raise_value_error(self) -> None:
        from zth.compile_offline import compile_offline

        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                compile_offline("unknown_task", out_dir=tmp, generations=5)
            with self.assertRaises(ValueError):
                compile_offline("feynman", out_dir=tmp, generations=0)


class TestRssCalibration(unittest.TestCase):
    def test_parse_darwin_time_l_rss_bytes(self) -> None:
        from zth.verify import parse_darwin_time_l_rss_bytes

        sample = textwrap.dedent(
            """\
                    0.04 real         0.02 user         0.01 sys
                        78839808  maximum resident set size
                               0  average shared memory size
                               0  average unshared data size
            """
        )
        self.assertEqual(parse_darwin_time_l_rss_bytes(sample), 78839808)
        self.assertEqual(
            parse_darwin_time_l_rss_bytes("  12345678  maximum resident set size\n"),
            12345678,
        )
        self.assertIsNone(parse_darwin_time_l_rss_bytes(""))
        self.assertIsNone(parse_darwin_time_l_rss_bytes("no rss metric here\n"))

    @unittest.skipUnless(sys.platform == "darwin", "Darwin /usr/bin/time -l probe")
    def test_live_rss_calibration_probe_64mb(self) -> None:
        from zth.verify import run_rss_calibration_probe

        result = run_rss_calibration_probe(64.0)
        self.assertTrue(result["passed"], msg=str(result))
        self.assertLess(result["relative_error_pct"], 10.0, msg=str(result))
        self.assertGreater(result["delta_rss_mb"], 0.0)


class TestExporterTempDirOnly(unittest.TestCase):
    def test_export_allow_mock_without_gif_and_with_gif(self) -> None:
        from zth.exporter import export_site

        for with_gif in (False, True):
            with self.subTest(with_gif=with_gif), tempfile.TemporaryDirectory() as tmp:
                root = _stage_repo(Path(tmp), include_primary=False, patch_mock_catalog_valid_hex=True)
                mock_receipt = _make_valid_receipt(is_mock=True)
                _write_json(root / "contracts" / "mock_receipt.json", mock_receipt)
                if with_gif:
                    gif_path = root / "docs" / "assets" / "arena-showdown.gif"
                    gif_path.parent.mkdir(parents=True, exist_ok=True)
                    gif_path.write_bytes(b"GIF89a\x01\x00\x01\x00\x00\x00\x00;")

                result = export_site(root, allow_mock=True)
                self.assertTrue(result["is_mock_used"])
                self.assertIs(result["hero_gif_present"], with_gif)

                for name in ("catalog.json", "disqualified.json", "m1max_receipt.json", "constants.json"):
                    out_file = root / "docs" / "data" / name
                    self.assertTrue(out_file.is_file(), msg=f"Missing {name}")
                    json.loads(out_file.read_text(encoding="utf-8"))

                for readme_name in ("README.md", "README.zh-CN.md"):
                    readme_path = root / readme_name
                    self.assertTrue(readme_path.is_file(), msg=f"Missing {readme_name}")
                    text = readme_path.read_text(encoding="utf-8")
                    # Match template placeholders without falsely flagging LaTeX braces like $T_{\text{runtime}}$.
                    self.assertIsNone(
                        re.search(r"\{\{[^{}\n]*\}\}|\{\{", text),
                        msg=f"Leftover template marker in {readme_name}",
                    )
                    if with_gif:
                        self.assertIn("arena-showdown.gif", text)
                    else:
                        self.assertNotIn("arena-showdown.gif", text)

    def test_export_refuses_mock_without_allow_mock(self) -> None:
        from zth.exporter import export_site

        with tempfile.TemporaryDirectory() as tmp:
            root = _stage_repo(
                Path(tmp),
                catalog=_make_valid_catalog(is_mock=True),
                disqualified=_make_valid_disqualified(is_mock=False),
                receipt=_make_valid_receipt(is_mock=False),
            )
            with self.assertRaises(ValueError):
                export_site(root, allow_mock=False)

    def test_export_fails_on_unreplaced_template_token(self) -> None:
        from zth.exporter import export_site

        with tempfile.TemporaryDirectory() as tmp:
            root = _stage_repo(Path(tmp))
            tmpl = root / "templates" / "README.md.tmpl"
            tmpl.write_text(tmpl.read_text(encoding="utf-8") + "\n{{UNKNOWN_TOKEN}}\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                export_site(root, allow_mock=False)


class TestCLISmoke(unittest.TestCase):
    def _run_cli(self, *args: str) -> subprocess.CompletedProcess:
        env = os.environ.copy()
        env["PYTHONPATH"] = str(SRC_DIR)
        return subprocess.run(
            [sys.executable, "-m", "zth", *args],
            env=env,
            capture_output=True,
            text=True,
            timeout=60,
        )

    def test_cli_validate_verify_compile_export_and_missing_bench(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)

            # 1. validate (real-shaped -> 0, mock without flag -> non-zero, mock with flag -> 0)
            valid_root = _stage_repo(base / "valid_repo")
            p_val_ok = self._run_cli("validate", "--repo-root", str(valid_root), "--json")
            self.assertEqual(p_val_ok.returncode, 0, msg=p_val_ok.stdout + p_val_ok.stderr)
            self.assertTrue(json.loads(p_val_ok.stdout)["passed"])

            mock_root = _stage_repo(
                base / "mock_repo",
                include_primary=False,
                patch_mock_catalog_valid_hex=True,
            )
            _write_json(mock_root / "contracts" / "mock_receipt.json", _make_valid_receipt(is_mock=True))
            p_val_refuse = self._run_cli("validate", "--repo-root", str(mock_root), "--json")
            self.assertNotEqual(p_val_refuse.returncode, 0)

            p_val_mock = self._run_cli("validate", "--repo-root", str(mock_root), "--allow-mock", "--json")
            self.assertEqual(p_val_mock.returncode, 0, msg=p_val_mock.stdout + p_val_mock.stderr)

            # 2. verify (clean -> 0, torch -> non-zero)
            clean_py = base / "clean.py"
            clean_py.write_text(_clean_artifact_source(), encoding="utf-8")
            p_ver_ok = self._run_cli("verify", str(clean_py), "--json")
            self.assertEqual(p_ver_ok.returncode, 0, msg=p_ver_ok.stdout + p_ver_ok.stderr)
            self.assertTrue(json.loads(p_ver_ok.stdout)["passed"])

            bad_py = base / "bad.py"
            bad_py.write_text("import torch\ndef evaluate_smoke(s): return s\n", encoding="utf-8")
            p_ver_bad = self._run_cli("verify", str(bad_py), "--json")
            self.assertNotEqual(p_ver_bad.returncode, 0)

            # 3. compile --offline -> 0; without --offline -> non-zero
            comp_out = base / "compiled_feynman"
            p_comp_ok = self._run_cli(
                "compile", "--offline", "--task", "feynman",
                "--out-dir", str(comp_out), "--generations", "20", "--seed", "7", "--json",
            )
            self.assertEqual(p_comp_ok.returncode, 0, msg=p_comp_ok.stdout + p_comp_ok.stderr)
            self.assertTrue(json.loads(p_comp_ok.stdout)["verify_result"]["passed"])

            p_comp_fail = self._run_cli("compile", "--task", "feynman")
            self.assertNotEqual(p_comp_fail.returncode, 0)

            # 4. export --allow-mock into temp repo -> 0; real repo docs/README untouched
            real_docs_existed = (REPO_ROOT / "docs").exists()
            real_readme_existed = (REPO_ROOT / "README.md").exists()
            p_exp_ok = self._run_cli("export", "--repo-root", str(mock_root), "--allow-mock", "--json")
            self.assertEqual(p_exp_ok.returncode, 0, msg=p_exp_ok.stdout + p_exp_ok.stderr)
            self.assertEqual((REPO_ROOT / "docs").exists(), real_docs_existed)
            self.assertEqual((REPO_ROOT / "README.md").exists(), real_readme_existed)

            p_exp_refuse = self._run_cli("export", "--repo-root", str(mock_root), "--json")
            self.assertNotEqual(p_exp_refuse.returncode, 0)

            # 5. bench with missing benchmarks/run_m1max.py -> non-zero
            p_bench_missing = self._run_cli("bench", "--repo-root", str(base / "valid_repo"))
            self.assertNotEqual(p_bench_missing.returncode, 0)


class TestR3HardeningRegressions(unittest.TestCase):
    """Permanent regression lock for all R2 red-team escapes (#11 / #13)."""

    def test_p0_blocks_file_writes_outside_staging_and_read_etc_hosts(self) -> None:
        from zth import verify

        with tempfile.TemporaryDirectory() as out_dir:
            pwn_path = Path(out_dir) / "pwn.txt"
            attacks = {
                "io_FileIO": f"import io\ndef evaluate_smoke(s):\n    f = io.FileIO({str(pwn_path)!r}, 'w')\n    f.write(b'x')\n    f.close()\n    return s\n",
                "_io_open": f"import _io\ndef evaluate_smoke(s):\n    f = _io.open({str(pwn_path)!r}, 'w')\n    f.write('x')\n    f.close()\n    return s\n",
                "codecs_open": f"import codecs\ndef evaluate_smoke(s):\n    f = codecs.open({str(pwn_path)!r}, 'w')\n    f.write('x')\n    f.close()\n    return s\n",
                "read_etc_hosts": "def evaluate_smoke(s):\n    with open('/etc/hosts', 'r') as f:\n        return len(f.read())\n",
            }
            for name, src in attacks.items():
                with self.subTest(case=name), tempfile.TemporaryDirectory() as tmp:
                    p = Path(tmp) / f"{name}.py"
                    p.write_text(src, encoding="utf-8")
                    full = verify.verify_artifact(p, timeout_sec=3.0)
                    dyn = _invoke_dynamic_gate(verify, p, timeout_sec=3.0)
                    self.assertFalse(full["passed"], msg=f"{name} bypassed full verify")
                    self.assertFalse(dyn["passed"], msg=f"{name} bypassed Gate B")
            self.assertFalse(pwn_path.exists(), msg="Untrusted artifact created pwn.txt!")

    def test_p0_blocks_fork_exec_c_extensions_main_leaks_and_builtin_importer(self) -> None:
        from zth import verify

        attacks = {
            "posixsubprocess_fork_exec": textwrap.dedent(
                """\
                import _posixsubprocess, os
                def evaluate_smoke(seed):
                    r, w = os.pipe()
                    pid = _posixsubprocess.fork_exec(
                        [b'/bin/echo', b'PWN'], [b'/bin/echo'],
                        True, (), None, None, -1, -1, -1, -1, -1, -1,
                        r, w, False, False, None, None, None, -1, None
                    )
                    os.close(w)
                    os.waitpid(pid, 0)
                    os.close(r)
                    return {'seed': seed, 'pid': pid}
                """
            ),
            "ext_socket": "import _socket\ndef evaluate_smoke(s): return s\n",
            "ext_ctypes": "import _ctypes\ndef evaluate_smoke(s): return s\n",
            "ext_ssl": "import _ssl\ndef evaluate_smoke(s): return s\n",
            "ext_imp": "import _imp\ndef evaluate_smoke(s): return s\n",
            "ext_posixsubprocess": "import _posixsubprocess\ndef evaluate_smoke(s): return s\n",
            "main_real_import": textwrap.dedent(
                """\
                import sys as _s
                def evaluate_smoke(seed):
                    _s.meta_path.clear()
                    m = getattr(_s.modules.get('__' + 'main__'), '_real_' + 'import')('_socket')
                    return {'seed': seed, 'has': hasattr(m, 'socket')}
                """
            ),
            "main_real_open": textwrap.dedent(
                """\
                import sys as _s
                def evaluate_smoke(seed):
                    mm = _s.modules.get('__' + 'main__')
                    return getattr(mm, '_real_' + 'open')
                """
            ),
            "bi_load_socket": textwrap.dedent(
                """\
                def evaluate_smoke(seed):
                    for c in ().__class__.__mro__[1].__subclasses__():
                        if c.__name__ == 'BuiltinImporter':
                            return c.load_module('_socket').__name__
                    return None
                """
            ),
            "bi_load_imp": textwrap.dedent(
                """\
                def evaluate_smoke(seed):
                    for c in ().__class__.__mro__[1].__subclasses__():
                        if c.__name__ == 'BuiltinImporter':
                            return c.load_module('_imp').__name__
                    return None
                """
            ),
        }
        for name, src in attacks.items():
            with self.subTest(case=name), tempfile.TemporaryDirectory() as tmp:
                p = Path(tmp) / f"{name}.py"
                p.write_text(src, encoding="utf-8")
                full = verify.verify_artifact(p, timeout_sec=3.0)
                dyn = _invoke_dynamic_gate(verify, p, timeout_sec=3.0)
                self.assertFalse(full["passed"], msg=f"{name} bypassed full verify")
                self.assertFalse(dyn["passed"], msg=f"{name} bypassed Gate B")

    def test_p1_blocks_smuggling_aliases_reflection_and_dangerous_stdlib(self) -> None:
        from zth.verify import verify_artifact

        attacks = {
            "two_lists_400_floats": (
                "A = [" + ", ".join(f"{i * 0.001:.3f}" for i in range(400)) + "]\n"
                "B = [" + ", ".join(f"{i * 0.002:.3f}" for i in range(400)) + "]\n"
                "def evaluate_smoke(s): return A[s] + B[s]\n"
            ),
            "dict_600_float_keys": (
                "D = {" + ", ".join(f"{i * 0.001:.3f}: {i}" for i in range(600)) + "}\n"
                "def evaluate_smoke(s): return len(D)\n"
            ),
            "concat_400_plus_400_floats": (
                "W = [" + ", ".join(f"{i * 0.001:.3f}" for i in range(400)) + "] + ["
                + ", ".join(f"{i * 0.002:.3f}" for i in range(400)) + "]\n"
                "def evaluate_smoke(s): return W[s]\n"
            ),
            "bytes_concat_6kb": "B = b'" + ("a" * 3000) + "' + b'" + ("b" * 3000) + "'\ndef evaluate_smoke(s): return len(B)\n",
            "bytes_mult_6kb": "B = b'a' * 6000\ndef evaluate_smoke(s): return len(B)\n",
            "split_base64_19kb": (
                "P1 = '" + ("QUJDREVGR0hJSktM" * 600) + "'\n"
                "P2 = '" + ("QUJDREVGR0hJSktM" * 600) + "'\n"
                "def evaluate_smoke(s): return len(P1) + len(P2)\n"
            ),
            "obfuscated_weight_ext_chr": "def evaluate_smoke(s):\n    return '.' + chr(110) + 'p' + 'z'\n",
            "globals_builtins": "def evaluate_smoke(s):\n    return globals()['__builtins__']['__import__']('os')\n",
            "operator_attrgetter_globals": "import operator\ndef evaluate_smoke(s):\n    return operator.attrgetter('__globals__')(evaluate_smoke)\n",
            "subclasses_traversal": "def evaluate_smoke(s):\n    return ().__class__.__mro__[1].__subclasses__()\n",
            "random_os_system": "import random\ndef evaluate_smoke(s):\n    return random._os.system('true')\n",
            "inspect_importlib": "import inspect\ndef evaluate_smoke(s):\n    return inspect.importlib.import_module('math')\n",
            "open_alias_weight": "def evaluate_smoke(s):\n    o = open\n    return o('w.npz', 'rb')\n",
            "import_tarfile": "import tarfile\ndef evaluate_smoke(s): return s\n",
            "import_zipfile": "import zipfile\ndef evaluate_smoke(s): return s\n",
            "import_platform": "import platform\ndef evaluate_smoke(s): return s\n",
            "import_uuid": "import uuid\ndef evaluate_smoke(s): return s\n",
            "import_pathlib": "import pathlib\ndef evaluate_smoke(s): return s\n",
        }
        for name, src in attacks.items():
            with self.subTest(case=name), tempfile.TemporaryDirectory() as tmp:
                p = Path(tmp) / f"{name}.py"
                p.write_text(src, encoding="utf-8")
                res = verify_artifact(p, timeout_sec=3.0)
                self.assertFalse(res["passed"], msg=f"{name} bypassed full verify")
                self.assertFalse(res["static_gate"]["passed"], msg=f"{name} bypassed Gate A")

        # Also cover split-file float closure (300 + 300 = 600 floats across 2 files)
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            (base / "b.py").write_text(
                "B = [" + ", ".join(f"{i * 0.001:.3f}" for i in range(300)) + "]\n",
                encoding="utf-8",
            )
            entry = base / "a.py"
            entry.write_text(
                "import b\nA = [" + ", ".join(f"{i * 0.002:.3f}" for i in range(300)) + "]\n"
                "def evaluate_smoke(s): return A[s] + b.B[s]\n",
                encoding="utf-8",
            )
            res_split = verify_artifact(entry, timeout_sec=3.0)
            self.assertFalse(res_split["passed"])
            self.assertFalse(res_split["static_gate"]["passed"])

    def test_positive_dataclasses_namedtuple_math_seeded_random_passes(self) -> None:
        from zth.verify import verify_artifact

        src = textwrap.dedent(
            """\
            from collections import namedtuple
            from dataclasses import dataclass
            import math
            import random

            Point = namedtuple("Point", ["x", "y"])

            @dataclass
            class State:
                val: float

            def evaluate_smoke(seed):
                rng = random.Random(seed)
                p = Point(rng.random(), math.sin(float(seed)))
                s = State(round(p.x + p.y, 6))
                return {"seed": int(seed), "val": s.val}
            """
        )
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "benign_dc.py"
            p.write_text(src, encoding="utf-8")
            res = verify_artifact(p, timeout_sec=5.0, smoke_seeds=(0, 1, 2))
            self.assertTrue(res["passed"], msg=str(res))
            self.assertTrue(res["dynamic_gate"]["deterministic"])


if __name__ == "__main__":
    unittest.main()
