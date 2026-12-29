from __future__ import annotations

import json
import math
import os
import re
from pathlib import Path
from typing import Any

_SKIP_DIRS = frozenset(
    {
        ".git",
        "__pycache__",
        ".pytest_cache",
        "node_modules",
        ".venv",
        ".mypy_cache",
        ".ruff_cache",
    }
)
_MAX_SCAN_BYTES = 2 * 1024 * 1024
_SLASH = chr(47)
_FORBIDDEN_PATH_TOKENS: tuple[str, ...] = (
    _SLASH + "Users" + _SLASH,
    _SLASH + "Volumes" + _SLASH,
)

_DISQUALIFIED_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["schema", "is_mock", "generated_at", "items"],
    "properties": {
        "schema": {"const": "zerotokenhub.disqualified.v1"},
        "is_mock": {"type": "boolean"},
        "generated_at": {"type": "string", "minLength": 10},
        "items": {
            "type": "array",
            "minItems": 1,
            "items": {
                "type": "object",
                "required": ["id", "category", "examples", "reason_en", "reason_zh"],
                "properties": {
                    "id": {"type": "string", "minLength": 1},
                    "category": {"type": "string", "minLength": 1},
                    "examples": {"type": "string", "minLength": 1},
                    "reason_en": {"type": "string", "minLength": 1},
                    "reason_zh": {"type": "string", "minLength": 1},
                },
            },
        },
    },
}

_DATASET_SPECS: tuple[tuple[str, tuple[str, ...], tuple[str, ...]], ...] = (
    ("catalog", ("data", "catalog.json"), ("contracts", "mock_catalog.json")),
    ("disqualified", ("data", "disqualified.json"), ("contracts", "mock_disqualified.json")),
    (
        "receipt",
        ("benchmarks", "results", "m1max_receipt.json"),
        ("contracts", "mock_receipt.json"),
    ),
)


def _is_bool(value: Any) -> bool:
    return isinstance(value, bool)


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _is_number(value: Any) -> bool:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    return math.isfinite(float(value))


def _matches_type(value: Any, expected: str) -> bool:
    if expected == "object":
        return isinstance(value, dict)
    if expected == "array":
        return isinstance(value, list)
    if expected == "string":
        return isinstance(value, str)
    if expected == "integer":
        return _is_int(value)
    if expected == "number":
        return _is_number(value)
    if expected == "boolean":
        return _is_bool(value)
    if expected == "null":
        return value is None
    return False


def _json_equal(left: Any, right: Any) -> bool:
    if isinstance(left, bool) or isinstance(right, bool):
        return type(left) is type(right) and left == right
    if isinstance(left, (int, float)) and isinstance(right, (int, float)):
        return math.isfinite(float(left)) and math.isfinite(float(right)) and left == right
    if isinstance(left, list) and isinstance(right, list):
        return len(left) == len(right) and all(_json_equal(a, b) for a, b in zip(left, right))
    if isinstance(left, dict) and isinstance(right, dict):
        if set(left.keys()) != set(right.keys()):
            return False
        return all(_json_equal(left[k], right[k]) for k in left)
    return type(left) is type(right) and left == right


