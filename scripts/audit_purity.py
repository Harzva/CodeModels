#!/usr/bin/env python3
"""CodeModels v4 purity gate, taxonomy auditor, SVG checker, and static source scanner.

Uses only the Python 3.9+ standard library. Zero literal machine-specific paths.
Provides both importable APIs (`audit_repo`, `validate_catalog_entries`,
`validate_svg_thumbnail`, `scan_artifact_source`) and a standalone CLI.
"""

from __future__ import annotations

import argparse
from collections import Counter, deque
import hashlib
import json
import math
from pathlib import Path
import re
import struct
import sys
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple
import xml.etree.ElementTree as ET


VALID_PILLARS: Tuple[str, ...] = (
    "code-model",
    "code-asset",
    "memory-code",
    "code-factory",
)
VALID_PURITY_TIERS: Tuple[str, ...] = (
    "tier-a-symbolic",
    "tier-b-measured-prior",
    "factory-offline",
)
VALID_PREVIEW_KINDS: Tuple[str, ...] = (
    "thumb",
    "equation",
    "metric-flow",
    "memory-pipe",
)
REQUIRED_LEDGER_KEYS: Tuple[str, ...] = (
    "compile_origin",
    "compile_badge",
    "runtime_label",
    "dlr_ratio",
    "prior_schema",
    "audit_ref",
)

MAX_COMPILE_BADGE_LEN_EXCLUSIVE = 14
MAX_RUNTIME_LABEL_LEN_EXCLUSIVE = 18
MAX_THUMB_BYTES = 15360
MAX_WEBP_THUMB_BYTES = 46080
MAX_THUMBS_TOTAL_BYTES = 1572864
EXPECTED_THUMB_VIEWBOX = "0 0 320 180"
EXPECTED_WEBP_SIZE: Tuple[int, int] = (640, 360)
ALLOWED_WEBP_LICENSES: Set[str] = {
    "MIT",
    "Apache-2.0",
    "BSD-3-Clause",
    "CodeModels-Live-Playground",
}
ALLOWED_SVG_XMLNS = "http://www.w3.org/2000/svg"

TIER_A_DLR_LIMIT = 0.15
TIER_A_BAKED_BYTES_LIMIT = 16384
TIER_B_DLR_LIMIT = 0.50
MAX_UNROLLED_MLP_FAN_IN = 32
MAX_VERTEX_RGB_ENTRIES = 1024
MIN_FLAT_RGB_NUMBERS = MAX_VERTEX_RGB_ENTRIES * 3

BANNED_COLORS: Tuple[str, ...] = (
    "#2d6b50",
    "#090d16",
    "#0d1117",
    "#0f172a",
)
BANNED_COLOR_SET: Set[str] = set(BANNED_COLORS)

# Dynamically assembled to avoid embedding literal private path prefixes.
FORBIDDEN_PATH_PATTERNS: Tuple[Tuple[str, re.Pattern[str]], ...] = (
    ("private-path-users", re.compile("/" + "Users" + "/")),
    ("private-path-volumes", re.compile("/" + "Volumes" + "/")),
)

CAMERA_AXIS_TOKENS: Set[str] = {
    "camera",
    "cam",
    "orbit",
    "zoom",
    "pan",
    "dolly",
    "turntable",
    "fov",
    "yaw",
    "pitch",
    "roll",
    "viewpoint",
    "viewangle",
    "rotateview",
}
CAMERA_MODIFIER_TOKENS: Set[str] = {
    "angle",
    "angles",
    "deg",
    "degree",
    "degrees",
    "rad",
    "xy",
    "xz",
    "yz",
    "x",
    "y",
    "z",
    "pos",
    "position",
    "rot",
    "rotate",
    "rotation",
    "dist",
    "distance",
    "offset",
    "shift",
    "view",
    "views",
    "control",
    "speed",
    "mode",
    "axis",
    "axes",
    "slider",
    "panning",
    "orbiting",
    "zooming",
    "tilt",
    "elevation",
    "azimuth",
    "heading",
    "field",
    "of",
    "the",
    "to",
    "in",
    "by",
    "level",
    "scale",
    "factor",
    "ratio",
}
CAMERA_COMPOUND_PHRASES: Set[str] = {
    "viewangle",
    "rotateview",
    "viewpoint",
    "fieldofview",
    "camerapose",
    "cameraangle",
    "camerarot",
    "camerarotation",
    "turntable",
}

SVG_COLOR_ATTRS: Set[str] = {
    "fill",
    "stroke",
    "stop-color",
    "color",
    "flood-color",
    "lighting-color",
    "solid-color",
}
CSS_COLOR_PROPS: Set[str] = SVG_COLOR_ATTRS | {
    "background",
    "background-color",
    "border-color",
    "outline-color",
    "text-decoration-color",
    "caret-color",
    "accent-color",
}
CSS_NAMED_GREEN_COLORS: Set[str] = {
    "green",
    "lime",
    "limegreen",
    "forestgreen",
    "seagreen",
    "mediumseagreen",
    "springgreen",
    "mediumspringgreen",
    "chartreuse",
    "lawngreen",
    "yellowgreen",
    "greenyellow",
    "darkolivegreen",
    "olivedrab",
    "lightgreen",
    "palegreen",
    "darkseagreen",
    "darkgreen",
    "mediumaquamarine",
    "aquamarine",
    "teal",
    "darkcyan",
    "lightseagreen",
    "olive",
}

HEX_TOKEN_RE = re.compile(
    r"(?<![A-Za-z0-9_])#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![A-Za-z0-9_])"
)
RGB_FUNC_RE = re.compile(r"\brgba?\s*\(([^)]*)\)", re.IGNORECASE)
HSL_FUNC_RE = re.compile(r"\bhsla?\s*\(([^)]*)\)", re.IGNORECASE)
URL_REF_RE = re.compile(r"url\s*\([^)]*\)", re.IGNORECASE)
HTTP_URL_RE = re.compile(r"https?://[^\s\"'<>)]+", re.IGNORECASE)
PROTOCOL_REL_RE = re.compile(
    r"""(?:xlink:href|href|src)\s*=\s*["']\s*//|url\s*\(\s*["']?\s*//""",
    re.IGNORECASE,
)
IMAGE_TAG_RE = re.compile(r"<\s*(?:[A-Za-z0-9_-]+:)?image\b", re.IGNORECASE)
SCRIPT_TAG_RE = re.compile(r"<\s*(?:[A-Za-z0-9_-]+:)?script\b", re.IGNORECASE)
DATA_IMAGE_RE = re.compile(r"data\s*:\s*image\s*/[a-z0-9.+-]+", re.IGNORECASE)
DOCTYPE_RE = re.compile(r"<!\s*(?:DOCTYPE|ENTITY)\b", re.IGNORECASE)
XMLNS_EXACT_RE = re.compile(
    r"""xmlns\s*=\s*(?:"http://www\.w3\.org/2000/svg"|'http://www\.w3\.org/2000/svg')"""
)

BINARY_WEIGHT_REF_RE = re.compile(
    r"""(?:^|[/\\\s"'(=:,])[^/\\\s"'()]+?\.(?:onnx|safetensors|gguf|pt|pth|ckpt|pb)(?:$|[?#\s"')])""",
    re.IGNORECASE,
)
PUT_IMAGE_DATA_RE = re.compile(
    r"""(?:\.\s*putImageData\s*\(|\bputImageData\s*\(|\[["']putImageData["']\])"""
)
NUMBER_LITERAL_RE = re.compile(
    r"""(?<![A-Za-z0-9_])[-+]?(?:0[xX][0-9a-fA-F]+|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?)(?![A-Za-z0-9_])"""
)
SIMPLE_HEX_COLOR_RE = re.compile(
    r"""^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$"""
)
WEIGHT_NAME_TOKENS: Set[str] = {
    "w",
    "weight",
    "weights",
    "fc",
    "dense",
    "mlp",
    "linear",
    "kernel",
    "syn",
    "synapse",
    "synapses",
    "neuron",
    "neurons",
    "layer",
    "hidden",
}
WEIGHT_PREFIX_RE = re.compile(r"^(?:w|fc|mlp|dense|layer|hidden|syn)\d+$")
COLOR_NAME_TOKENS: Set[str] = {
    "color",
    "colors",
    "colour",
    "colours",
    "rgb",
    "rgba",
    "bgr",
    "vrgb",
    "vertex",
    "vertices",
    "albedo",
    "pixel",
    "pixels",
    "tex",
    "texture",
    "texel",
    "texels",
    "bitmap",
    "image",
    "img",
    "palette",
    "diffuse",
    "frame",
}
DOT_CALL_RE = re.compile(
    r"\b(?:dot|matvec|matmul|gemv|linear|dense|mlp|forward)\s*\(\s*$",
    re.IGNORECASE,
)
CONTROL_KEYWORDS: Set[str] = {
    "if",
    "else",
    "for",
    "while",
    "return",
    "function",
    "def",
    "class",
    "var",
    "let",
    "const",
    "import",
    "export",
}
LOGIC_TOKEN_RE = re.compile(r"\b(?:return|function|def|class|while|for)\b|=>|;")

