#!/usr/bin/env python3
"""Adversarial unit tests for CodeModels v4 purity gate (`scripts/audit_purity.py`).

Pure Python 3.9+ stdlib `unittest`. Zero private path literals.
"""

from __future__ import annotations

from pathlib import Path
import sys
import tempfile
from typing import Any, Dict, Optional
import unittest


REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = REPO_ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import audit_purity as pg  # noqa: E402


def _make_entry(
    entry_id: str,
    *,
    pillar: str = "code-model",
    purity_tier: str = "tier-a-symbolic",
    compiled_by: Optional[str] = None,
    ledger_overrides: Optional[Dict[str, Any]] = None,
    preview_overrides: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    ledger = {
        "compile_origin": "Offline heuristic search",
        "compile_badge": "Heuristic",
        "runtime_bytes": 4096,
        "runtime_label": "0W · 4KB · A",
        "dlr_ratio": 0.12,
        "baked_data_bytes": 512,
        "prior_schema": "",
        "intrinsic_edit_axes": [],
        "audit_ref": "https://github.com/example/repo",
    }
    if ledger_overrides:
        ledger.update(ledger_overrides)
    preview = {
        "kind": "metric-flow",
        "src": "",
        "alt": entry_id,
        "caption_zh": "示例",
        "caption_en": "Example",
        "snippet": "return score(x)",
        "metric_label": "Speed",
        "metric_value": "1us",
    }
    if preview_overrides:
        preview.update(preview_overrides)
    entry = {
        "id": entry_id,
        "tier": "L2_factory" if purity_tier == "factory-offline" else "L1_artifact",
        "pillar": pillar,
        "purity_tier": purity_tier,
        "ledger": ledger,
        "preview": preview,
    }
    if compiled_by is not None:
        entry["compiled_by"] = compiled_by
    return entry


def _make_valid_svg(inner: str = "") -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" '
        'width="320" height="180">'
        '<rect x="0" y="0" width="320" height="180" fill="#FAFAFA"/>'
        '<rect x="16" y="16" width="288" height="148" fill="#FFFFFF" stroke="#E5E7EB"/>'
        '<circle cx="160" cy="90" r="24" fill="none" stroke="#B45309" stroke-width="2"/>'
        f"{inner}"
        "</svg>"
    )


def _write_thumb(root: Path, filename: str, content: str) -> None:
    thumbs_dir = root / "docs" / "assets" / "thumbs"
    thumbs_dir.mkdir(parents=True, exist_ok=True)
    (thumbs_dir / filename).write_text(content, encoding="utf-8")


