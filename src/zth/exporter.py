from __future__ import annotations

import json
import math
import re
from pathlib import Path
from typing import Any

_LEFTOVER_TOKEN_RE = re.compile(r"\{\{[^{}\n]*\}\}|\{\{")

_DATASET_SPECS: tuple[tuple[str, tuple[str, ...], tuple[str, ...]], ...] = (
    ("catalog", ("data", "catalog.json"), ("contracts", "mock_catalog.json")),
    ("disqualified", ("data", "disqualified.json"), ("contracts", "mock_disqualified.json")),
    (
        "receipt",
        ("benchmarks", "results", "m1max_receipt.json"),
        ("contracts", "mock_receipt.json"),
    ),
)


def _load_json(path: Path) -> dict[str, Any]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"Expected JSON object in {path.name}")
    return data


def _write_json(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    rendered = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    path.write_text(rendered, encoding="utf-8")


def _md_cell(value: Any) -> str:
    text = str(value) if value is not None else "—"
    return text.replace("|", "\\|").replace("\r", " ").replace("\n", " ").strip()


def _fmt_num(value: Any, decimals: int = 2) -> str:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return "—"
    num = float(value)
    if not math.isfinite(num):
        return "—"
    return f"{num:,.{decimals}f}"


def _fmt_usd(value: Any) -> str:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return "—"
    num = float(value)
    if not math.isfinite(num):
        return "—"
    return f"${num:,.2f}"


def _fmt_int(value: Any) -> str:
    if isinstance(value, bool) or not isinstance(value, int):
        return "—"
    return f"{value:,}"


def _load_with_fallback(
    root: Path,
    name: str,
    primary_parts: tuple[str, ...],
    fallback_parts: tuple[str, ...],
    *,
    allow_mock: bool,
) -> tuple[dict[str, Any], bool]:
    primary = root.joinpath(*primary_parts)
    fallback = root.joinpath(*fallback_parts)
    if primary.is_file():
        data = _load_json(primary)
        used_fallback = False
    elif allow_mock and fallback.is_file():
        data = _load_json(fallback)
        used_fallback = True
    else:
        rel = primary.relative_to(root).as_posix()
        raise FileNotFoundError(f"Missing required {name} file: {rel}")

    is_mock = bool(data.get("is_mock") is True)
    if is_mock and not allow_mock:
        raise ValueError(f"Refusing to export {name} with is_mock=true without allow_mock=True")
    return data, (used_fallback or is_mock)


def _render_hero_gif_block(root: Path, constants: dict[str, Any], *, lang: str) -> tuple[str, bool]:
    pages_url = str(constants.get("pages_url", "https://harzva.github.io/CodeModels/"))
    if lang == "zh":
        callout = (
            f"> **交互实测工作台**：[打开在线工作台]({pages_url}) · "
            "[查看 M1 Max 实测回执](./benchmarks/results/m1max_receipt.json)"
        )
    else:
        callout = (
            f"> **Interactive Workbench**: [Open Live Workbench]({pages_url}) · "
            "[View M1 Max Benchmark Receipt](./benchmarks/results/m1max_receipt.json)"
        )

    assets_dir = root / "docs" / "assets"
    preferred_names = (
        "gif1-paradigm-compile.gif",
        "gif2-m1max-showdown.gif",
        "gif3-breakeven-roi.gif",
        "arena-showdown.gif",
    )
    gifs: list[Path] = []
    seen_names: set[str] = set()
    if assets_dir.is_dir():
        for name in preferred_names:
            cand = assets_dir / name
            if cand.is_file():
                gifs.append(cand)
                seen_names.add(name)
        extras = sorted(
            p
            for p in assets_dir.iterdir()
            if p.is_file() and p.suffix.lower() == ".gif" and p.name not in seen_names
        )
        gifs.extend(extras)

    if gifs:
        alt_map = {
            "gif1-paradigm-compile.gif": "Compile-Time AI to Pure Python Code",
            "gif2-m1max-showdown.gif": "Apple M1 Max Pure Code Benchmark Showdown",
            "gif3-breakeven-roi.gif": "Offline Compile Break-Even Curve",
            "arena-showdown.gif": "arena showdown",
        }
        img_width = "31%" if len(gifs) >= 3 else ("48%" if len(gifs) == 2 else "820")
        lines = [callout, "", '<p align="center">']
        for gif in gifs:
            rel = gif.relative_to(root).as_posix()
            alt = alt_map.get(gif.name, _md_cell(gif.stem.replace("-", " ").replace("_", " ")))
            lines.append(f'  <img src="./{rel}" alt="{alt}" width="{img_width}" />')
        lines.append("</p>")
        return "\n".join(lines), True

    return callout, False


def _render_benchmark_table(receipt: dict[str, Any], *, lang: str) -> str:
    arenas = receipt.get("arenas")
    if not isinstance(arenas, list) or not arenas:
        return "*暂无实测记录。*" if lang == "zh" else "*No benchmark arenas recorded.*"

    if lang == "zh":
        header = (
            "| 基准赛道 | 纯代码 P50 (µs) | 纯代码 RSS (MB) | 质量指标 | 万次成本 | "
            "最快 PyTorch P50 (µs) | PyTorch RSS (MB) | PyTorch 质量 | 加速比 | "
            "云端 LLM 参考 (万次) | 编译回本调用数 |\n"
            "| :--- | ---: | ---: | :--- | ---: | ---: | ---: | :--- | ---: | :--- | ---: |"
        )
    else:
        header = (
            "| Arena | Pure-Code P50 (µs) | Pure-Code RSS (MB) | Quality | Cost / 10k | "
            "Fastest PyTorch P50 (µs) | PyTorch RSS (MB) | PyTorch Quality | Speedup | "
            "Cloud LLM Ref (10k) | Compile Breakeven |\n"
            "| :--- | ---: | ---: | :--- | ---: | ---: | ---: | :--- | ---: | :--- | ---: |"
        )

    rows = [header]
    for arena in arenas:
        if not isinstance(arena, dict):
            continue
        title = arena.get("title_zh") if lang == "zh" else arena.get("title_en")
        title = title or arena.get("arena_id", "—")
        pure = arena.get("pure_code") if isinstance(arena.get("pure_code"), dict) else {}
        fastest_dev = str(arena.get("pytorch_fastest_device", "cpu")).lower()
        nn_key = "pytorch_mps" if fastest_dev == "mps" else "pytorch_cpu"
        nn = arena.get(nn_key) if isinstance(arena.get(nn_key), dict) else {}
        cloud = arena.get("cloud_llm_api") if isinstance(arena.get("cloud_llm_api"), dict) else {}
        ledger = arena.get("compile_ledger") if isinstance(arena.get("compile_ledger"), dict) else {}

        dev_label = fastest_dev.upper()
        nn_p50 = f"{_fmt_num(nn.get('latency_p50_us'), 1)} ({dev_label})"
        speedup = f"{_fmt_num(arena.get('speedup_vs_fastest_nn_x'), 1)}×"
        cloud_ref = f"{_fmt_usd(cloud.get('cost_10k_usd'))}"
        cloud_model = cloud.get("model_reference")
        if cloud_model:
            cloud_ref = f"{cloud_ref} ({_md_cell(cloud_model)})"
        breakeven_calls = _fmt_int(ledger.get("breakeven_calls"))
        compile_cost = ledger.get("compile_cost_usd")
        if not isinstance(compile_cost, bool) and isinstance(compile_cost, (int, float)):
            if lang == "zh":
                breakeven = f"{breakeven_calls} 次 ({_fmt_usd(compile_cost)})"
            else:
                breakeven = f"{breakeven_calls} calls ({_fmt_usd(compile_cost)})"
        else:
            breakeven = breakeven_calls

        rows.append(
            "| "
            + " | ".join(
                [
                    _md_cell(title),
                    _fmt_num(pure.get("latency_p50_us"), 1),
                    _fmt_num(pure.get("peak_rss_mb"), 1),
                    _md_cell(pure.get("quality_display", pure.get("quality_score", "—"))),
                    _fmt_usd(pure.get("cost_10k_usd")),
                    nn_p50,
                    _fmt_num(nn.get("peak_rss_mb"), 1),
                    _md_cell(nn.get("quality_display", nn.get("quality_score", "—"))),
                    speedup,
                    cloud_ref,
                    breakeven,
                ]
            )
            + " |"
        )
    return "\n".join(rows)


def _render_catalog_table(entries: list[dict[str, Any]], *, tier: str, lang: str) -> str:
    filtered = [e for e in entries if isinstance(e, dict) and e.get("tier") == tier]
    if not filtered:
        return "*暂无收录条目。*" if lang == "zh" else "*No entries in this tier yet.*"

    if lang == "zh":
        header = (
            "| 项目 | 子类 | 核验 Commit / 入口 | 产物格式 | 核验等级 | 协议 | Stars | 简介 |\n"
            "| :--- | :--- | :--- | :--- | :--- | :--- | ---: | :--- |"
        )
        entry_label = "入口"
    else:
        header = (
            "| Project | Subcategory | Verified Commit / Entrypoint | Format | Tier | License | Stars | Summary |\n"
            "| :--- | :--- | :--- | :--- | :--- | :--- | ---: | :--- |"
        )
        entry_label = "Entry"

    rows = [header]
    for entry in filtered:
        name = _md_cell(entry.get("name", entry.get("id", "—")))
        repo_url = str(entry.get("repo_url", "")).rstrip("/")
        commit = str(entry.get("verified_commit", "")).strip()
        short_sha = commit[:7] if commit else "—"
        entry_url = str(entry.get("artifact_entrypoint_url", repo_url))
        if commit and repo_url:
            commit_cell = f"[`{short_sha}`]({repo_url}/commit/{commit}) · [{entry_label}]({entry_url})"
        elif entry_url:
            commit_cell = f"[{entry_label}]({entry_url})"
        else:
            commit_cell = "—"

        summary = entry.get("summary_zh") if lang == "zh" else entry.get("summary_en")
        project_cell = f"[{name}]({repo_url})" if repo_url else name
        rows.append(
            "| "
            + " | ".join(
                [
                    project_cell,
                    f"`{_md_cell(entry.get('subcategory', '—'))}`",
                    commit_cell,
                    f"`{_md_cell(entry.get('artifact_format', '—'))}`",
                    f"`{_md_cell(entry.get('verification_tier', '—'))}`",
                    _md_cell(entry.get("license", "—")),
                    _fmt_int(entry.get("stars")),
                    _md_cell(summary or "—"),
                ]
            )
            + " |"
        )
    return "\n".join(rows)


def _render_disqualified_table(disqualified: dict[str, Any], *, lang: str) -> str:
    items = disqualified.get("items")
    if not isinstance(items, list) or not items:
        return "*暂无拒收条目。*" if lang == "zh" else "*No disqualified entries recorded.*"

    if lang == "zh":
        header = (
            "| 类别 | 典型代表 | 拒收原因 |\n"
            "| :--- | :--- | :--- |"
        )
    else:
        header = (
            "| Category | Examples | Reason |\n"
            "| :--- | :--- | :--- |"
        )
    rows = [header]
    for item in items:
        if not isinstance(item, dict):
            continue
        reason = item.get("reason_zh") if lang == "zh" else item.get("reason_en")
        rows.append(
            "| "
            + " | ".join(
                [
                    f"`{_md_cell(item.get('category', item.get('id', '—')))}`",
                    _md_cell(item.get("examples", "—")),
                    _md_cell(reason or "—"),
                ]
            )
            + " |"
        )
    return "\n".join(rows)


def _apply_placeholders(template: str, replacements: dict[str, str], *, target_name: str) -> str:
    rendered = template
    for key, value in replacements.items():
        rendered = rendered.replace("{{" + key + "}}", value)
    leftover = _LEFTOVER_TOKEN_RE.search(rendered)
    if leftover is not None:
        start = max(0, leftover.start() - 12)
        end = min(len(rendered), leftover.end() + 24)
        raise ValueError(
            f"Unresolved template token in {target_name} near {rendered[start:end]!r}"
        )
    return rendered


def export_site(repo_root: Path | str, *, allow_mock: bool = False) -> dict[str, Any]:
    """Export deterministic docs/data JSONs and render README.md / README.zh-CN.md from templates."""
    root = Path(repo_root).resolve()

    constants_path = root / "contracts" / "constants.json"
    if not constants_path.is_file():
        raise FileNotFoundError("Missing contracts/constants.json")
    constants = _load_json(constants_path)

    loaded: dict[str, dict[str, Any]] = {}
    is_mock_used = False
    for name, primary_parts, fallback_parts in _DATASET_SPECS:
        data, mock_flag = _load_with_fallback(
            root,
            name,
            primary_parts,
            fallback_parts,
            allow_mock=allow_mock,
        )
        loaded[name] = data
        if mock_flag:
            is_mock_used = True

    catalog = loaded["catalog"]
    disqualified = loaded["disqualified"]
    receipt = loaded["receipt"]

    entries = catalog.get("entries")
    if not isinstance(entries, list):
        raise ValueError("catalog.entries must be a list")

    en_tmpl_path = root / "templates" / "README.md.tmpl"
    zh_tmpl_path = root / "templates" / "README.zh-CN.md.tmpl"
    if not en_tmpl_path.is_file():
        raise FileNotFoundError("Missing templates/README.md.tmpl")
    if not zh_tmpl_path.is_file():
        raise FileNotFoundError("Missing templates/README.zh-CN.md.tmpl")

    hero_en, hero_gif_present = _render_hero_gif_block(root, constants, lang="en")
    hero_zh, _ = _render_hero_gif_block(root, constants, lang="zh")
    total_str = str(len(entries))

    en_rendered = _apply_placeholders(
        en_tmpl_path.read_text(encoding="utf-8"),
        {
            "HERO_GIF_BLOCK": hero_en,
            "BENCHMARK_TABLE_EN": _render_benchmark_table(receipt, lang="en"),
            "TOTAL_ENTRIES": total_str,
            "CATALOG_L1_EN": _render_catalog_table(entries, tier="L1_artifact", lang="en"),
            "CATALOG_L2_EN": _render_catalog_table(entries, tier="L2_factory", lang="en"),
            "DISQUALIFIED_EN": _render_disqualified_table(disqualified, lang="en"),
        },
        target_name="README.md",
    )
    zh_rendered = _apply_placeholders(
        zh_tmpl_path.read_text(encoding="utf-8"),
        {
            "HERO_GIF_BLOCK": hero_zh,
            "BENCHMARK_TABLE_ZH": _render_benchmark_table(receipt, lang="zh"),
            "TOTAL_ENTRIES": total_str,
            "CATALOG_L1_ZH": _render_catalog_table(entries, tier="L1_artifact", lang="zh"),
            "CATALOG_L2_ZH": _render_catalog_table(entries, tier="L2_factory", lang="zh"),
            "DISQUALIFIED_ZH": _render_disqualified_table(disqualified, lang="zh"),
        },
        target_name="README.zh-CN.md",
    )

    docs_data = root / "docs" / "data"
    json_outputs = (
        ("docs/data/catalog.json", docs_data / "catalog.json", catalog),
        ("docs/data/disqualified.json", docs_data / "disqualified.json", disqualified),
        ("docs/data/m1max_receipt.json", docs_data / "m1max_receipt.json", receipt),
        ("docs/data/constants.json", docs_data / "constants.json", constants),
    )
    written: list[str] = []
    for rel, path, payload in json_outputs:
        _write_json(path, payload)
        written.append(rel)

    readme_en_path = root / "README.md"
    readme_zh_path = root / "README.zh-CN.md"
    readme_en_path.write_text(en_rendered, encoding="utf-8")
    written.append("README.md")
    readme_zh_path.write_text(zh_rendered, encoding="utf-8")
    written.append("README.zh-CN.md")

    return {
        "written": written,
        "is_mock_used": is_mock_used,
        "total_entries": len(entries),
        "hero_gif_present": hero_gif_present,
    }