# Weighted term for unrolled MLP algebraic expression detection.
_NUM_PART = r"(?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?"
_VAR_PART = (
    r"[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)?"
    r"(?:\[\s*[A-Za-z0-9_+\-*/ ]+\s*\])*"
)
_WEIGHTED_TERM_STR = (
    rf"(?:{_NUM_PART}\s*\*\s*(?:[-+]\s*)?{_VAR_PART}|{_VAR_PART}\s*\*\s*(?:[-+]\s*)?{_NUM_PART})"
)
WEIGHTED_SUM_CHAIN_RE = re.compile(
    rf"(?<![A-Za-z0-9_])(?:[-+]\s*)?{_WEIGHTED_TERM_STR}(?:\s*[-+]\s*(?:[-+]\s*)?{_WEIGHTED_TERM_STR})+"
)
WEIGHTED_TERM_RE = re.compile(_WEIGHTED_TERM_STR)

ASSIGN_IDENT_RE = re.compile(
    r"([A-Za-z_$][A-Za-z0-9_$]*)\s*(?:(?::[^=;\n,{}]+)?=|:)\s*$"
)
SET_CALL_IDENT_RE = re.compile(r"([A-Za-z_$][A-Za-z0-9_$]*)\s*\.\s*set\s*\(\s*$")
WRAPPER_CALL_RE = re.compile(
    r"(?:"
    r"new\s+(?:Float32|Float64|Uint8|Uint8Clamped|Uint16|Uint32|Int8|Int16|Int32)Array\s*\(\s*"
    r"|(?:Float32|Float64|Uint8|Uint8Clamped|Uint16|Uint32|Int8|Int16|Int32)Array\s*\.\s*from\s*\(\s*"
    r"|Array\s*\.\s*from\s*\(\s*"
    r"|Object\s*\.\s*freeze\s*\(\s*"
    r"|(?:np|numpy|torch|tf|jnp)\s*\.\s*(?:array|asarray|tensor|constant|float32)\s*\(\s*"
    r")$",
    re.IGNORECASE,
)
EXPECTED_CATALOG_SCHEMA = "zerotokenhub.catalog.v1"
DLR_CONSISTENCY_TOLERANCE = 0.05
DOT_INDEX_USAGE_CACHE_TMPL = (
    r"(?:\+=\s*[^;\n]*\b{name}\s*\[[^\]]+\]\s*\*|\+=\s*[^;\n]*\*\s*{name}\s*\[)"
)
BASE64_LONG_STR_RE = re.compile(r"""["']([A-Za-z0-9+/=]{256,})["']""")


def _is_number(value: Any) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(float(value))
    )


def _split_ident_tokens(text: str) -> List[str]:
    spaced = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", text)
    spaced = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1 \2", spaced)
    return [tok.lower() for tok in re.split(r"[^A-Za-z0-9]+", spaced) if tok]


def is_camera_only_axis(axis: str) -> bool:
    """Return True if an edit axis describes camera/viewpoint motion only."""
    if not isinstance(axis, str):
        return False
    tokens = _split_ident_tokens(axis)
    if not tokens:
        return True
    joined = "".join(tokens)
    if joined in CAMERA_COMPOUND_PHRASES:
        return True
    non_numeric = [t for t in tokens if not t.isdigit()]
    if not non_numeric:
        return True
    has_camera_marker = any(t in CAMERA_AXIS_TOKENS for t in non_numeric)
    if not has_camera_marker:
        bigrams = set(zip(non_numeric, non_numeric[1:]))
        if ("view", "angle") in bigrams or ("rotate", "view") in bigrams or ("view", "point") in bigrams:
            has_camera_marker = True
        elif ("field", "of", "view") in set(zip(non_numeric, non_numeric[1:], non_numeric[2:])):
            has_camera_marker = True
    if not has_camera_marker:
        return False
    return all(t in CAMERA_AXIS_TOKENS or t in CAMERA_MODIFIER_TOKENS for t in non_numeric)


def _rgb_to_hsl(r: float, g: float, b: float) -> Tuple[float, float, float]:
    """Convert normalized RGB (0..1) to HSL (H in [0, 360), S in [0, 1], L in [0, 1])."""
    max_c = max(r, g, b)
    min_c = min(r, g, b)
    delta = max_c - min_c
    l_val = (max_c + min_c) / 2.0
    if delta == 0.0:
        return 0.0, 0.0, l_val
    denom = 1.0 - abs(2.0 * l_val - 1.0)
    s_val = 0.0 if denom == 0.0 else delta / denom
    if max_c == r:
        h_val = ((g - b) / delta) % 6.0
    elif max_c == g:
        h_val = ((b - r) / delta) + 2.0
    else:
        h_val = ((r - g) / delta) + 4.0
    return (h_val * 60.0) % 360.0, min(1.0, max(0.0, s_val)), min(1.0, max(0.0, l_val))


def _is_banned_green_hsl(h_deg: float, sat: float, light: float) -> bool:
    h_norm = h_deg % 360.0
    return 80.0 <= h_norm <= 170.0 and sat > 0.12 and 0.08 < light < 0.92


def _parse_hex_rgba(hex_digits: str) -> Tuple[str, float, float, float, float]:
    raw = hex_digits.lower()
    if len(raw) == 3:
        r_h, g_h, b_h, a_h = raw[0] * 2, raw[1] * 2, raw[2] * 2, "ff"
    elif len(raw) == 4:
        r_h, g_h, b_h, a_h = raw[0] * 2, raw[1] * 2, raw[2] * 2, raw[3] * 2
    elif len(raw) == 6:
        r_h, g_h, b_h, a_h = raw[0:2], raw[2:4], raw[4:6], "ff"
    elif len(raw) == 8:
        r_h, g_h, b_h, a_h = raw[0:2], raw[2:4], raw[4:6], raw[6:8]
    else:
        raise ValueError(f"Unsupported hex length: {len(raw)}")
    canon = f"#{r_h}{g_h}{b_h}"
    return (
        canon,
        int(r_h, 16) / 255.0,
        int(g_h, 16) / 255.0,
        int(b_h, 16) / 255.0,
        int(a_h, 16) / 255.0,
    )


def _parse_css_alpha(tok: str) -> float:
    clean = tok.strip()
    if clean.endswith("%"):
        return max(0.0, min(1.0, float(clean[:-1]) / 100.0))
    return max(0.0, min(1.0, float(clean)))


def _parse_rgb_channel(tok: str) -> float:
    clean = tok.strip()
    if clean.endswith("%"):
        return max(0.0, min(1.0, float(clean[:-1]) / 100.0))
    return max(0.0, min(1.0, float(clean) / 255.0))


def _parse_hue_deg(tok: str) -> float:
    clean = tok.strip().lower()
    if clean.endswith("deg"):
        return float(clean[:-3]) % 360.0
    if clean.endswith("turn"):
        return (float(clean[:-4]) * 360.0) % 360.0
    if clean.endswith("rad"):
        return math.degrees(float(clean[:-3])) % 360.0
    if clean.endswith("grad"):
        return (float(clean[:-4]) * 0.9) % 360.0
    return float(clean) % 360.0


def _split_color_func_args(arg_str: str) -> List[str]:
    text = arg_str.strip().replace("/", " ")
    if "," in text:
        parts = [p.strip() for p in text.replace(",", " ").split() if p.strip()]
    else:
        parts = [p.strip() for p in text.split() if p.strip()]
    return parts