def validate_json_schema(instance: Any, schema: dict[str, Any], path: str = "$") -> list[str]:
    """Validate an instance against the pure-stdlib JSON Schema subset."""
    errors: list[str] = []

    if "const" in schema:
        if not _json_equal(instance, schema["const"]):
            errors.append(f"{path}: expected const {schema['const']!r}, got {instance!r}")

    if "enum" in schema:
        allowed = schema["enum"]
        if not any(_json_equal(instance, opt) for opt in allowed):
            errors.append(f"{path}: value {instance!r} is not in enum {allowed!r}")

    if "type" in schema:
        raw_type = schema["type"]
        types = [raw_type] if isinstance(raw_type, str) else list(raw_type)
        if not any(_matches_type(instance, t) for t in types):
            expected_desc = "|".join(types)
            errors.append(f"{path}: expected type {expected_desc}, got {type(instance).__name__}")
            return errors

    if isinstance(instance, dict):
        required = schema.get("required")
        if isinstance(required, list):
            for key in required:
                if key not in instance:
                    errors.append(f"{path}.{key}: missing required property")
        properties = schema.get("properties")
        if isinstance(properties, dict):
            for key, subschema in properties.items():
                if key in instance and isinstance(subschema, dict):
                    errors.extend(validate_json_schema(instance[key], subschema, f"{path}.{key}"))

    if isinstance(instance, list):
        min_items = schema.get("minItems")
        if _is_int(min_items) and len(instance) < min_items:
            errors.append(f"{path}: array length {len(instance)} < minItems {min_items}")
        item_schema = schema.get("items")
        if isinstance(item_schema, dict):
            for idx, item in enumerate(instance):
                errors.extend(validate_json_schema(item, item_schema, f"{path}[{idx}]"))

    if isinstance(instance, str):
        min_len = schema.get("minLength")
        if _is_int(min_len) and len(instance) < min_len:
            errors.append(f"{path}: string length {len(instance)} < minLength {min_len}")
        pattern = schema.get("pattern")
        if isinstance(pattern, str) and re.search(pattern, instance) is None:
            errors.append(f"{path}: string {instance!r} does not match pattern {pattern!r}")

    if _is_number(instance):
        minimum = schema.get("minimum")
        if _is_number(minimum) and float(instance) < float(minimum):
            errors.append(f"{path}: value {instance!r} < minimum {minimum!r}")
        maximum = schema.get("maximum")
        if _is_number(maximum) and float(instance) > float(maximum):
            errors.append(f"{path}: value {instance!r} > maximum {maximum!r}")

    return errors


