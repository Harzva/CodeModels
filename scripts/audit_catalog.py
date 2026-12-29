#!/usr/bin/env python3
"""Standalone CodeModels catalog, disqualified-list, hygiene, and live URL auditor.

Uses only the Python 3.9+ standard library. Resolves paths relative to this script
(or --repo-root) with zero hardcoded machine-specific paths.
"""

from __future__ import annotations

import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
import datetime as dt
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from typing import Any, Dict, List, Optional, Sequence, Tuple
import urllib.error
import urllib.parse
import urllib.request


# Build forbidden patterns without literal private path prefixes or key headers.
FORBIDDEN_PATH_PATTERNS: Tuple[Tuple[str, re.Pattern[str]], ...] = (
    ("private-path-users", re.compile("/" + "Users" + "/")),
    ("private-path-volumes", re.compile("/" + "Volumes" + "/")),
)
FORBIDDEN_SECRET_PATTERNS: Tuple[Tuple[str, re.Pattern[str]], ...] = (
    ("github-classic-token", re.compile("gh" + "p_[A-Za-z0-9]{10,}")),
    ("github-fine-grained-token", re.compile("github_" + "pat_[A-Za-z0-9_]{10,}")),
    ("sk-api-key", re.compile(r"(?<![A-Za-z0-9])" + "sk" + r"-[A-Za-z0-9_-]{16,}")),
)
FORBIDDEN_PATTERNS: Tuple[Tuple[str, re.Pattern[str]], ...] = (
    FORBIDDEN_PATH_PATTERNS + FORBIDDEN_SECRET_PATTERNS
)

SKIP_DIRS = {".git", "__pycache__", "node_modules", ".venv", "venv"}
BINARY_EXTENSIONS = {
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".ico",
    ".pdf",
    ".zip",
    ".tar",
    ".gz",
    ".bz2",
    ".xz",
    ".mp4",
    ".mov",
    ".wav",
    ".mp3",
    ".woff",
    ".woff2",
    ".ttf",
    ".otf",
    ".pyc",
    ".pyo",
    ".so",
    ".dylib",
    ".npz",
    ".npy",
    ".bin",
}
DISQUALIFIED_REQUIRED_KEYS = ("id", "category", "examples", "reason_en", "reason_zh")
ENTRYPOINT_RE = re.compile(
    r"^https://github\.com/([^/]+/[^/]+)/(blob|tree)/([^/]+)/(.+)$"
)
ISO_DATE_PREFIX_RE = re.compile(r"^\d{4}-\d{2}-\d{2}")
USER_AGENT = "CodeModels-Audit/1.0 (+https://github.com/Harzva/CodeModels)"


def is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def load_json(path: Path) -> Tuple[Optional[Any], Optional[str]]:
    if not path.is_file():
        return None, f"Missing required file: {path}"
    try:
        with path.open("r", encoding="utf-8") as fh:
            return json.load(fh), None
    except json.JSONDecodeError as exc:
        return None, f"Invalid JSON in {path}: {exc}"
    except OSError as exc:
        return None, f"Failed to read {path}: {exc}"


def check_iso_date(value: str) -> bool:
    match = ISO_DATE_PREFIX_RE.match(value)
    if not match:
        return False
    try:
        dt.date.fromisoformat(match.group(0))
        return True
    except ValueError:
        return False