def _audit_color_value(value: str, label: str, errors: List[str]) -> None:
    cleaned = URL_REF_RE.sub(" ", value)
    for match in HEX_TOKEN_RE.finditer(cleaned):
        digits = match.group(1)
        try:
            canon, r_val, g_val, b_val, a_val = _parse_hex_rgba(digits)
        except ValueError:
            continue
        if canon in BANNED_COLOR_SET:
            errors.append(f"{label}: banned color {canon}")
            continue
        if a_val <= 0.01:
            continue
        h_deg, sat, light = _rgb_to_hsl(r_val, g_val, b_val)
        if _is_banned_green_hsl(h_deg, sat, light):
            errors.append(
                f"{label}: banned green hue #{digits.lower()} "
                f"(H={h_deg:.1f}, S={sat:.2f}, L={light:.2f})"
            )

    for match in RGB_FUNC_RE.finditer(cleaned):
        parts = _split_color_func_args(match.group(1))
        if len(parts) < 3:
            continue
        try:
            r_val = _parse_rgb_channel(parts[0])
            g_val = _parse_rgb_channel(parts[1])
            b_val = _parse_rgb_channel(parts[2])
            a_val = _parse_css_alpha(parts[3]) if len(parts) >= 4 else 1.0
        except ValueError:
            continue
        canon = "#{:02x}{:02x}{:02x}".format(
            int(round(r_val * 255.0)),
            int(round(g_val * 255.0)),
            int(round(b_val * 255.0)),
        )
        if canon in BANNED_COLOR_SET:
            errors.append(f"{label}: banned color {match.group(0)} ({canon})")
            continue
        if a_val <= 0.01:
            continue
        h_deg, sat, light = _rgb_to_hsl(r_val, g_val, b_val)
        if _is_banned_green_hsl(h_deg, sat, light):
            errors.append(
                f"{label}: banned green hue {match.group(0)} "
                f"(H={h_deg:.1f}, S={sat:.2f}, L={light:.2f})"
            )

    for match in HSL_FUNC_RE.finditer(cleaned):
        parts = _split_color_func_args(match.group(1))
        if len(parts) < 3:
            continue
        try:
            h_deg = _parse_hue_deg(parts[0])
            sat = float(parts[1].rstrip("%")) / (100.0 if "%" in parts[1] else 1.0)
            light = float(parts[2].rstrip("%")) / (100.0 if "%" in parts[2] else 1.0)
            a_val = _parse_css_alpha(parts[3]) if len(parts) >= 4 else 1.0
        except ValueError:
            continue
        if a_val <= 0.01:
            continue
        if _is_banned_green_hsl(h_deg, sat, light):
            errors.append(
                f"{label}: banned green hue {match.group(0)} "
                f"(H={h_deg:.1f}, S={sat:.2f}, L={light:.2f})"
            )

    low_tokens = set(re.findall(r"[a-z]+", cleaned.lower()))
    for name in sorted(low_tokens & CSS_NAMED_GREEN_COLORS):
        errors.append(f"{label}: banned green named color {name!r}")


def _audit_style_block(css_text: str, label: str, errors: List[str]) -> None:
    stripped = re.sub(r"/\*.*?\*/", " ", css_text, flags=re.DOTALL)
    for decl in stripped.split(";"):
        if ":" not in decl:
            continue
        prop, val = decl.split(":", 1)
        prop_name = prop.strip().lower().split("{")[-1].strip()
        if prop_name in CSS_COLOR_PROPS:
            _audit_color_value(val, f"{label} ({prop_name})", errors)


def _xml_local_name(tag: str) -> str:
    if "}" in tag:
        return tag.split("}", 1)[1].lower()
    if ":" in tag:
        return tag.split(":", 1)[1].lower()
    return tag.lower()


def validate_svg_thumbnail(svg_path: Path, display_label: Optional[str] = None) -> List[str]:
    """Validate a local 16:9 SVG thumbnail against all v4 security and palette gates."""
    label = display_label or svg_path.name
    errors: List[str] = []
    if not svg_path.is_file():
        return [f"{label}: missing SVG thumbnail file"]

    size_bytes = svg_path.stat().st_size
    if size_bytes >= MAX_THUMB_BYTES:
        errors.append(
            f"{label}: SVG size {size_bytes} bytes >= limit {MAX_THUMB_BYTES} bytes (15 KB)"
        )

    try:
        raw_bytes = svg_path.read_bytes()
    except OSError as exc:
        return [f"{label}: unreadable SVG file: {exc}"]

    if len(raw_bytes) >= MAX_THUMB_BYTES and size_bytes < MAX_THUMB_BYTES:
        errors.append(
            f"{label}: SVG payload {len(raw_bytes)} bytes >= limit {MAX_THUMB_BYTES} bytes"
        )

    try:
        text = raw_bytes.decode("utf-8")
    except UnicodeDecodeError as exc:
        return [f"{label}: invalid UTF-8 in SVG: {exc}"]

    for rule_name, pattern in FORBIDDEN_PATH_PATTERNS:
        if pattern.search(text):
            errors.append(f"{label}: matched forbidden private path pattern {rule_name!r}")

    if DOCTYPE_RE.search(text):
        errors.append(f"{label}: forbidden DOCTYPE/ENTITY declaration in SVG")
    if IMAGE_TAG_RE.search(text):
        errors.append(f"{label}: forbidden <image> element in SVG")
    if SCRIPT_TAG_RE.search(text):
        errors.append(f"{label}: forbidden <script> element in SVG")
    if DATA_IMAGE_RE.search(text):
        errors.append(f"{label}: forbidden data:image URI in SVG")

    scrubbed_xmlns = XMLNS_EXACT_RE.sub("", text)
    for url_match in HTTP_URL_RE.finditer(scrubbed_xmlns):
        errors.append(f"{label}: forbidden external URL {url_match.group(0)!r}")
    if PROTOCOL_REL_RE.search(scrubbed_xmlns):
        errors.append(f"{label}: forbidden protocol-relative external URL in SVG")

    low_text = text.lower()
    for banned in BANNED_COLORS:
        if banned in low_text:
            errors.append(f"{label}: banned color {banned} found in SVG")

    try:
        root = ET.fromstring(text)
    except ET.ParseError as exc:
        errors.append(f"{label}: invalid XML SVG: {exc}")
        return errors

    if _xml_local_name(root.tag) != "svg":
        errors.append(f"{label}: root element must be <svg>, got <{root.tag}>")

    view_box = (root.attrib.get("viewBox") or "").strip()
    if view_box != EXPECTED_THUMB_VIEWBOX:
        errors.append(
            f"{label}: viewBox must be {EXPECTED_THUMB_VIEWBOX!r}, got {view_box!r}"
        )

    for elem in root.iter():
        local_tag = _xml_local_name(elem.tag)
        if local_tag == "image":
            errors.append(f"{label}: XML contains forbidden <image> element")
        elif local_tag == "script":
            errors.append(f"{label}: XML contains forbidden <script> element")
        elif local_tag == "style" and elem.text:
            _audit_style_block(elem.text, f"{label} <style>", errors)

        for attr_name, attr_val in elem.attrib.items():
            attr_local = _xml_local_name(attr_name)
            if attr_local in SVG_COLOR_ATTRS:
                _audit_color_value(attr_val, f"{label} <{local_tag} {attr_local}>", errors)
            elif attr_local == "style":
                _audit_style_block(attr_val, f"{label} <{local_tag} style>", errors)
            if attr_local == "href" or attr_name.endswith("}href"):
                val_strip = attr_val.strip()
                if val_strip and not val_strip.startswith("#"):
                    errors.append(f"{label}: non-fragment href {val_strip!r} in <{local_tag}>")

    # Deduplicate exact repeated messages while preserving order.
    deduped: List[str] = []
    seen: Set[str] = set()
    for msg in errors:
        if msg not in seen:
            seen.add(msg)
            deduped.append(msg)
    return deduped


def parse_webp_dimensions(raw: bytes) -> Optional[Tuple[int, int]]:
    """Parse (width, height) from a RIFF WEBP bitstream using Python stdlib only."""
    if len(raw) < 30 or raw[0:4] != b"RIFF" or raw[8:12] != b"WEBP":
        return None
    chunk = raw[12:16]
    if chunk == b"VP8X" and len(raw) >= 30:
        w = 1 + int.from_bytes(raw[24:27], "little")
        h = 1 + int.from_bytes(raw[27:30], "little")
        return w, h
    if chunk == b"VP8 " and len(raw) >= 30 and raw[23:26] == b"\x9d\x01\x2a":
        w_raw, h_raw = struct.unpack_from("<HH", raw, 26)
        return w_raw & 0x3FFF, h_raw & 0x3FFF
    if chunk == b"VP8L" and len(raw) >= 25 and raw[20] == 0x2F:
        bits = struct.unpack_from("<I", raw, 21)[0]
        w = (bits & 0x3FFF) + 1
        h = ((bits >> 14) & 0x3FFF) + 1
        return w, h
    return None


def _load_thumb_manifest(thumbs_dir: Path) -> Tuple[Optional[Dict[str, Any]], List[str]]:
    manifest_path = thumbs_dir / "MANIFEST.json"
    if not manifest_path.is_file():
        return None, ["thumbnails: missing docs/assets/thumbs/MANIFEST.json for WebP attribution"]
    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return None, [f"thumbnails: invalid MANIFEST.json: {exc}"]
    if not isinstance(data, dict) or not isinstance(data.get("items"), dict):
        return None, ["thumbnails: MANIFEST.json must contain an 'items' object"]
    return data["items"], []