class PuritySourceScannerTests(unittest.TestCase):
    def test_blocks_base64_raster_smuggling(self) -> None:
        src = (
            'const avatar = "data:image/png;base64,'
            + ("iVBORw0KGgo=" * 30)
            + '";\nexport function render() { return avatar; }\n'
        )
        res = pg.scan_artifact_source(src, "render.js")
        self.assertFalse(res["passed"])
        self.assertEqual(res["classification"], "REJECTED")
        codes = {v["code"] for v in res["violations"]}
        self.assertIn("base64_raster", codes)

    def test_blocks_binary_weight_refs_and_put_image_data(self) -> None:
        for ext in (".onnx", ".safetensors", ".gguf", ".pt", ".pth", ".ckpt", ".pb"):
            with self.subTest(ext=ext):
                src = f'const modelPath = "./weights/net{ext}";\nfunction f() {{ return modelPath; }}\n'
                res = pg.scan_artifact_source(src, "loader.js")
                self.assertFalse(res["passed"])
                self.assertEqual(res["classification"], "REJECTED")
                self.assertIn("binary_weight_ref", {v["code"] for v in res["violations"]})

        pixel_src = (
            "export function draw(ctx, buf) {\n"
            "  const img = new ImageData(buf, 32, 32);\n"
            "  ctx.putImageData(img, 0, 0);\n"
            "}\n"
        )
        res = pg.scan_artifact_source(pixel_src, "blit.js")
        self.assertFalse(res["passed"])
        self.assertEqual(res["classification"], "REJECTED")
        self.assertIn("pixel_dump_put_image_data", {v["code"] for v in res["violations"]})

    def test_blocks_unrolled_mlp_algebraic_and_dense_array(self) -> None:
        terms = " + ".join(f"{(i + 1) * 0.01:.2f} * x{i}" for i in range(36))
        alg_src = f"export function forward({', '.join(f'x{i}' for i in range(36))}) {{\n  return {terms};\n}}\n"
        alg_res = pg.scan_artifact_source(alg_src, "mlp.js")
        self.assertFalse(alg_res["passed"])
        self.assertEqual(alg_res["classification"], "REJECTED")
        self.assertIn("unrolled_mlp_fan_in", {v["code"] for v in alg_res["violations"]})

        row = ", ".join(f"{(i + 1) * 0.01:.3f}" for i in range(40))
        arr_src = f"const w1 = [{row}];\nexport function fwd(x) {{ return w1[0] * x[0]; }}\n"
        arr_res = pg.scan_artifact_source(arr_src, "dense.js")
        self.assertFalse(arr_res["passed"])
        self.assertEqual(arr_res["classification"], "REJECTED")
        self.assertIn("unrolled_mlp_fan_in", {v["code"] for v in arr_res["violations"]})

    def test_blocks_baked_vertex_rgb_tables_hex_and_triples(self) -> None:
        hex_items = ", ".join(f'"#{(i * 37) % 0xFFFFFF:06x}"' for i in range(1024))
        hex_src = f"const palette = [{hex_items}];\nexport const getC = (i) => palette[i];\n"
        hex_res = pg.scan_artifact_source(hex_src, "pal.js")
        self.assertFalse(hex_res["passed"])
        self.assertEqual(hex_res["classification"], "REJECTED")
        self.assertIn("baked_vertex_rgb_table", {v["code"] for v in hex_res["violations"]})

        triples = ", ".join(f"[{i % 256}, {(i * 3) % 256}, {(i * 7) % 256}]" for i in range(1024))
        tri_src = f"const meshV = [{triples}];\nexport const sample = (i) => meshV[i];\n"
        tri_res = pg.scan_artifact_source(tri_src, "mesh.js")
        self.assertFalse(tri_res["passed"])
        self.assertEqual(tri_res["classification"], "REJECTED")
        self.assertIn("baked_vertex_rgb_table", {v["code"] for v in tri_res["violations"]})

        flat_nums = ", ".join(str(i % 256) for i in range(3072))
        flat_src = f"const vertexColors = [{flat_nums}];\nexport const c = (i) => vertexColors[i];\n"
        flat_res = pg.scan_artifact_source(flat_src, "vcol.js")
        self.assertFalse(flat_res["passed"])
        self.assertEqual(flat_res["classification"], "REJECTED")
        self.assertIn("baked_vertex_rgb_table", {v["code"] for v in flat_res["violations"]})

    def test_positive_control_5kb_controller_with_1kb_pid_lut(self) -> None:
        lut_vals = ", ".join(f"{0.05 * (i % 20):.3f}" for i in range(150))
        lut_decl = f"const PID_LUT = [{lut_vals}];\n"
        logic_lines = [
            "export function stepController(state, setpoint, dt) {",
            "  const err = setpoint - state.pos;",
            "  const idx = Math.max(0, Math.min(PID_LUT.length - 1, Math.floor(Math.abs(err) * 10)));",
            "  const gain = PID_LUT[idx];",
            "  const deriv = (err - state.prevErr) / Math.max(dt, 1e-4);",
            "  const integ = Math.max(-5, Math.min(5, state.integ + err * dt));",
            "  state.prevErr = err;",
            "  state.integ = integ;",
            "  return gain * err + 0.12 * integ + 0.04 * deriv;",
            "}",
        ]
        # Pad with clean deterministic control helper logic to ~5 KB total (no comments).
        idx = 0
        while len((lut_decl + "\n".join(logic_lines)).encode("utf-8")) < 5120:
            logic_lines.append(
                f"export function clampMode{idx}(v, lo, hi) {{ "
                f"const s = v * (1 + {idx % 3} * 0.01); "
                f"return s < lo ? lo : (s > hi ? hi : s); }}"
            )
            idx += 1
        code = lut_decl + "\n".join(logic_lines) + "\n"
        res = pg.scan_artifact_source(code, "pid_ctrl.js")
        self.assertTrue(res["passed"], f"Unexpected violations: {res['violations']}")
        self.assertEqual(res["classification"], "tier-a-symbolic")
        self.assertGreater(res["baked_data_bytes"], 800)
        self.assertLessEqual(res["baked_data_bytes"], pg.TIER_A_BAKED_BYTES_LIMIT)
        self.assertGreater(res["dlr_ratio"], 0.15)

    def test_positive_control_tier_b_measured_prior_source(self) -> None:
        # ~33 KB lookup table inside ~100 KB procedural engine -> DLR ~0.33, baked > 16384.
        lut_vals = ", ".join(f"{(i * 0.137) % 9.9:.2f}" for i in range(5600))
        lut_decl = f"const MEASURED_PRIOR = [{lut_vals}];\n"
        logic_lines = []
        idx = 0
        while len(("\n".join(logic_lines)).encode("utf-8")) < 67000:
            logic_lines.append(
                f"export function skinTerm{idx}(age, temp, s) {{ "
                f"const k = MEASURED_PRIOR[(age + {idx}) % MEASURED_PRIOR.length]; "
                f"return k * Math.sin(temp * 0.03 + s * 0.1); }}"
            )
            idx += 1
        code = lut_decl + "\n".join(logic_lines) + "\n"
        res = pg.scan_artifact_source(code, "skin_engine.js")
        self.assertTrue(res["passed"], f"Unexpected violations: {res['violations']}")
        self.assertEqual(res["classification"], "tier-b-measured-prior")
        self.assertGreater(res["baked_data_bytes"], pg.TIER_A_BAKED_BYTES_LIMIT)
        self.assertGreater(res["dlr_ratio"], 0.15)
        self.assertLessEqual(res["dlr_ratio"], 0.50)

    def test_blocks_typed_array_and_set_bypass_attempts(self) -> None:
        floats64 = ", ".join(f"{(i + 1) * 0.01:.3f}" for i in range(64))
        t_weight = f"const w1 = new Float32Array([{floats64}]);\nexport const f = (x) => w1[0] * x;\n"
        r1 = pg.scan_artifact_source(t_weight, "typed_w.js")
        self.assertFalse(r1["passed"])
        self.assertEqual(r1["classification"], "REJECTED")
        self.assertIn("unrolled_mlp_fan_in", {v["code"] for v in r1["violations"]})

        ints3072 = ", ".join(str(i % 256) for i in range(3072))
        t_rgb = f"const vertexColors = new Uint8Array([{ints3072}]);\nexport const c = (i) => vertexColors[i];\n"
        r2 = pg.scan_artifact_source(t_rgb, "typed_rgb.js")
        self.assertFalse(r2["passed"])
        self.assertEqual(r2["classification"], "REJECTED")
        self.assertIn("baked_vertex_rgb_table", {v["code"] for v in r2["violations"]})

        t_set = f"const w1 = new Float32Array(64);\nw1.set([{floats64}]);\n"
        r3 = pg.scan_artifact_source(t_set, "typed_set.js")
        self.assertFalse(r3["passed"])
        self.assertEqual(r3["classification"], "REJECTED")
        self.assertIn("unrolled_mlp_fan_in", {v["code"] for v in r3["violations"]})

        # Wrapper + anonymous dot argument + Object.freeze should also be caught.
        t_dot = f"export const p = (x) => dot(new Float32Array([{floats64}]), x);\n"
        r4 = pg.scan_artifact_source(t_dot, "typed_dot.js")
        self.assertFalse(r4["passed"])
        self.assertEqual(r4["classification"], "REJECTED")
        self.assertIn("unrolled_mlp_fan_in", {v["code"] for v in r4["violations"]})

        t_freeze = f"const fc1 = Object.freeze(new Float32Array([{floats64}]));\n"
        r5 = pg.scan_artifact_source(t_freeze, "freeze_w.js")
        self.assertFalse(r5["passed"])
        self.assertEqual(r5["classification"], "REJECTED")
        self.assertIn("unrolled_mlp_fan_in", {v["code"] for v in r5["violations"]})

        t_nested_set = f"const w1 = new Float32Array(64);\nw1.set(new Float32Array([{floats64}]));\n"
        r6 = pg.scan_artifact_source(t_nested_set, "nested_set.js")
        self.assertFalse(r6["passed"])
        self.assertEqual(r6["classification"], "REJECTED")
        self.assertIn("unrolled_mlp_fan_in", {v["code"] for v in r6["violations"]})

    def test_blocks_data_nested_inside_functions_and_objects(self) -> None:
        floats64 = ", ".join(f"{(i + 1) * 0.01:.3f}" for i in range(64))
        ints3072 = ", ".join(str(i % 256) for i in range(3072))

        cases = [
            (
                f"function f(x){{return dot(new Float32Array([{floats64}]), x);}}",
                "unrolled_mlp_fan_in",
            ),
            (
                f"function f(x){{const w1=[{floats64}]; return w1[0]*x;}}",
                "unrolled_mlp_fan_in",
            ),
            (
                f"function f(){{const albedo_buf=[{ints3072}]; return albedo_buf;}}",
                "baked_vertex_rgb_table",
            ),
            (
                f"const m = {{ weights: new Float32Array([{floats64}]) }};",
                "unrolled_mlp_fan_in",
            ),
            (
                f"function outer() {{ return () => {{ const w1 = new Float32Array([{floats64}]); return w1[0]; }}; }}",
                "unrolled_mlp_fan_in",
            ),
        ]
        for idx, (src, expected_code) in enumerate(cases):
            with self.subTest(case=idx, expected=expected_code):
                res = pg.scan_artifact_source(src, f"nested_{idx}.js")
                self.assertFalse(res["passed"], f"Expected rejection for case {idx}: {res}")
                self.assertEqual(res["classification"], "REJECTED")
                self.assertIn(expected_code, {v["code"] for v in res["violations"]})

        # Positive control: 1 KB PID LUT inside a 5 KB function + sibling non-data key stays tier-a-symbolic.
        lut_vals = ", ".join(f"{0.05 * (i % 20):.3f}" for i in range(150))
        body_lines = [
            "export function makeController() {",
            f"  const cfg = {{ weights: 0.5, pidLut: [{lut_vals}] }};",
            "  return function step(err, i) {",
            "    return cfg.pidLut[i % cfg.pidLut.length] * err;",
            "  };",
            "}",
        ]
        k = 0
        while len("\n".join(body_lines).encode("utf-8")) < 5120:
            body_lines.append(
                f"export function helper{k}(v) {{ return Math.max(-1, Math.min(1, v * 0.5 + {k % 3} * 0.1)); }}"
            )
            k += 1
        good_res = pg.scan_artifact_source("\n".join(body_lines) + "\n", "fn_pid.js")
        self.assertTrue(good_res["passed"], f"Unexpected violations: {good_res['violations']}")
        self.assertEqual(good_res["classification"], "tier-a-symbolic")
        self.assertGreater(good_res["baked_data_bytes"], 800)
        self.assertLessEqual(good_res["baked_data_bytes"], pg.TIER_A_BAKED_BYTES_LIMIT)

    def test_rejects_excessive_dlr_above_tier_b(self) -> None:
        lut_vals = ", ".join(f"{(i * 0.17) % 9.9:.2f}" for i in range(4000))
        code = f"const LUT = [{lut_vals}];\nexport const readLut = (i) => LUT[i];\n"
        res = pg.scan_artifact_source(code, "blob.js")
        self.assertFalse(res["passed"])
        self.assertEqual(res["classification"], "REJECTED")
        self.assertIn("excessive_baked_data_ratio", {v["code"] for v in res["violations"]})