def validate_field_against_rule(
    label: str,
    value: Any,
    rule: Dict[str, Any],
    errors: List[str],
) -> None:
    if "const" in rule:
        expected = rule["const"]
        if type(value) is not type(expected) or value != expected:
            errors.append(f"{label}: expected const {expected!r}, got {value!r}")
        return

    if "enum" in rule:
        allowed = rule["enum"]
        if not any(type(value) is type(item) and value == item for item in allowed):
            errors.append(f"{label}: value {value!r} not in enum {allowed!r}")
        return

    expected_type = rule.get("type")
    if expected_type == "string":
        if not isinstance(value, str):
            errors.append(f"{label}: expected string, got {type(value).__name__}")
            return
        min_len = rule.get("minLength")
        if min_len is not None and len(value) < min_len:
            errors.append(f"{label}: length {len(value)} < minLength {min_len}")
        pattern = rule.get("pattern")
        if pattern is not None and re.search(pattern, value) is None:
            errors.append(f"{label}: {value!r} does not match pattern {pattern!r}")
    elif expected_type == "integer":
        if not is_int(value):
            errors.append(f"{label}: expected integer, got {type(value).__name__}")
            return
        minimum = rule.get("minimum")
        if minimum is not None and value < minimum:
            errors.append(f"{label}: {value} < minimum {minimum}")
    elif expected_type == "boolean":
        if not isinstance(value, bool):
            errors.append(f"{label}: expected boolean, got {type(value).__name__}")
    elif expected_type == "array":
        if not isinstance(value, list):
            errors.append(f"{label}: expected array, got {type(value).__name__}")
            return
        min_items = rule.get("minItems")
        if min_items is not None and len(value) < min_items:
            errors.append(f"{label}: len {len(value)} < minItems {min_items}")
        item_rule = rule.get("items")
        if isinstance(item_rule, dict):
            for idx, item in enumerate(value):
                validate_field_against_rule(f"{label}[{idx}]", item, item_rule, errors)