def validate_webp_thumbnail(
    webp_path: Path,
    manifest_items: Optional[Dict[str, Any]] = None,
    display_label: Optional[str] = None,
) -> List[str]:
    """Validate a local 16:9 WebP thumbnail against size, bitstream, and manifest gates."""
    label = display_label or webp_path.name
    errors: List[str] = []
    if not webp_path.is_file():
        return [f"{label}: missing WebP thumbnail file"]

    try:
        raw = webp_path.read_bytes()
    except OSError as exc:
        return [f"{label}: unreadable WebP file: {exc}"]

    if len(raw) == 0:
        return [f"{label}: empty WebP file"]
    if len(raw) > MAX_WEBP_THUMB_BYTES:
        errors.append(
            f"{label}: WebP size {len(raw)} bytes > limit {MAX_WEBP_THUMB_BYTES} bytes (45 KB)"
        )

    dims = parse_webp_dimensions(raw)
    if dims is None:
        errors.append(f"{label}: invalid RIFF/WEBP bitstream header")
    elif dims != EXPECTED_WEBP_SIZE:
        errors.append(
            f"{label}: WebP dimensions {dims[0]}x{dims[1]} != expected {EXPECTED_WEBP_SIZE[0]}x{EXPECTED_WEBP_SIZE[1]}"
        )

    if manifest_items is not None:
        stem = webp_path.stem
        rec = manifest_items.get(stem)
        if not isinstance(rec, dict):
            errors.append(f"{label}: missing entry {stem!r} in MANIFEST.json")
        else:
            if rec.get("file") != webp_path.name:
                errors.append(f"{label}: MANIFEST.json file mismatch ({rec.get('file')!r})")
            lic = rec.get("license")
            if lic not in ALLOWED_WEBP_LICENSES:
                errors.append(f"{label}: disallowed license {lic!r} in MANIFEST.json")
            actual_sha = hashlib.sha256(raw).hexdigest()
            if rec.get("sha256") != actual_sha:
                errors.append(f"{label}: MANIFEST.json sha256 mismatch")
            if rec.get("bytes") != len(raw):
                errors.append(f"{label}: MANIFEST.json bytes mismatch ({rec.get('bytes')} != {len(raw)})")

    return errors


def _strip_comments_and_collect_strings(
    code: str,
    filename: str,
) -> Tuple[str, List[str]]:
    """Strip comments while preserving string literals; return (stripped_code, strings)."""
    is_python = filename.lower().endswith(".py")
    n = len(code)
    out: List[str] = []
    strings: List[str] = []
    i = 0

    while i < n:
        ch = code[i]
        nxt = code[i + 1] if i + 1 < n else ""

        if is_python:
            if ch in ("'", '"'):
                if code[i : i + 3] == ch * 3:
                    delim = ch * 3
                    start = i
                    i += 3
                    while i < n and code[i : i + 3] != delim:
                        if code[i] == "\\" and i + 1 < n:
                            i += 2
                        else:
                            i += 1
                    end = min(n, i + 3)
                    lit = code[start:end]
                    out.append(lit)
                    strings.append(lit[3:-3] if len(lit) >= 6 else "")
                    i = end
                    continue
                delim = ch
                start = i
                i += 1
                while i < n and code[i] != delim:
                    if code[i] == "\\" and i + 1 < n:
                        i += 2
                    elif code[i] == "\n":
                        break
                    else:
                        i += 1
                end = min(n, i + 1)
                lit = code[start:end]
                out.append(lit)
                inner_end = -1 if lit.endswith(delim) and len(lit) >= 2 else len(lit)
                strings.append(lit[1:inner_end])
                i = end
                continue
            if ch == "#":
                while i < n and code[i] != "\n":
                    i += 1
                continue
            out.append(ch)
            i += 1
            continue

        # JS / TS / WGSL / C-family / default lexer.
        if ch in ("'", '"', "`"):
            delim = ch
            start = i
            i += 1
            while i < n and code[i] != delim:
                if code[i] == "\\" and i + 1 < n:
                    i += 2
                elif delim != "`" and code[i] == "\n":
                    break
                else:
                    i += 1
            end = min(n, i + 1)
            lit = code[start:end]
            out.append(lit)
            inner_end = -1 if lit.endswith(delim) and len(lit) >= 2 else len(lit)
            strings.append(lit[1:inner_end])
            i = end
            continue
        if ch == "/" and nxt == "/":
            i += 2
            while i < n and code[i] != "\n":
                i += 1
            continue
        if ch == "/" and nxt == "*":
            i += 2
            while i + 1 < n and not (code[i] == "*" and code[i + 1] == "/"):
                if code[i] == "\n":
                    out.append("\n")
                i += 1
            i = min(n, i + 2)
            out.append(" ")
            continue

        out.append(ch)
        i += 1

    return "".join(out), strings


def _find_top_level_containers(
    text: str,
    start_offset: int = 0,
    end_offset: Optional[int] = None,
) -> List[Tuple[int, int, str]]:
    """Find outermost balanced [...] and {...} spans within text[start_offset:end_offset]."""
    limit = len(text) if end_offset is None else min(len(text), end_offset)
    containers: List[Tuple[int, int, str]] = []
    stack: List[Tuple[str, int]] = []
    i = start_offset

    while i < limit:
        ch = text[i]
        if ch in ("'", '"', "`"):
            delim = ch
            i += 1
            while i < limit and text[i] != delim:
                if text[i] == "\\" and i + 1 < limit:
                    i += 2
                else:
                    i += 1
            i += 1
            continue

        if ch in ("[", "{"):
            stack.append((ch, i))
        elif ch in ("]", "}") and stack:
            opener, start = stack[-1]
            expected = "]" if opener == "[" else "}"
            if ch == expected:
                stack.pop()
                if not stack:
                    containers.append((start, i + 1, opener))
        i += 1

    return containers


def _parse_direct_children(container_text: str) -> List[str]:
    """Split a balanced container body on top-level commas."""
    inner = container_text[1:-1]
    items: List[str] = []
    depth = 0
    start = 0
    i = 0
    n = len(inner)
    while i < n:
        ch = inner[i]
        if ch in ("'", '"', "`"):
            delim = ch
            i += 1
            while i < n and inner[i] != delim:
                if inner[i] == "\\" and i + 1 < n:
                    i += 2
                else:
                    i += 1
            i += 1
            continue
        if ch in ("[", "{", "("):
            depth += 1
        elif ch in ("]", "}", ")") and depth > 0:
            depth -= 1
        elif ch == "," and depth == 0:
            part = inner[start:i].strip()
            if part:
                items.append(part)
            start = i + 1
        i += 1
    tail = inner[start:].strip()
    if tail:
        items.append(tail)
    return items


def _analyze_numeric_container(
    container_text: str,
) -> Dict[str, Any]:
    """Inspect a [...] or {...} container for numeric/color density and geometry."""
    body = container_text[1:-1]
    is_code_block = False
    if container_text[0] == "{" and LOGIC_TOKEN_RE.search(body):
        is_code_block = True
    elif container_text[0] == "[" and re.search(r"\b(?:function|return|while|for)\b|=>", body):
        is_code_block = True

    if is_code_block:
        return {
            "is_data": False,
            "kind": "code",
            "number_count": 0,
            "max_row_len": 0,
            "rgb_triple_count": 0,
            "hex_color_count": 0,
            "all_in_0_255": False,
            "all_in_0_1": False,
        }

    # Check string-only hex color arrays first.
    children = _parse_direct_children(container_text)
    hex_count = 0
    str_count = 0
    rgb_triple_count = 0
    max_row_len = 0

    for item in children:
        if len(item) >= 2 and item[0] in ("'", '"') and item[-1] == item[0]:
            str_count += 1
            if SIMPLE_HEX_COLOR_RE.match(item[1:-1].strip()):
                hex_count += 1
        elif len(item) >= 2 and item[0] in ("[", "{", "(") and item[-1] in ("]", "}", ")"):
            sub_items = _parse_direct_children(item)
            if sub_items and all(NUMBER_LITERAL_RE.fullmatch(s) for s in sub_items):
                sub_len = len(sub_items)
                if sub_len > max_row_len:
                    max_row_len = sub_len
                if sub_len in (3, 4):
                    try:
                        vals = [float(int(s, 16)) if s.lower().startswith("0x") else float(s) for s in sub_items]
                    except ValueError:
                        vals = []
                    if vals and all(0.0 <= v <= 255.0 for v in vals):
                        rgb_triple_count += 1

    if hex_count >= 8 and hex_count >= str_count * 0.75:
        return {
            "is_data": True,
            "kind": "hex_array",
            "number_count": 0,
            "max_row_len": 0,
            "rgb_triple_count": 0,
            "hex_color_count": hex_count,
            "all_in_0_255": False,
            "all_in_0_1": False,
        }

    nums = NUMBER_LITERAL_RE.findall(body)
    num_count = len(nums)
    if num_count == 0:
        return {
            "is_data": False,
            "kind": "empty",
            "number_count": 0,
            "max_row_len": 0,
            "rgb_triple_count": 0,
            "hex_color_count": hex_count,
            "all_in_0_255": False,
            "all_in_0_1": False,
        }

    stripped_non_num = NUMBER_LITERAL_RE.sub("", body)
    residual = re.sub(r"[\s,\[\]{}()]+", "", stripped_non_num)
    has_struct_or_call = bool(re.search(r"[:=]|[A-Za-z_]{2,}", residual))
    num_bytes = sum(len(x) for x in nums)
    is_numeric_data = (
        num_count >= 8
        and not has_struct_or_call
        and len(residual) <= max(2, int(num_bytes * 0.15))
        and not any(kw in _split_ident_tokens(residual) for kw in CONTROL_KEYWORDS)
    )

    if max_row_len == 0 and is_numeric_data:
        max_row_len = num_count

    all_in_0_255 = False
    all_in_0_1 = False
    if is_numeric_data and num_count >= MIN_FLAT_RGB_NUMBERS:
        ok_255 = True
        ok_1 = True
        for raw_num in nums:
            try:
                fval = float(int(raw_num, 16)) if raw_num.lower().startswith("0x") else float(raw_num)
            except ValueError:
                ok_255 = False
                ok_1 = False
                break
            if not (0.0 <= fval <= 255.0):
                ok_255 = False
            if not (0.0 <= fval <= 1.0):
                ok_1 = False
            if not ok_255 and not ok_1:
                break
        all_in_0_255 = ok_255
        all_in_0_1 = ok_1

    return {
        "is_data": is_numeric_data or rgb_triple_count >= 8,
        "kind": "matrix" if rgb_triple_count >= 8 else "numeric_array",
        "number_count": num_count,
        "max_row_len": max_row_len,
        "rgb_triple_count": rgb_triple_count,
        "hex_color_count": hex_count,
        "all_in_0_255": all_in_0_255,
        "all_in_0_1": all_in_0_1,
    }