def _load_json_file(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def scan_private_paths(repo_root: Path | str) -> list[dict[str, Any]]:
    """Scan UTF-8 text files under repo_root for forbidden absolute path prefixes."""
    root = Path(repo_root).resolve()
    hits: list[dict[str, Any]] = []
    if not root.exists():
        return hits

    for dirpath, dirnames, filenames in os.walk(str(root), followlinks=False):
        dirnames[:] = sorted(d for d in dirnames if d not in _SKIP_DIRS)
        current_dir = Path(dirpath)
        for filename in sorted(filenames):
            fpath = current_dir / filename
            if fpath.is_symlink() or not fpath.is_file():
                continue
            try:
                size = fpath.stat().st_size
            except OSError:
                continue
            if size > _MAX_SCAN_BYTES:
                continue
            try:
                raw = fpath.read_bytes()
            except OSError:
                continue
            if b"\x00" in raw:
                continue
            try:
                text = raw.decode("utf-8")
            except UnicodeDecodeError:
                continue
            rel_path = fpath.relative_to(root).as_posix()
            for lineno, line in enumerate(text.splitlines(), start=1):
                for token in _FORBIDDEN_PATH_TOKENS:
                    if token in line:
                        hits.append(
                            {
                                "file": rel_path,
                                "line": lineno,
                                "pattern": token,
                            }
                        )
    return hits


def _load_dataset(
    root: Path,
    name: str,
    primary_parts: tuple[str, ...],
    fallback_parts: tuple[str, ...],
    *,
    allow_mock: bool,
    errors: list[str],
    warnings: list[str],
) -> tuple[Any | None, str]:
    primary = root.joinpath(*primary_parts)
    fallback = root.joinpath(*fallback_parts)
    if primary.is_file():
        source = "primary"
        target = primary
    elif allow_mock and fallback.is_file():
        source = "mock_fallback"
        target = fallback
        warnings.append(f"{name}: primary missing, fell back to {fallback.relative_to(root).as_posix()}")
    else:
        errors.append(f"{name}: missing required file {primary.relative_to(root).as_posix()}")
        return None, "missing"

    try:
        data = _load_json_file(target)
    except (OSError, json.JSONDecodeError, UnicodeDecodeError) as exc:
        errors.append(f"{name}: failed to parse {target.relative_to(root).as_posix()}: {exc}")
        return None, source

    if not isinstance(data, dict):
        errors.append(f"{name}: expected top-level JSON object in {target.relative_to(root).as_posix()}")
        return None, source

    if data.get("is_mock") is True:
        if not allow_mock:
            errors.append(f"{name}: is_mock=true is rejected without --allow-mock")
        else:
            warnings.append(f"{name}: using mock data (is_mock=true)")

    return data, source


def validate_repo(repo_root: Path | str, *, allow_mock: bool = False) -> dict[str, Any]:
    """Validate repository schemas, mock policy, RSS calibration, and private path hygiene."""
    root = Path(repo_root).resolve()
    errors: list[str] = []
    warnings: list[str] = []
    sources: dict[str, str] = {}

    catalog_schema_path = root / "contracts" / "catalog.schema.json"
    benchmark_schema_path = root / "contracts" / "benchmark.schema.json"
    catalog_schema: dict[str, Any] | None = None
    benchmark_schema: dict[str, Any] | None = None

    for label, spath in (
        ("catalog.schema.json", catalog_schema_path),
        ("benchmark.schema.json", benchmark_schema_path),
    ):
        if not spath.is_file():
            errors.append(f"contracts/{label}: missing schema file")
            continue
        try:
            loaded = _load_json_file(spath)
        except (OSError, json.JSONDecodeError, UnicodeDecodeError) as exc:
            errors.append(f"contracts/{label}: failed to parse schema: {exc}")
            continue
        if not isinstance(loaded, dict):
            errors.append(f"contracts/{label}: schema root must be a JSON object")
            continue
        if label == "catalog.schema.json":
            catalog_schema = loaded
        else:
            benchmark_schema = loaded

    docs: dict[str, Any | None] = {}
    for name, primary_parts, fallback_parts in _DATASET_SPECS:
        data, src = _load_dataset(
            root,
            name,
            primary_parts,
            fallback_parts,
            allow_mock=allow_mock,
            errors=errors,
            warnings=warnings,
        )
        docs[name] = data
        sources[name] = src

    catalog = docs.get("catalog")
    if isinstance(catalog, dict) and catalog_schema is not None:
        errors.extend(validate_json_schema(catalog, catalog_schema, "catalog"))
        entries = catalog.get("entries")
        if isinstance(entries, list):
            total_entries = catalog.get("total_entries")
            if not _is_int(total_entries) or total_entries != len(entries):
                errors.append(
                    f"catalog.total_entries: expected {len(entries)}, got {total_entries!r}"
                )
            seen_ids: set[str] = set()
            for idx, entry in enumerate(entries):
                if isinstance(entry, dict) and isinstance(entry.get("id"), str):
                    entry_id = entry["id"]
                    if entry_id in seen_ids:
                        errors.append(f"catalog.entries[{idx}].id: duplicate id {entry_id!r}")
                    seen_ids.add(entry_id)

    disqualified = docs.get("disqualified")
    if isinstance(disqualified, dict):
        errors.extend(validate_json_schema(disqualified, _DISQUALIFIED_SCHEMA, "disqualified"))
        items = disqualified.get("items")
        if isinstance(items, list):
            seen_disq: set[str] = set()
            for idx, item in enumerate(items):
                if isinstance(item, dict) and isinstance(item.get("id"), str):
                    item_id = item["id"]
                    if item_id in seen_disq:
                        errors.append(f"disqualified.items[{idx}].id: duplicate id {item_id!r}")
                    seen_disq.add(item_id)

    receipt = docs.get("receipt")
    if isinstance(receipt, dict) and benchmark_schema is not None:
        errors.extend(validate_json_schema(receipt, benchmark_schema, "receipt"))
        rss_cal = receipt.get("rss_calibration")
        if isinstance(rss_cal, dict):
            rel_err = rss_cal.get("relative_error_pct")
            if not _is_number(rel_err):
                errors.append("receipt.rss_calibration.relative_error_pct: must be a finite number")
            elif float(rel_err) > 10.0:
                errors.append(
                    f"receipt.rss_calibration.relative_error_pct: {rel_err!r} exceeds 10.0%"
                )
            if rss_cal.get("passed") is not True:
                errors.append("receipt.rss_calibration.passed: must be true")
        else:
            errors.append("receipt.rss_calibration: missing or invalid object")

    private_hits = scan_private_paths(root)
    for hit in private_hits:
        errors.append(
            f"private_path: {hit['file']}:{hit['line']} contains forbidden path prefix {hit['pattern']!r}"
        )

    return {
        "passed": len(errors) == 0,
        "allow_mock": bool(allow_mock),
        "sources": sources,
        "errors": errors,
        "warnings": warnings,
        "private_path_hits": private_hits,
    }