class PurityTaxonomyAndSvgTests(unittest.TestCase):
    def test_tier_b_missing_axes_and_camera_only_axes_rejected(self) -> None:
        missing_axes = _make_entry(
            "bad-missing-axes",
            pillar="code-asset",
            purity_tier="tier-b-measured-prior",
            ledger_overrides={
                "prior_schema": "creases/spots table",
                "dlr_ratio": 0.33,
                "intrinsic_edit_axes": [],
            },
        )
        res_missing = pg.validate_catalog_entries({"entries": [missing_axes]})
        self.assertFalse(res_missing["ok"])
        self.assertTrue(any("intrinsic_edit_axes" in e for e in res_missing["errors"]))

        camera_only = _make_entry(
            "bad-camera-only",
            pillar="code-asset",
            purity_tier="tier-b-measured-prior",
            ledger_overrides={
                "prior_schema": "creases/spots table",
                "dlr_ratio": 0.33,
                "intrinsic_edit_axes": ["orbit_angle", "camera_zoom", "pan_xy"],
            },
        )
        res_cam = pg.validate_catalog_entries({"entries": [camera_only]})
        self.assertFalse(res_cam["ok"])
        self.assertTrue(any("camera-only" in e for e in res_cam["errors"]))

    def test_positive_control_tier_b_semantic_axes_pass(self) -> None:
        good = _make_entry(
            "nobody-like",
            pillar="code-asset",
            purity_tier="tier-b-measured-prior",
            ledger_overrides={
                "compile_origin": "Gemini 9-view measurements",
                "compile_badge": "VLM-Baked",
                "runtime_bytes": 3460300,
                "runtime_label": "0W · 3.3MB · B",
                "dlr_ratio": 0.33,
                "baked_data_bytes": 1141899,
                "prior_schema": "12000 creases, 17196 spots, 104x104 grid, 31 cross-age stats",
                "intrinsic_edit_axes": [
                    "age_8_to_90",
                    "temperature_-15_to_45C",
                    "soft_tissue_cheek_pull",
                    "flashlight_subsurface_scatter",
                    "water_splash_and_hair_dryer",
                ],
            },
        )
        res = pg.validate_catalog_entries({"entries": [good]})
        self.assertTrue(res["ok"], f"Unexpected errors: {res['errors']}")

    def test_compiled_by_dangling_and_cycle_rejected(self) -> None:
        dangling = _make_entry("child-a", compiled_by="does-not-exist")
        res_dang = pg.validate_catalog_entries({"entries": [dangling]})
        self.assertFalse(res_dang["ok"])
        self.assertTrue(any("dangling" in e for e in res_dang["errors"]))

        node_a = _make_entry("node-a", compiled_by="node-b")
        node_b = _make_entry("node-b", compiled_by="node-a")
        res_cyc = pg.validate_catalog_entries({"entries": [node_a, node_b]})
        self.assertFalse(res_cyc["ok"])
        self.assertTrue(any("cycle" in e for e in res_cyc["errors"]))

        self_loop = _make_entry("self-a", compiled_by="self-a")
        res_self = pg.validate_catalog_entries({"entries": [self_loop]})
        self.assertFalse(res_self["ok"])
        self.assertTrue(any("self-loop" in e for e in res_self["errors"]))

    def test_svg_thumbnail_security_and_palette_gates(self) -> None:
        bad_cases = {
            "green-hex": _make_valid_svg('<rect x="10" y="10" width="20" height="20" fill="#22aa55"/>'),
            "green-hsl": _make_valid_svg('<rect x="10" y="10" width="20" height="20" fill="hsl(120, 60%, 45%)"/>'),
            "dark-blue": _make_valid_svg('<rect x="0" y="0" width="320" height="180" fill="#0f172a"/>'),
            "ext-url": _make_valid_svg('<rect x="1" y="1" width="10" height="10" fill="url(https://evil.example/x)"/>'),
            "image-tag": _make_valid_svg('<image href="data:image/png;base64,AAAA" width="10" height="10"/>'),
            "oversized": _make_valid_svg("".join(f'<line x1="0" y1="0" x2="{i}" y2="1"/>' for i in range(600))),
        }

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, svg_body in bad_cases.items():
                fname = f"{name}.svg"
                _write_thumb(root, fname, svg_body)
                entry = _make_entry(
                    name,
                    preview_overrides={"kind": "thumb", "src": f"./assets/thumbs/{fname}"},
                )
                res = pg.validate_catalog_entries({"entries": [entry]}, repo_root=root)
                self.assertFalse(res["ok"], f"Expected failure for {name}")

            # Clean control SVG passes.
            _write_thumb(root, "clean.svg", _make_valid_svg('<path d="M20 90 L300 90" stroke="#525866"/>'))
            clean_entry = _make_entry(
                "clean-item",
                preview_overrides={"kind": "thumb", "src": "./assets/thumbs/clean.svg"},
            )
            res_ok = pg.validate_catalog_entries({"entries": [clean_entry]}, repo_root=root)
            self.assertTrue(res_ok["ok"], f"Unexpected errors: {res_ok['errors']}")

    def test_badge_and_runtime_label_length_limits(self) -> None:
        too_long = _make_entry(
            "long-labels",
            ledger_overrides={
                "compile_badge": "12345678901234",  # 14 chars (must be < 14)
                "runtime_label": "123456789012345678",  # 18 chars (must be < 18)
            },
        )
        res = pg.validate_catalog_entries({"entries": [too_long]})
        self.assertFalse(res["ok"])
        self.assertTrue(any("compile_badge" in e for e in res["errors"]))
        self.assertTrue(any("runtime_label" in e for e in res["errors"]))

    def test_rejects_mismatched_bytes_and_dlr_ratio(self) -> None:
        mismatch = _make_entry(
            "bad-dlr-math",
            ledger_overrides={
                "runtime_bytes": 100000,
                "baked_data_bytes": 99000,
                "dlr_ratio": 0.10,
            },
        )
        res = pg.validate_catalog_entries({"entries": [mismatch]})
        self.assertFalse(res["ok"])
        self.assertTrue(any("dlr_ratio" in e for e in res["errors"]))

        overflow = _make_entry(
            "bad-baked-gt-runtime",
            ledger_overrides={
                "runtime_bytes": 1000,
                "baked_data_bytes": 2000,
                "dlr_ratio": "unmeasured",
            },
        )
        res_ov = pg.validate_catalog_entries({"entries": [overflow]})
        self.assertFalse(res_ov["ok"])
        self.assertTrue(any("baked_data_bytes" in e for e in res_ov["errors"]))

    def test_rejects_wrong_catalog_schema_and_orphan_svg(self) -> None:
        import json

        bad_schema = pg.validate_catalog_entries(
            {"schema": "WRONG.v99", "entries": [_make_entry("item-a")]}
        )
        self.assertFalse(bad_schema["ok"])
        self.assertTrue(any("catalog.schema" in e for e in bad_schema["errors"]))

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data_dir = root / "data"
            data_dir.mkdir(parents=True, exist_ok=True)
            _write_thumb(root, "used.svg", _make_valid_svg())
            _write_thumb(root, "orphan.svg", _make_valid_svg())
            catalog = {
                "schema": "zerotokenhub.catalog.v1",
                "entries": [
                    _make_entry(
                        "used-item",
                        preview_overrides={"kind": "thumb", "src": "./assets/thumbs/used.svg"},
                    )
                ],
            }
            (data_dir / "catalog.json").write_text(json.dumps(catalog), encoding="utf-8")
            rep = pg.audit_repo(root, min_entries=1)
            self.assertFalse(rep["ok"])
            self.assertEqual(rep["orphan_thumbnails"], ["orphan.svg"])
            self.assertTrue(any("orphan.svg" in e for e in rep["errors"]))

    def test_python_comment_stripping_and_no_false_fragment_flag(self) -> None:
        # Ensure SVG url(#a3c) fragment refs are NOT misclassified as hex colors.
        svg_with_def = _make_valid_svg(
            '<defs><linearGradient id="a3c"><stop offset="0%" stop-color="#FAFAFA"/></linearGradient></defs>'
            '<rect x="20" y="20" width="40" height="40" fill="url(#a3c)"/>'
        )
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            _write_thumb(root, "frag.svg", svg_with_def)
            errs = pg.validate_svg_thumbnail(root / "docs" / "assets" / "thumbs" / "frag.svg")
            self.assertEqual(errs, [])

        # Python comments mentioning banned tokens should not trigger false positives.
        py_src = "# note: avoid data:image/png and .onnx in runtime code\ndef score(x):\n    return x * 2\n"
        py_res = pg.scan_artifact_source(py_src, "heuristic.py")
        self.assertTrue(py_res["passed"], f"Unexpected violations: {py_res['violations']}")
        self.assertEqual(py_res["classification"], "tier-a-symbolic")

    def test_webp_thumbnail_header_size_and_manifest_gates(self) -> None:
        import hashlib, json, struct

        def _make_vp8x_webp(width: int, height: int, pad: int = 0) -> bytes:
            payload = (
                b"\x00\x00\x00\x00"
                + (width - 1).to_bytes(3, "little")
                + (height - 1).to_bytes(3, "little")
                + (b"\x00" * pad)
            )
            chunk = b"VP8X" + struct.pack("<I", len(payload)) + payload
            return b"RIFF" + struct.pack("<I", 4 + len(chunk)) + b"WEBP" + chunk

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            thumbs_dir = root / "docs" / "assets" / "thumbs"
            thumbs_dir.mkdir(parents=True, exist_ok=True)

            good_bytes = _make_vp8x_webp(640, 360)
            (thumbs_dir / "demo.webp").write_bytes(good_bytes)
            manifest = {
                "schema": "codemodels.thumbs.manifest.v1",
                "items": {
                    "demo": {
                        "id": "demo",
                        "file": "demo.webp",
                        "license": "MIT",
                        "bytes": len(good_bytes),
                        "sha256": hashlib.sha256(good_bytes).hexdigest(),
                    }
                },
            }
            (thumbs_dir / "MANIFEST.json").write_text(json.dumps(manifest), encoding="utf-8")

            entry = _make_entry("demo", preview_overrides={"kind": "thumb", "src": "./assets/thumbs/demo.webp"})
            res_ok = pg.validate_catalog_entries({"entries": [entry]}, repo_root=root)
            self.assertTrue(res_ok["ok"], f"Unexpected WebP errors: {res_ok['errors']}")

            # Wrong dimensions rejected
            bad_dim = _make_vp8x_webp(320, 240)
            (thumbs_dir / "bad-dim.webp").write_bytes(bad_dim)
            self.assertTrue(pg.validate_webp_thumbnail(thumbs_dir / "bad-dim.webp"))

            # Oversized (>45 KB) rejected
            oversized = _make_vp8x_webp(640, 360, pad=50000)
            (thumbs_dir / "big.webp").write_bytes(oversized)
            self.assertTrue(any("limit" in e for e in pg.validate_webp_thumbnail(thumbs_dir / "big.webp")))

            # Corrupt magic bytes rejected
            (thumbs_dir / "corrupt.webp").write_bytes(b"NOT_A_WEBP_FILE_000000000000000000")
            self.assertTrue(any("invalid" in e for e in pg.validate_webp_thumbnail(thumbs_dir / "corrupt.webp")))


if __name__ == "__main__":
    unittest.main()