def _merge_spans(spans: List[Tuple[int, int]]) -> List[Tuple[int, int]]:
    if not spans:
        return []
    ordered = sorted(spans)
    merged: List[Tuple[int, int]] = [ordered[0]]
    for start, end in ordered[1:]:
        prev_start, prev_end = merged[-1]
        if start <= prev_end:
            merged[-1] = (prev_start, max(prev_end, end))
        else:
            merged.append((start, end))
    return merged


def _split_expressions_for_mlp(stripped: str, is_python: bool) -> List[str]:
    """Split code into logical expressions while joining parenthesized/continued lines."""
    chunks: List[str] = []
    buf: List[str] = []
    paren_depth = 0
    bracket_depth = 0
    i = 0
    n = len(stripped)

    while i < n:
        ch = stripped[i]
        if ch in ("'", '"', "`"):
            delim = ch
            buf.append(ch)
            i += 1
            while i < n and stripped[i] != delim:
                buf.append(stripped[i])
                if stripped[i] == "\\" and i + 1 < n:
                    i += 1
                    if i < n:
                        buf.append(stripped[i])
                i += 1
            if i < n:
                buf.append(stripped[i])
            i += 1
            continue

        if ch == "(":
            paren_depth += 1
        elif ch == ")" and paren_depth > 0:
            paren_depth -= 1
        elif ch == "[":
            bracket_depth += 1
        elif ch == "]" and bracket_depth > 0:
            bracket_depth -= 1

        if ch == ";" and paren_depth == 0 and bracket_depth == 0:
            expr = "".join(buf).strip()
            if expr:
                chunks.append(expr)
            buf = []
            i += 1
            continue

        if is_python and ch == "\n" and paren_depth == 0 and bracket_depth == 0:
            prev_non_ws = "".join(buf).rstrip()
            if prev_non_ws.endswith("\\"):
                buf.append(" ")
            else:
                if prev_non_ws:
                    chunks.append(prev_non_ws)
                buf = []
            i += 1
            continue

        buf.append(ch)
        i += 1

    tail = "".join(buf).strip()
    if tail:
        chunks.append(tail)
    return chunks


def _is_weight_identifier(ident: Optional[str]) -> bool:
    if not ident:
        return False
    tokens = _split_ident_tokens(ident)
    return any(tok in WEIGHT_NAME_TOKENS or WEIGHT_PREFIX_RE.match(tok) for tok in tokens)


def _extract_container_context(lookback: str) -> Tuple[Optional[str], str]:
    """Strip TypedArray/freeze/from wrappers before `[` and return (ident, stripped_lookback)."""
    cur = lookback
    for _ in range(4):
        wrapped = WRAPPER_CALL_RE.search(cur)
        if not wrapped:
            break
        cur = cur[: wrapped.start()]
    set_match = SET_CALL_IDENT_RE.search(cur)
    if set_match:
        return set_match.group(1), cur
    assign_match = ASSIGN_IDENT_RE.search(cur)
    return (assign_match.group(1) if assign_match else None), cur


def _is_color_identifier(ident: Optional[str]) -> bool:
    if not ident:
        return False
    tokens = _split_ident_tokens(ident)
    return any(tok in COLOR_NAME_TOKENS for tok in tokens)


def scan_artifact_source(code: str, filename: str = "<snippet>") -> Dict[str, Any]:
    """Static purity scanner for standalone code artifacts (JS/TS/Python/C/WGSL)."""
    if not isinstance(code, str):
        raise TypeError("code must be a string")

    is_python = filename.lower().endswith(".py")
    stripped, string_literals = _strip_comments_and_collect_strings(code, filename)
    total_bytes = len(stripped.encode("utf-8"))

    violations: List[Dict[str, str]] = []
    baked_spans: List[Tuple[int, int]] = []

    # 1. Binary weight file references in string literals.
    for lit in string_literals:
        weight_match = BINARY_WEIGHT_REF_RE.search(lit)
        if weight_match:
            violations.append(
                {
                    "code": "binary_weight_ref",
                    "message": "Reference to binary neural weight artifact is forbidden.",
                    "evidence": weight_match.group(0).strip()[:120],
                }
            )
            break

    # 2. Base64 / data:image/ raster smuggling.
    for match in DATA_IMAGE_RE.finditer(stripped):
        violations.append(
            {
                "code": "base64_raster",
                "message": "Embedded data:image/ raster literal is forbidden.",
                "evidence": match.group(0)[:120],
            }
        )
        # Also mark the enclosing string literal span as baked data.
        s_start = max(
            stripped.rfind("'", 0, match.start()),
            stripped.rfind('"', 0, match.start()),
            stripped.rfind("`", 0, match.start()),
        )
        if s_start >= 0:
            quote = stripped[s_start]
            s_end = stripped.find(quote, match.end())
            if s_end > s_start:
                baked_spans.append((s_start, s_end + 1))
        break

    # Long opaque base64 blobs count toward baked data bytes.
    for match in BASE64_LONG_STR_RE.finditer(stripped):
        baked_spans.append((match.start(), match.end()))

    # 3. Canvas putImageData pixel dumps.
    put_match = PUT_IMAGE_DATA_RE.search(stripped)
    if put_match:
        violations.append(
            {
                "code": "pixel_dump_put_image_data",
                "message": "putImageData() raw pixel dump is forbidden.",
                "evidence": put_match.group(0),
            }
        )

    # 4. Containers (iterative recursive descent into non-data blocks):
    #    measure baked data, dense weight arrays, and vertex RGB tables.
    pending: deque[Tuple[int, int, str, int]] = deque(
        (s, e, op, 0) for s, e, op in _find_top_level_containers(stripped)
    )
    max_container_depth = 64
    mlp_flagged = False
    rgb_flagged = False

    while pending:
        start, end, _opener, depth = pending.popleft()
        snippet = stripped[start:end]
        info = _analyze_numeric_container(snippet)
        if not info["is_data"]:
            if depth < max_container_depth and end - start > 2:
                children = _find_top_level_containers(stripped, start + 1, end - 1)
                for cs, ce, cop in reversed(children):
                    pending.appendleft((cs, ce, cop, depth + 1))
            continue
        baked_spans.append((start, end))

        lookback = stripped[max(0, start - 192) : start]
        ident, unwrapped_lookback = _extract_container_context(lookback)

        # Vertex RGB / color table >= 1024 entries.
        if not rgb_flagged:
            if info["hex_color_count"] >= MAX_VERTEX_RGB_ENTRIES:
                rgb_flagged = True
                violations.append(
                    {
                        "code": "baked_vertex_rgb_table",
                        "message": (
                            f"Baked hex color table has {info['hex_color_count']} entries "
                            f"(>= {MAX_VERTEX_RGB_ENTRIES})."
                        ),
                        "evidence": f"{ident or '<array>'}: {info['hex_color_count']} hex entries",
                    }
                )
            elif info["rgb_triple_count"] >= MAX_VERTEX_RGB_ENTRIES:
                rgb_flagged = True
                violations.append(
                    {
                        "code": "baked_vertex_rgb_table",
                        "message": (
                            f"Baked RGB/RGBA triple table has {info['rgb_triple_count']} entries "
                            f"(>= {MAX_VERTEX_RGB_ENTRIES})."
                        ),
                        "evidence": f"{ident or '<array>'}: {info['rgb_triple_count']} triples",
                    }
                )
            elif (
                info["number_count"] >= MIN_FLAT_RGB_NUMBERS
                and (info["all_in_0_255"] or info["all_in_0_1"])
                and _is_color_identifier(ident)
            ):
                rgb_flagged = True
                violations.append(
                    {
                        "code": "baked_vertex_rgb_table",
                        "message": (
                            f"Flat baked color array {ident!r} has {info['number_count']} values "
                            f"(>= {MIN_FLAT_RGB_NUMBERS})."
                        ),
                        "evidence": f"{ident}: {info['number_count']} values",
                    }
                )

        # Dense MLP / linear layer weight vector with fan-in > 32.
        if not mlp_flagged and info["max_row_len"] > MAX_UNROLLED_MLP_FAN_IN:
            is_dot_arg = DOT_CALL_RE.search(unwrapped_lookback) is not None
            is_dot_used = False
            if ident and not _is_weight_identifier(ident) and not is_dot_arg:
                dot_use_re = re.compile(
                    DOT_INDEX_USAGE_CACHE_TMPL.format(name=re.escape(ident))
                )
                is_dot_used = dot_use_re.search(stripped) is not None
            if _is_weight_identifier(ident) or is_dot_arg or is_dot_used:
                mlp_flagged = True
                violations.append(
                    {
                        "code": "unrolled_mlp_fan_in",
                        "message": (
                            f"Dense linear/MLP weight vector has fan-in {info['max_row_len']} "
                            f"(> {MAX_UNROLLED_MLP_FAN_IN})."
                        ),
                        "evidence": f"{ident or '<inline>'}: row_len={info['max_row_len']}",
                    }
                )

    # 5. Unrolled algebraic weighted-sum MLP expressions (fan-in > 32).
    if not mlp_flagged:
        for expr in _split_expressions_for_mlp(stripped, is_python):
            for chain_match in WEIGHTED_SUM_CHAIN_RE.finditer(expr):
                terms = WEIGHTED_TERM_RE.findall(chain_match.group(0))
                if len(terms) > MAX_UNROLLED_MLP_FAN_IN:
                    mlp_flagged = True
                    violations.append(
                        {
                            "code": "unrolled_mlp_fan_in",
                            "message": (
                                f"Unrolled weighted-sum expression has {len(terms)} terms "
                                f"(> {MAX_UNROLLED_MLP_FAN_IN})."
                            ),
                            "evidence": chain_match.group(0)[:120],
                        }
                    )
                    break
            if mlp_flagged:
                break

    merged_spans = _merge_spans(baked_spans)
    baked_data_bytes = sum(len(stripped[s:e].encode("utf-8")) for s, e in merged_spans)
    baked_data_bytes = min(total_bytes, baked_data_bytes)
    logic_bytes = max(0, total_bytes - baked_data_bytes)
    dlr_ratio = baked_data_bytes / float(max(1, total_bytes))

    # Dual-threshold anti-disguise classification.
    if violations:
        classification = "REJECTED"
        passed = False
    elif dlr_ratio <= TIER_A_DLR_LIMIT or baked_data_bytes <= TIER_A_BAKED_BYTES_LIMIT:
        classification = "tier-a-symbolic"
        passed = True
    elif (
        TIER_A_DLR_LIMIT < dlr_ratio <= TIER_B_DLR_LIMIT
        and baked_data_bytes > TIER_A_BAKED_BYTES_LIMIT
    ):
        classification = "tier-b-measured-prior"
        passed = True
    else:
        classification = "REJECTED"
        passed = False
        violations.append(
            {
                "code": "excessive_baked_data_ratio",
                "message": (
                    f"DLR {dlr_ratio:.4f} > {TIER_B_DLR_LIMIT:.2f} with "
                    f"baked_data_bytes={baked_data_bytes} > {TIER_A_BAKED_BYTES_LIMIT}."
                ),
                "evidence": f"dlr_ratio={dlr_ratio:.4f}, baked_data_bytes={baked_data_bytes}",
            }
        )

    return {
        "filename": filename,
        "passed": passed,
        "classification": classification,
        "logic_bytes": logic_bytes,
        "baked_data_bytes": baked_data_bytes,
        "total_bytes": total_bytes,
        "dlr_ratio": round(dlr_ratio, 6),
        "violations": violations,
    }