def validate_catalog(
    catalog: Any,
    schema: Dict[str, Any],
    min_entries: int,
    errors: List[str],
    warnings: List[str],
) -> Dict[str, Any]:
    summary: Dict[str, Any] = {
        "schema": None,
        "is_mock": None,
        "total_entries_field": None,
        "actual_entries": 0,
        "tiers": {},
        "subcategories": {},
        "verification_tiers": {},
    }
    if not isinstance(catalog, dict):
        errors.append("catalog.json: top-level value must be a JSON object")
        return summary

    top_props = schema.get("properties", {})
    top_required = schema.get("required", [])
    for key in top_required:
        if key not in catalog:
            errors.append(f"catalog.json: missing top-level required key {key!r}")

    summary["schema"] = catalog.get("schema")
    summary["is_mock"] = catalog.get("is_mock")
    summary["total_entries_field"] = catalog.get("total_entries")

    for key, rule in top_props.items():
        if key == "entries" or key not in catalog:
            continue
        validate_field_against_rule(f"catalog.{key}", catalog[key], rule, errors)

    if catalog.get("schema") != "zerotokenhub.catalog.v1":
        errors.append(
            f"catalog.schema: must be 'zerotokenhub.catalog.v1', got {catalog.get('schema')!r}"
        )

    if catalog.get("is_mock") is not False:
        errors.append(
            f"catalog.is_mock: must be false for production audit, got {catalog.get('is_mock')!r}"
        )

    generated_at = catalog.get("generated_at")
    if isinstance(generated_at, str) and len(generated_at) >= 10:
        if not check_iso_date(generated_at):
            errors.append(
                f"catalog.generated_at: {generated_at!r} does not start with a valid YYYY-MM-DD date"
            )

    entries_rule = top_props.get("entries", {})
    entries = catalog.get("entries")
    if not isinstance(entries, list):
        errors.append("catalog.entries: must be a JSON array")
        return summary

    summary["actual_entries"] = len(entries)
    min_items = entries_rule.get("minItems", 1)
    if len(entries) < min_items:
        errors.append(f"catalog.entries: len {len(entries)} < schema minItems {min_items}")
    if len(entries) < min_entries:
        errors.append(f"catalog.entries: len {len(entries)} < --min-entries {min_entries}")

    total_entries = catalog.get("total_entries")
    if is_int(total_entries) and total_entries != len(entries):
        errors.append(
            f"catalog.total_entries: {total_entries} != len(entries) ({len(entries)})"
        )

    item_schema = entries_rule.get("items", {})
    item_required = item_schema.get("required", [])
    item_props = item_schema.get("properties", {})

    seen_ids: Dict[str, int] = {}
    tier_counts: Counter[str] = Counter()
    subcat_counts: Counter[str] = Counter()
    vtier_counts: Counter[str] = Counter()

    for idx, entry in enumerate(entries):
        prefix = f"entries[{idx}]"
        if not isinstance(entry, dict):
            errors.append(f"{prefix}: entry must be a JSON object")
            continue

        entry_id = entry.get("id")
        if isinstance(entry_id, str) and entry_id:
            prefix = f"entries[{idx}]({entry_id})"
            if entry_id in seen_ids:
                errors.append(
                    f"{prefix}: duplicate id (already seen at entries[{seen_ids[entry_id]}])"
                )
            else:
                seen_ids[entry_id] = idx

        for key in item_required:
            if key not in entry:
                errors.append(f"{prefix}: missing required key {key!r}")

        for key, rule in item_props.items():
            if key not in entry:
                continue
            validate_field_against_rule(f"{prefix}.{key}", entry[key], rule, errors)

        pushed_at = entry.get("pushed_at")
        if isinstance(pushed_at, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", pushed_at):
            if not check_iso_date(pushed_at):
                errors.append(f"{prefix}.pushed_at: invalid calendar date {pushed_at!r}")

        repo_full_name = entry.get("repo_full_name")
        repo_url = entry.get("repo_url")
        if isinstance(repo_full_name, str) and isinstance(repo_url, str):
            expected_url = f"https://github.com/{repo_full_name}".lower()
            if repo_url.rstrip("/").lower() != expected_url:
                errors.append(
                    f"{prefix}.repo_url: {repo_url!r} does not match repo_full_name {repo_full_name!r}"
                )

        verified_commit = entry.get("verified_commit")
        if isinstance(verified_commit, str) and re.fullmatch(r"[0-9a-f]{7,40}", verified_commit):
            if len(verified_commit) < 40:
                warnings.append(
                    f"{prefix}.verified_commit: short SHA {verified_commit!r} (40-char SHA recommended)"
                )

        entrypoint_url = entry.get("artifact_entrypoint_url")
        if isinstance(entrypoint_url, str) and isinstance(repo_full_name, str):
            match = ENTRYPOINT_RE.match(entrypoint_url)
            if match:
                ep_repo, _ep_kind, ep_ref, _ep_path = match.groups()
                if ep_repo.lower() != repo_full_name.lower():
                    errors.append(
                        f"{prefix}.artifact_entrypoint_url: repo {ep_repo!r} != {repo_full_name!r}"
                    )
                if isinstance(verified_commit, str) and re.fullmatch(
                    r"[0-9a-f]{7,40}", verified_commit
                ):
                    if ep_ref != verified_commit and not verified_commit.startswith(ep_ref):
                        errors.append(
                            f"{prefix}.artifact_entrypoint_url: ref {ep_ref!r} does not match verified_commit {verified_commit!r}"
                        )
            elif entrypoint_url.rstrip("/").lower() == f"https://github.com/{repo_full_name}".lower():
                warnings.append(
                    f"{prefix}.artifact_entrypoint_url: points to bare repo root instead of blob/tree pinned to verified_commit"
                )

        tier = entry.get("tier")
        if isinstance(tier, str):
            tier_counts[tier] += 1
        subcat = entry.get("subcategory")
        if isinstance(subcat, str):
            subcat_counts[subcat] += 1
        vtier = entry.get("verification_tier")
        if isinstance(vtier, str):
            vtier_counts[vtier] += 1

    summary["tiers"] = dict(sorted(tier_counts.items()))
    summary["subcategories"] = dict(sorted(subcat_counts.items()))
    summary["verification_tiers"] = dict(sorted(vtier_counts.items()))
    return summary


def validate_disqualified(
    data: Any,
    min_disqualified: int,
    errors: List[str],
) -> Dict[str, Any]:
    summary: Dict[str, Any] = {
        "schema": None,
        "is_mock": None,
        "item_count": 0,
    }
    if not isinstance(data, dict):
        errors.append("disqualified.json: top-level value must be a JSON object")
        return summary

    summary["schema"] = data.get("schema")
    summary["is_mock"] = data.get("is_mock")

    if data.get("schema") != "zerotokenhub.disqualified.v1":
        errors.append(
            f"disqualified.schema: must be 'zerotokenhub.disqualified.v1', got {data.get('schema')!r}"
        )
    if data.get("is_mock") is not False:
        errors.append(
            f"disqualified.is_mock: must be false for production audit, got {data.get('is_mock')!r}"
        )
    generated_at = data.get("generated_at")
    if not isinstance(generated_at, str) or len(generated_at) < 10 or not check_iso_date(generated_at):
        errors.append(
            f"disqualified.generated_at: expected ISO-8601 string, got {generated_at!r}"
        )

    items = data.get("items")
    if not isinstance(items, list):
        errors.append("disqualified.items: must be a JSON array")
        return summary

    summary["item_count"] = len(items)
    if len(items) < 1:
        errors.append("disqualified.items: must be non-empty")
    if len(items) < min_disqualified:
        errors.append(
            f"disqualified.items: len {len(items)} < --min-disqualified {min_disqualified}"
        )

    seen_ids: Dict[str, int] = {}
    for idx, item in enumerate(items):
        prefix = f"disqualified.items[{idx}]"
        if not isinstance(item, dict):
            errors.append(f"{prefix}: must be a JSON object")
            continue
        item_id = item.get("id")
        if isinstance(item_id, str) and item_id:
            prefix = f"disqualified.items[{idx}]({item_id})"
            if item_id in seen_ids:
                errors.append(
                    f"{prefix}: duplicate id (already seen at items[{seen_ids[item_id]}])"
                )
            else:
                seen_ids[item_id] = idx
        for key in DISQUALIFIED_REQUIRED_KEYS:
            val = item.get(key)
            if not isinstance(val, str) or not val.strip():
                errors.append(f"{prefix}.{key}: must be a non-empty string")
    return summary


def iter_hygiene_files(
    repo_root: Path,
    extra_files: Sequence[Path],
    strict_paths: bool,
) -> List[Path]:
    found: List[Path] = []
    seen = set()

    def add_file(path: Path) -> None:
        resolved = path.resolve()
        if resolved in seen or not path.is_file():
            return
        seen.add(resolved)
        found.append(path)

    scan_roots = [repo_root] if strict_paths else [repo_root / "data"]
    for root in scan_roots:
        if not root.exists():
            continue
        for path in sorted(root.rglob("*")):
            if not path.is_file():
                continue
            try:
                rel_parts = path.relative_to(repo_root).parts
            except ValueError:
                rel_parts = path.parts
            if any(part in SKIP_DIRS for part in rel_parts):
                continue
            if path.suffix.lower() in BINARY_EXTENSIONS:
                continue
            add_file(path)

    for extra in extra_files:
        add_file(extra)

    return found


def scan_hygiene(
    repo_root: Path,
    extra_files: Sequence[Path],
    strict_paths: bool,
    errors: List[str],
) -> Dict[str, Any]:
    files = iter_hygiene_files(repo_root, extra_files, strict_paths)
    violations: List[Dict[str, Any]] = []

    for path in files:
        try:
            raw = path.read_bytes()
        except OSError as exc:
            errors.append(f"hygiene: failed to read {path}: {exc}")
            continue
        if b"\x00" in raw[:4096]:
            continue
        text = raw.decode("utf-8", errors="ignore")
        try:
            display_path = str(path.resolve().relative_to(repo_root.resolve()))
        except ValueError:
            display_path = path.name
        for lineno, line in enumerate(text.splitlines(), start=1):
            for rule_name, regex in FORBIDDEN_PATTERNS:
                if regex.search(line):
                    violations.append(
                        {"file": display_path, "line": lineno, "rule": rule_name}
                    )
                    errors.append(
                        f"hygiene: {display_path}:{lineno} matched forbidden pattern {rule_name!r}"
                    )

    return {"files_scanned": len(files), "violations": violations}


def run_gh_api(endpoint: str, timeout: int) -> Tuple[Optional[int], str, str]:
    """Run `gh api <endpoint>` and return (http_status_or_none, stdout, stderr)."""
    try:
        proc = subprocess.run(
            ["gh", "api", endpoint],
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return None, "", f"gh api timed out after {timeout}s"
    except OSError as exc:
        return None, "", f"gh api failed to launch: {exc}"

    if proc.returncode == 0:
        return 200, proc.stdout, proc.stderr

    combined = f"{proc.stdout}\n{proc.stderr}"
    status_match = re.search(r"\bHTTP\s+(\d{3})\b", combined)
    status = int(status_match.group(1)) if status_match else None
    return status, proc.stdout, proc.stderr.strip() or proc.stdout.strip()


def http_check_url(url: str, timeout: int) -> Tuple[bool, str]:
    for method in ("HEAD", "GET"):
        req = urllib.request.Request(
            url,
            method=method,
            headers={"User-Agent": USER_AGENT},
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                status = getattr(resp, "status", 200)
                if 200 <= status < 400:
                    return True, f"http {method} {status}"
                return False, f"http {method} {status}"
        except urllib.error.HTTPError as exc:
            if method == "HEAD" and exc.code in (403, 405):
                continue
            return False, f"http {method} {exc.code}"
        except urllib.error.URLError as exc:
            return False, f"http {method} error: {exc.reason}"
        except TimeoutError:
            return False, f"http {method} timeout"
    return False, "http check failed"


def encode_repo_path(path_text: str) -> str:
    decoded = urllib.parse.unquote(path_text).strip("/")
    return "/".join(urllib.parse.quote(part, safe="") for part in decoded.split("/") if part)


def check_entry_live(entry: Dict[str, Any], use_gh: bool, timeout: int) -> Dict[str, Any]:
    entry_id = str(entry.get("id", "?"))
    repo_full_name = str(entry.get("repo_full_name", "")).strip()
    repo_url = str(entry.get("repo_url", "")).strip()
    commit = str(entry.get("verified_commit", "")).strip()
    ep_url = str(entry.get("artifact_entrypoint_url", "")).strip()

    result: Dict[str, Any] = {
        "id": entry_id,
        "repo_full_name": repo_full_name,
        "verified_commit": commit,
        "artifact_entrypoint_url": ep_url,
        "ok": False,
        "method": "gh" if use_gh else "http",
        "details": [],
    }

    parsed_ep = urllib.parse.urlsplit(ep_url)
    clean_ep_url = urllib.parse.urlunsplit((parsed_ep.scheme, parsed_ep.netloc, parsed_ep.path, "", ""))
    ep_match = ENTRYPOINT_RE.match(clean_ep_url)

    def verify_via_http() -> Tuple[bool, List[str]]:
        msgs: List[str] = []
        ok_all = True
        repo_ok, repo_msg = http_check_url(repo_url, timeout)
        msgs.append(f"repo={repo_msg}")
        if not repo_ok:
            ok_all = False
        if commit:
            commit_ok, commit_msg = http_check_url(f"{repo_url.rstrip('/')}/commit/{commit}", timeout)
            msgs.append(f"commit={commit_msg}")
            if not commit_ok:
                ok_all = False
        ep_ok, ep_msg = http_check_url(clean_ep_url, timeout)
        msgs.append(f"entrypoint={ep_msg}")
        if not ep_ok:
            ok_all = False
        return ok_all, msgs

    if not use_gh:
        ok_all, msgs = verify_via_http()
        result["ok"] = ok_all
        result["details"] = msgs
        return result

    msgs: List[str] = []
    ok_all = True

    c_status, c_out, c_err = run_gh_api(f"repos/{repo_full_name}/commits/{commit}", timeout)
    if c_status == 200:
        try:
            payload = json.loads(c_out)
            full_sha = str(payload.get("sha", ""))
            if full_sha.startswith(commit):
                msgs.append(f"commit=ok({full_sha[:12]})")
            else:
                ok_all = False
                msgs.append(f"commit=mismatch(got {full_sha[:12]})")
        except json.JSONDecodeError:
            ok_all = False
            msgs.append("commit=invalid-json")
    elif c_status == 404 or c_status == 422:
        ok_all = False
        msgs.append(f"commit=HTTP {c_status}")
    else:
        # If gh is unauthenticated or offline, fall back to HTTP for this entry.
        low = c_err.lower()
        if "auth" in low or "login" in low or "token" in low or "failed to launch" in low:
            result["method"] = "http-fallback"
            fb_ok, fb_msgs = verify_via_http()
            result["ok"] = fb_ok
            result["details"] = [f"gh_unavailable({c_status})"] + fb_msgs
            return result
        ok_all = False
        msgs.append(f"commit=error({c_status}: {c_err[:120]})")

    if ep_match:
        ep_repo, ep_kind, ep_ref, ep_path = ep_match.groups()
        encoded_path = encode_repo_path(ep_path)
        endpoint = f"repos/{ep_repo}/contents/{encoded_path}?ref={urllib.parse.quote(ep_ref, safe='')}"
        p_status, p_out, p_err = run_gh_api(endpoint, timeout)
        if p_status == 200:
            try:
                content_obj = json.loads(p_out)
                if ep_kind == "tree":
                    if isinstance(content_obj, list) or (
                        isinstance(content_obj, dict) and content_obj.get("type") == "dir"
                    ):
                        msgs.append("entrypoint=ok(tree)")
                    else:
                        ok_all = False
                        msgs.append("entrypoint=type-mismatch(expected dir)")
                else:
                    if isinstance(content_obj, dict) and content_obj.get("type") in (
                        "file",
                        "symlink",
                        "submodule",
                    ):
                        msgs.append(f"entrypoint=ok({content_obj.get('type')})")
                    else:
                        ok_all = False
                        msgs.append("entrypoint=type-mismatch(expected file)")
            except json.JSONDecodeError:
                ok_all = False
                msgs.append("entrypoint=invalid-json")
        elif p_status == 403 and ("too_large" in p_err or "too_large" in p_out):
            # Files >100 MB fail the contents endpoint; confirm presence via parent dir or HTTP HEAD.
            decoded_parts = [p for p in urllib.parse.unquote(ep_path).strip("/").split("/") if p]
            target_name = decoded_parts[-1] if decoded_parts else ""
            parent_path = "/".join(decoded_parts[:-1])
            parent_ep = (
                f"repos/{ep_repo}/contents/{encode_repo_path(parent_path)}?ref={urllib.parse.quote(ep_ref, safe='')}"
                if parent_path
                else f"repos/{ep_repo}/contents?ref={urllib.parse.quote(ep_ref, safe='')}"
            )
            par_status, par_out, _par_err = run_gh_api(parent_ep, timeout)
            found_large = False
            if par_status == 200:
                try:
                    listing = json.loads(par_out)
                    if isinstance(listing, list):
                        found_large = any(
                            isinstance(node, dict) and node.get("name") == target_name
                            for node in listing
                        )
                except json.JSONDecodeError:
                    found_large = False
            if found_large:
                msgs.append("entrypoint=ok(too_large-verified-in-parent)")
            else:
                ep_ok, ep_msg = http_check_url(clean_ep_url, timeout)
                msgs.append(f"entrypoint=too_large-fallback({ep_msg})")
                if not ep_ok:
                    ok_all = False
        elif p_status == 404:
            ok_all = False
            msgs.append("entrypoint=HTTP 404")
        else:
            ok_all = False
            msgs.append(f"entrypoint=error({p_status}: {p_err[:120]})")
    else:
        ep_ok, ep_msg = http_check_url(clean_ep_url, timeout)
        msgs.append(f"entrypoint={ep_msg}")
        if not ep_ok:
            ok_all = False

    result["ok"] = ok_all
    result["details"] = msgs
    return result


def run_live_checks(
    entries: List[Dict[str, Any]],
    timeout: int,
    jobs: int,
    errors: List[str],
) -> Dict[str, Any]:
    use_gh = shutil.which("gh") is not None
    results: List[Dict[str, Any]] = []
    valid_entries = [e for e in entries if isinstance(e, dict)]
    max_workers = max(1, min(jobs, len(valid_entries) or 1))

    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        future_map = {
            pool.submit(check_entry_live, entry, use_gh, timeout): idx
            for idx, entry in enumerate(valid_entries)
        }
        ordered: Dict[int, Dict[str, Any]] = {}
        for fut in as_completed(future_map):
            idx = future_map[fut]
            res = fut.result()
            ordered[idx] = res

    passed = 0
    for idx in range(len(valid_entries)):
        res = ordered[idx]
        results.append(res)
        if res["ok"]:
            passed += 1
        else:
            errors.append(
                f"live: {res['id']} ({res['repo_full_name']}@{res['verified_commit'][:12]}) failed: "
                + ", ".join(res["details"])
            )

    return {
        "backend": "gh_api" if use_gh else "http",
        "checked": len(results),
        "passed": passed,
        "failed": len(results) - passed,
        "results": results,
    }


def print_human_report(report: Dict[str, Any]) -> None:
    cat = report["catalog"]
    disq = report["disqualified"]
    hyg = report["hygiene"]
    print(f"CodeModels Catalog Audit: {'PASS' if report['ok'] else 'FAIL'}")
    print(
        f"  catalog: schema={cat['schema']} is_mock={cat['is_mock']} "
        f"entries={cat['actual_entries']} total_entries={cat['total_entries_field']}"
    )
    if cat["tiers"]:
        print(f"  tiers: {cat['tiers']}")
    if cat["subcategories"]:
        print(f"  subcategories: {cat['subcategories']}")
    if cat["verification_tiers"]:
        print(f"  verification_tiers: {cat['verification_tiers']}")
    print(
        f"  disqualified: schema={disq['schema']} is_mock={disq['is_mock']} "
        f"items={disq['item_count']}"
    )
    print(
        f"  hygiene: files_scanned={hyg['files_scanned']} "
        f"violations={len(hyg['violations'])}"
    )

    live = report.get("live")
    if live is not None:
        print(
            f"  live ({live['backend']}): "
            f"{live['passed']}/{live['checked']} PASS, {live['failed']} FAIL"
        )
        for item in live["results"]:
            badge = "PASS" if item["ok"] else "FAIL"
            print(
                f"    [{badge}] {item['id']} ({item['repo_full_name']}@{item['verified_commit'][:12]}) "
                f"[{item['method']}] {'; '.join(item['details'])}"
            )

    warnings = report["warnings"]
    if warnings:
        print(f"Warnings ({len(warnings)}):")
        for msg in warnings:
            print(f"  - {msg}")

    errors = report["errors"]
    if errors:
        print(f"Errors ({len(errors)}):")
        for msg in errors:
            print(f"  - {msg}")


def parse_args(argv: Optional[Sequence[str]] = None) -> argparse.Namespace:
    default_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(
        description="Audit CodeModels catalog.json, disqualified.json, hygiene, and live GitHub URLs."
    )
    parser.add_argument(
        "--repo-root",
        type=Path,
        default=default_root,
        help="Repository root directory (defaults to parent of scripts/).",
    )
    parser.add_argument(
        "--catalog",
        type=Path,
        default=None,
        help="Override path to catalog JSON (default: <repo-root>/data/catalog.json).",
    )
    parser.add_argument(
        "--disqualified",
        type=Path,
        default=None,
        help="Override path to disqualified JSON (default: <repo-root>/data/disqualified.json).",
    )
    parser.add_argument(
        "--schema",
        type=Path,
        default=None,
        help="Override path to catalog schema JSON (default: <repo-root>/contracts/catalog.schema.json).",
    )
    parser.add_argument(
        "--min-entries",
        type=int,
        default=22,
        help="Minimum required catalog entries (default: 22).",
    )
    parser.add_argument(
        "--min-disqualified",
        type=int,
        default=10,
        help="Minimum required disqualified items (default: 10).",
    )
    parser.add_argument(
        "--live",
        action="store_true",
        help="Verify every entry commit SHA and artifact_entrypoint_url live against GitHub.",
    )
    parser.add_argument(
        "--strict-paths",
        action="store_true",
        help="Scan all text files under --repo-root for private paths/tokens, not just data/.",
    )
    parser.add_argument(
        "--timeout",
        type=int,
        default=15,
        help="Timeout in seconds per live check request (default: 15).",
    )
    parser.add_argument(
        "--jobs",
        type=int,
        default=6,
        help="Max concurrent workers for --live checks (default: 6).",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Output machine-readable JSON report to stdout.",
    )
    return parser.parse_args(argv)


def main(argv: Optional[Sequence[str]] = None) -> int:
    args = parse_args(argv)
    repo_root = args.repo_root.resolve()
    schema_path = (args.schema or (repo_root / "contracts" / "catalog.schema.json")).resolve()
    catalog_path = (args.catalog or (repo_root / "data" / "catalog.json")).resolve()
    disq_path = (args.disqualified or (repo_root / "data" / "disqualified.json")).resolve()

    errors: List[str] = []
    warnings: List[str] = []

    schema_obj, err = load_json(schema_path)
    if err:
        errors.append(err)
        schema_dict: Dict[str, Any] = {}
    elif not isinstance(schema_obj, dict):
        errors.append(f"Schema file must be a JSON object: {schema_path}")
        schema_dict = {}
    else:
        schema_dict = schema_obj

    catalog_obj, err = load_json(catalog_path)
    if err:
        errors.append(err)
        catalog_summary: Dict[str, Any] = {
            "schema": None,
            "is_mock": None,
            "total_entries_field": None,
            "actual_entries": 0,
            "tiers": {},
            "subcategories": {},
            "verification_tiers": {},
        }
    else:
        catalog_summary = validate_catalog(
            catalog_obj, schema_dict, args.min_entries, errors, warnings
        )

    disq_obj, err = load_json(disq_path)
    if err:
        errors.append(err)
        disq_summary: Dict[str, Any] = {"schema": None, "is_mock": None, "item_count": 0}
    else:
        disq_summary = validate_disqualified(disq_obj, args.min_disqualified, errors)

    hygiene_summary = scan_hygiene(
        repo_root,
        [catalog_path, disq_path],
        args.strict_paths,
        errors,
    )

    live_summary: Optional[Dict[str, Any]] = None
    if args.live:
        entries = catalog_obj.get("entries") if isinstance(catalog_obj, dict) else None
        if isinstance(entries, list) and entries:
            live_summary = run_live_checks(entries, args.timeout, args.jobs, errors)
        else:
            errors.append("live: skipped because catalog entries list is missing or empty")

    report: Dict[str, Any] = {
        "ok": len(errors) == 0,
        "catalog": catalog_summary,
        "disqualified": disq_summary,
        "hygiene": hygiene_summary,
        "live": live_summary,
        "warnings": warnings,
        "errors": errors,
    }

    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print_human_report(report)

    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
