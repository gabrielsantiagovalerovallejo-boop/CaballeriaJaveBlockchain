#!/usr/bin/env python3
"""Remove the generated TypeScript deploy helper; deployments must use audited CLI scripts."""

from __future__ import annotations

import sys
from pathlib import Path


def strip_deploy_helper(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    start = text.find("  static async deploy<")
    if start == -1:
        return
    end = text.find("  constructor(public readonly options", start)
    if end == -1:
        raise SystemExit(f"{path}: found Client.deploy but not the Client constructor")
    text = text[:start] + text[end:]
    path.write_text(text, encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    if len(args) != 1:
        print("Usage: strip_binding_deploy.py <typescript-index.ts>", file=sys.stderr)
        return 2
    strip_deploy_helper(Path(args[0]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