def _find_cycle_path(graph: Dict[str, str]) -> Optional[List[str]]:
    """Return a cycle path [a, b, ..., a] using 3-color DFS on id -> parent_id."""
    # state: 0=unvisited, 1=visiting, 2=done
    state: Dict[str, int] = {}

    for start in sorted(graph.keys()):
        if state.get(start, 0) != 0:
            continue
        node: Optional[str] = start
        path: List[str] = []
        path_pos: Dict[str, int] = {}
        while node is not None and node in graph:
            st = state.get(node, 0)
            if st == 2:
                break
            if st == 1:
                idx = path_pos.get(node)
                if idx is not None:
                    return path[idx:] + [node]
                break
            state[node] = 1
            path_pos[node] = len(path)
            path.append(node)
            nxt = graph.get(node)
            if nxt in graph:
                node = nxt
            else:
                node = None
        for visited in path:
            state[visited] = 2
    return None


def _check_dag_kahn(ids: Set[str], edges: Dict[str, str]) -> Tuple[bool, Optional[List[str]]]:
    """Validate acyclic graph via Kahn's algorithm; if cyclic, return exact cycle path."""
    in_degree: Dict[str, int] = {node_id: 0 for node_id in ids}
    adj: Dict[str, List[str]] = {node_id: [] for node_id in ids}
    for src, dst in edges.items():
        if src in ids and dst in ids:
            adj[src].append(dst)
            in_degree[dst] += 1

    queue: deque[str] = deque(sorted(n for n, deg in in_degree.items() if deg == 0))
    visited_count = 0
    while queue:
        curr = queue.popleft()
        visited_count += 1
        for nxt in adj[curr]:
            in_degree[nxt] -= 1
            if in_degree[nxt] == 0:
                queue.append(nxt)

    if visited_count == len(ids):
        return True, None
    return False, _find_cycle_path(edges)


