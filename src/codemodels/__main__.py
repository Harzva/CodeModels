"""Primary `python3 -m codemodels` and `codemodels` CLI entrypoint."""

from __future__ import annotations

from typing import Optional, Sequence

from zth.cli import main as _zth_main


def main(argv: Optional[Sequence[str]] = None) -> int:
    return _zth_main(list(argv) if argv is not None else None, prog="codemodels")


if __name__ == "__main__":
    raise SystemExit(main())