def validate_catalog_entries(
    catalog: Any,
    repo_root: Optional[Path] = None,
    min_entries: Optional[int] = None,
    require_schema: bool = False,
) -> Dict[str, Any]:
    """Validate CodeModels v4 taxonomy, ledger, edit axes, compiled_by DAG, and SVG thumbs."""
    errors: List[str] = []
    warnings: List[str] = []

    result: Dict[str, Any] = {
        "ok": False,
        "entry_count": 0,
        "counts": {
            "pillars": {},
            "purity_tiers": {},
            "preview_kinds": {},
            "tiers": {},
        },
        "thumbnails_checked": 0,
        "dag_edges": 0,
        "errors": errors,
        "warnings": warnings,
    }

    if not isinstance(catalog, dict):
        errors.append("catalog: top-level value must be a JSON object")
        return result

    schema_val = catalog.get("schema")
    if require_schema or "schema" in catalog:
        if schema_val != EXPECTED_CATALOG_SCHEMA:
            errors.append(
                f"catalog.schema: expected {EXPECTED_CATALOG_SCHEMA!r}, got {schema_val!r}"
            )

    entries = catalog.get("entries")
    if not isinstance(entries, list):
        errors.append("catalog.entries: must be a JSON array")
        return result

    result["entry_count"] = len(entries)
    if min_entries is not None and len(entries) < min_entries:
        errors.append(f"catalog.entries: count {len(entries)} < min_entries {min_entries}")

    pillar_counts: Counter[str] = Counter()
    purity_counts: Counter[str] = Counter()
    preview_counts: Counter[str] = Counter()
    tier_counts: Counter[str] = Counter()
    entry_ids: Set[str] = set()
    compiled_by_raw: List[Tuple[str, str]] = []

    for idx, entry in enumerate(entries):
        prefix = f"entries[{idx}]"
        if not isinstance(entry, dict):
            errors.append(f"{prefix}: entry must be a JSON object")
            continue

        entry_id = entry.get("id")
        if not isinstance(entry_id, str) or not entry_id.strip():
            errors.append(f"{prefix}: missing valid string 'id'")
            continue
        prefix = f"entries[{idx}]({entry_id})"
        if entry_id in entry_ids:
            errors.append(f"{prefix}: duplicate entry id")
        else:
            entry_ids.add(entry_id)

        tier = entry.get("tier")
        if isinstance(tier, str):
            tier_counts[tier] += 1

        pillar = entry.get("pillar")
        if pillar not in VALID_PILLARS:
            errors.append(
                f"{prefix}.pillar: expected one of {VALID_PILLARS}, got {pillar!r}"
            )
        else:
            pillar_counts[pillar] += 1

        purity_tier = entry.get("purity_tier")
        if purity_tier not in VALID_PURITY_TIERS:
            errors.append(
                f"{prefix}.purity_tier: expected one of {VALID_PURITY_TIERS}, got {purity_tier!r}"
            )
        else:
            purity_counts[purity_tier] += 1

        # Collect compiled_by edge if present and non-null.
        if "compiled_by" in entry and entry["compiled_by"] is not None:
            cb = entry["compiled_by"]
            if not isinstance(cb, str) or not cb.strip():
                errors.append(f"{prefix}.compiled_by: must be a non-empty string when present")
            else:
                compiled_by_raw.append((entry_id, cb.strip()))

        # Validate ledger block.
        ledger = entry.get("ledger")
        if not isinstance(ledger, dict):
            errors.append(f"{prefix}.ledger: required object is missing or invalid")
        else:
            for key in REQUIRED_LEDGER_KEYS:
                if key not in ledger:
                    errors.append(f"{prefix}.ledger: missing required key {key!r}")

            compile_origin = ledger.get("compile_origin")
            if "compile_origin" in ledger and (
                not isinstance(compile_origin, str) or not compile_origin.strip()
            ):
                errors.append(f"{prefix}.ledger.compile_origin: must be a non-empty string")

            compile_badge = ledger.get("compile_badge")
            if "compile_badge" in ledger:
                if not isinstance(compile_badge, str) or not compile_badge.strip():
                    errors.append(f"{prefix}.ledger.compile_badge: must be a non-empty string")
                elif len(compile_badge) >= MAX_COMPILE_BADGE_LEN_EXCLUSIVE:
                    errors.append(
                        f"{prefix}.ledger.compile_badge: length {len(compile_badge)} "
                        f">= {MAX_COMPILE_BADGE_LEN_EXCLUSIVE} ({compile_badge!r})"
                    )

            runtime_label = ledger.get("runtime_label")
            if "runtime_label" in ledger:
                if not isinstance(runtime_label, str) or not runtime_label.strip():
                    errors.append(f"{prefix}.ledger.runtime_label: must be a non-empty string")
                elif len(runtime_label) >= MAX_RUNTIME_LABEL_LEN_EXCLUSIVE:
                    errors.append(
                        f"{prefix}.ledger.runtime_label: length {len(runtime_label)} "
                        f">= {MAX_RUNTIME_LABEL_LEN_EXCLUSIVE} ({runtime_label!r})"
                    )

            dlr_ratio = ledger.get("dlr_ratio")
            if "dlr_ratio" in ledger:
                if _is_number(dlr_ratio):
                    dlr_f = float(dlr_ratio)
                    if dlr_f < 0.0 or dlr_f > 1.0:
                        errors.append(
                            f"{prefix}.ledger.dlr_ratio: numeric value {dlr_f} outside [0, 1]"
                        )
                    elif purity_tier == "tier-b-measured-prior" and dlr_f > TIER_B_DLR_LIMIT:
                        warnings.append(
                            f"{prefix}.ledger.dlr_ratio: disclosed ratio {dlr_f} > "
                            f"{TIER_B_DLR_LIMIT:.2f} (verify tier-b honesty note)"
                        )
                elif isinstance(dlr_ratio, str):
                    if dlr_ratio.strip().lower() not in ("unmeasured", "n/a", "unknown"):
                        errors.append(
                            f"{prefix}.ledger.dlr_ratio: unexpected string {dlr_ratio!r}"
                        )
                else:
                    errors.append(
                        f"{prefix}.ledger.dlr_ratio: expected float in [0,1] or 'unmeasured', "
                        f"got {dlr_ratio!r}"
                    )

            prior_schema = ledger.get("prior_schema")
            if "prior_schema" in ledger and not isinstance(prior_schema, str):
                errors.append(f"{prefix}.ledger.prior_schema: must be a string")

            audit_ref = ledger.get("audit_ref")
            if "audit_ref" in ledger and (
                not isinstance(audit_ref, str) or not audit_ref.strip()
            ):
                errors.append(f"{prefix}.ledger.audit_ref: must be a non-empty string")

            # Cross-field byte/DLR consistency check when numeric fields are disclosed.
            runtime_bytes = ledger.get("runtime_bytes")
            baked_data_bytes = ledger.get("baked_data_bytes")
            if _is_number(runtime_bytes) and float(runtime_bytes) < 0.0:
                errors.append(
                    f"{prefix}.ledger.runtime_bytes: must be >= 0, got {runtime_bytes!r}"
                )
            if _is_number(baked_data_bytes) and float(baked_data_bytes) < 0.0:
                errors.append(
                    f"{prefix}.ledger.baked_data_bytes: must be >= 0, got {baked_data_bytes!r}"
                )
            if _is_number(runtime_bytes) and _is_number(baked_data_bytes):
                rt_b = float(runtime_bytes)
                bk_b = float(baked_data_bytes)
                if bk_b > rt_b:
                    errors.append(
                        f"{prefix}.ledger.baked_data_bytes: {baked_data_bytes} > "
                        f"runtime_bytes {runtime_bytes}"
                    )
                elif rt_b > 0.0 and _is_number(dlr_ratio):
                    expected_dlr = bk_b / rt_b
                    if abs(float(dlr_ratio) - expected_dlr) > DLR_CONSISTENCY_TOLERANCE:
                        errors.append(
                            f"{prefix}.ledger.dlr_ratio: {float(dlr_ratio):.4f} deviates from "
                            f"baked_data_bytes/runtime_bytes ({expected_dlr:.4f}) by > "
                            f"{DLR_CONSISTENCY_TOLERANCE:.2f}"
                        )

            # Strict tier-b and code-asset semantic edit axes rules.
            requires_axes = purity_tier == "tier-b-measured-prior" or pillar == "code-asset"
            if purity_tier == "tier-b-measured-prior":
                if not isinstance(prior_schema, str) or not prior_schema.strip():
                    errors.append(
                        f"{prefix}.ledger.prior_schema: tier-b-measured-prior requires non-empty prior_schema"
                    )
                if not isinstance(compile_origin, str) or not compile_origin.strip():
                    errors.append(
                        f"{prefix}.ledger.compile_origin: tier-b-measured-prior requires non-empty compile_origin"
                    )

            if requires_axes:
                raw_axes = ledger.get("intrinsic_edit_axes")
                if not isinstance(raw_axes, list):
                    errors.append(
                        f"{prefix}.ledger.intrinsic_edit_axes: required list (>=2 non-camera semantic axes) "
                        f"for pillar={pillar!r} / purity_tier={purity_tier!r}"
                    )
                else:
                    semantic_axes: List[str] = []
                    seen_axes: Set[str] = set()
                    camera_axes: List[str] = []
                    for axis in raw_axes:
                        if not isinstance(axis, str) or not axis.strip():
                            errors.append(
                                f"{prefix}.ledger.intrinsic_edit_axes: axis must be non-empty string, got {axis!r}"
                            )
                            continue
                        clean_axis = axis.strip()
                        if is_camera_only_axis(clean_axis):
                            camera_axes.append(clean_axis)
                        else:
                            norm = clean_axis.lower()
                            if norm not in seen_axes:
                                seen_axes.add(norm)
                                semantic_axes.append(clean_axis)
                    if camera_axes:
                        errors.append(
                            f"{prefix}.ledger.intrinsic_edit_axes: camera-only axes rejected: {camera_axes}"
                        )
                    if len(semantic_axes) < 2:
                        errors.append(
                            f"{prefix}.ledger.intrinsic_edit_axes: need >= 2 distinct non-camera axes, "
                            f"found {len(semantic_axes)} ({semantic_axes})"
                        )

        # Validate preview block.
        preview = entry.get("preview")
        if not isinstance(preview, dict):
            errors.append(f"{prefix}.preview: required object is missing or invalid")
        else:
            kind = preview.get("kind")
            if kind not in VALID_PREVIEW_KINDS:
                errors.append(
                    f"{prefix}.preview.kind: expected one of {VALID_PREVIEW_KINDS}, got {kind!r}"
                )
            else:
                preview_counts[kind] += 1
                if kind == "thumb":
                    src = preview.get("src")
                    if not isinstance(src, str) or not src.startswith("./assets/thumbs/"):
                        errors.append(
                            f"{prefix}.preview.src: thumb src must start with './assets/thumbs/', got {src!r}"
                        )
                    elif ".." in src or not (src.endswith(".svg") or src.endswith(".webp")):
                        errors.append(
                            f"{prefix}.preview.src: thumb src must be a safe local .svg or .webp path, got {src!r}"
                        )
                    elif repo_root is not None:
                        docs_dir = (repo_root / "docs").resolve()
                        thumbs_dir = (docs_dir / "assets" / "thumbs").resolve()
                        thumb_path = (docs_dir / src[2:]).resolve()
                        try:
                            thumb_path.relative_to(thumbs_dir)
                        except ValueError:
                            errors.append(
                                f"{prefix}.preview.src: path escapes docs/assets/thumbs/: {src!r}"
                            )
                        else:
                            result["thumbnails_checked"] += 1
                            if src.endswith(".svg"):
                                thumb_errs = validate_svg_thumbnail(
                                    thumb_path,
                                    display_label=f"{prefix}.preview({src})",
                                )
                                errors.extend(thumb_errs)
                            else:
                                manifest_items, m_errs = _load_thumb_manifest(thumbs_dir)
                                for me in m_errs:
                                    if me not in errors:
                                        errors.append(me)
                                thumb_errs = validate_webp_thumbnail(
                                    thumb_path,
                                    manifest_items=manifest_items,
                                    display_label=f"{prefix}.preview({src})",
                                )
                                errors.extend(thumb_errs)

    # Validate compiled_by DAG (existence, no self-loop, no cycles).
    dag_edges: Dict[str, str] = {}
    for src_id, dst_id in compiled_by_raw:
        if src_id == dst_id:
            errors.append(f"compiled_by: self-loop on {src_id!r}")
            continue
        if dst_id not in entry_ids:
            errors.append(
                f"compiled_by: dangling reference {src_id!r} -> {dst_id!r} (target ID not found)"
            )
            continue
        dag_edges[src_id] = dst_id

    result["dag_edges"] = len(dag_edges)
    is_acyclic, cycle_path = _check_dag_kahn(entry_ids, dag_edges)
    if not is_acyclic:
        cycle_text = " -> ".join(cycle_path) if cycle_path else "<unknown>"
        errors.append(f"compiled_by: cycle detected: {cycle_text}")

    result["counts"] = {
        "pillars": dict(sorted(pillar_counts.items())),
        "purity_tiers": dict(sorted(purity_counts.items())),
        "preview_kinds": dict(sorted(preview_counts.items())),
        "tiers": dict(sorted(tier_counts.items())),
    }
    result["ok"] = len(errors) == 0
    return result


def audit_repo(repo_root: Path, min_entries: int = 43) -> Dict[str, Any]:
    """Audit repository catalog purity, SVG thumbnails, parity, and artifact_sources."""
    root = Path(repo_root).resolve()
    catalog_path = root / "data" / "catalog.json"
    docs_catalog_path = root / "docs" / "data" / "catalog.json"
    sources_path = root / "docs" / "data" / "artifact_sources.json"

    errors: List[str] = []
    warnings: List[str] = []

    if not catalog_path.is_file():
        return {
            "ok": False,
            "entry_count": 0,
            "counts": {"pillars": {}, "purity_tiers": {}, "preview_kinds": {}, "tiers": {}},
            "thumbnails_checked": 0,
            "dag_edges": 0,
            "artifact_sources_checked": 0,
            "artifact_sources": [],
            "errors": [f"Missing catalog file: {catalog_path.name}"],
            "warnings": [],
        }

    try:
        catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return {
            "ok": False,
            "entry_count": 0,
            "counts": {"pillars": {}, "purity_tiers": {}, "preview_kinds": {}, "tiers": {}},
            "thumbnails_checked": 0,
            "dag_edges": 0,
            "artifact_sources_checked": 0,
            "artifact_sources": [],
            "errors": [f"Failed to parse data/catalog.json: {exc}"],
            "warnings": [],
        }

    report = validate_catalog_entries(
        catalog, repo_root=root, min_entries=min_entries, require_schema=True
    )
    errors.extend(report["errors"])
    warnings.extend(report["warnings"])

    # Detect orphan unreferenced files inside docs/assets/thumbs/.
    orphan_thumbs: List[str] = []
    thumbs_dir = (root / "docs" / "assets" / "thumbs").resolve()
    if thumbs_dir.is_dir():
        referenced_thumbs: Set[Path] = set()
        entries_list = catalog.get("entries", []) if isinstance(catalog, dict) else []
        for entry in entries_list:
            if not isinstance(entry, dict):
                continue
            preview = entry.get("preview")
            if not isinstance(preview, dict) or preview.get("kind") != "thumb":
                continue
            src = preview.get("src")
            if isinstance(src, str) and src.startswith("./assets/thumbs/") and ".." not in src:
                referenced_thumbs.add(((root / "docs").resolve() / src[2:]).resolve())
        total_thumb_bytes = 0
        for candidate in sorted(thumbs_dir.rglob("*")):
            if not candidate.is_file():
                continue
            resolved_cand = candidate.resolve()
            if resolved_cand.name == "MANIFEST.json" and resolved_cand.parent == thumbs_dir:
                continue
            total_thumb_bytes += resolved_cand.stat().st_size
            if resolved_cand not in referenced_thumbs:
                rel_name = str(resolved_cand.relative_to(thumbs_dir))
                orphan_thumbs.append(rel_name)
                errors.append(
                    f"thumbnails: orphan unreferenced file in docs/assets/thumbs/: {rel_name}"
                )
        if total_thumb_bytes > MAX_THUMBS_TOTAL_BYTES:
            errors.append(
                f"thumbnails: total directory bytes {total_thumb_bytes} > limit {MAX_THUMBS_TOTAL_BYTES} (1.5 MB)"
            )
    report["orphan_thumbnails"] = orphan_thumbs

    # Verify data/catalog.json == docs/data/catalog.json when exported copy exists.
    if docs_catalog_path.is_file():
        try:
            docs_catalog = json.loads(docs_catalog_path.read_text(encoding="utf-8"))
            if docs_catalog != catalog:
                errors.append("parity: docs/data/catalog.json differs from data/catalog.json")
        except (OSError, json.JSONDecodeError) as exc:
            errors.append(f"parity: failed to parse docs/data/catalog.json: {exc}")

    # Run static purity scan on bundled artifact source excerpts if present.
    source_results: List[Dict[str, Any]] = []
    if sources_path.is_file():
        try:
            sources_obj = json.loads(sources_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            errors.append(f"artifact_sources: failed to parse docs/data/artifact_sources.json: {exc}")
        else:
            artifacts_map = sources_obj.get("artifacts", {}) if isinstance(sources_obj, dict) else {}
            if not isinstance(artifacts_map, dict):
                errors.append("artifact_sources: 'artifacts' must be a JSON object")
            else:
                for art_id, art_meta in sorted(artifacts_map.items()):
                    if not isinstance(art_meta, dict):
                        errors.append(f"artifact_sources[{art_id}]: expected object")
                        continue
                    code_text = art_meta.get("source", "")
                    art_path = str(art_meta.get("path", f"{art_id}.txt"))
                    if not isinstance(code_text, str) or not code_text.strip():
                        errors.append(f"artifact_sources[{art_id}]: empty source excerpt")
                        continue
                    scan = scan_artifact_source(code_text, filename=art_path)
                    source_results.append({"id": art_id, **scan})
                    if not scan["passed"]:
                        msgs = "; ".join(v["code"] for v in scan["violations"])
                        errors.append(
                            f"artifact_sources[{art_id}]: failed static purity scan ({msgs})"
                        )

    report["artifact_sources_checked"] = len(source_results)
    report["artifact_sources"] = source_results
    report["errors"] = errors
    report["warnings"] = warnings
    report["ok"] = len(errors) == 0
    return report


def print_human_report(report: Dict[str, Any]) -> None:
    status = "PASS" if report["ok"] else "FAIL"
    counts = report.get("counts", {})
    print(f"CodeModels v4 Purity Gate: {status}")
    print(f"  entries: {report.get('entry_count', 0)}")
    print(f"  tiers: {counts.get('tiers', {})}")
    print(f"  pillars: {counts.get('pillars', {})}")
    print(f"  purity_tiers: {counts.get('purity_tiers', {})}")
    print(f"  preview_kinds: {counts.get('preview_kinds', {})}")
    print(
        f"  thumbnails_checked: {report.get('thumbnails_checked', 0)} | "
        f"dag_edges: {report.get('dag_edges', 0)} | "
        f"artifact_sources_checked: {report.get('artifact_sources_checked', 0)}"
    )
    warnings = report.get("warnings", [])
    if warnings:
        print(f"Warnings ({len(warnings)}):")
        for msg in warnings:
            print(f"  - {msg}")
    errors = report.get("errors", [])
    if errors:
        print(f"Errors ({len(errors)}):")
        for msg in errors:
            print(f"  - {msg}")


def parse_args(argv: Optional[Sequence[str]] = None) -> argparse.Namespace:
    default_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(
        description="Audit CodeModels v4 taxonomy, purity ledger, compiled_by DAG, and SVG thumbnails."
    )
    parser.add_argument(
        "--repo-root",
        type=Path,
        default=default_root,
        help="Repository root directory (defaults to parent of scripts/).",
    )
    parser.add_argument(
        "--min-entries",
        type=int,
        default=43,
        help="Minimum required catalog entries (default: 43).",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Emit machine-readable JSON report to stdout.",
    )
    return parser.parse_args(argv)


def main(argv: Optional[Sequence[str]] = None) -> int:
    args = parse_args(argv)
    report = audit_repo(args.repo_root, min_entries=args.min_entries)
    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print_human_report(report)
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
