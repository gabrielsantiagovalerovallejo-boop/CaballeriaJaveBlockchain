#!/usr/bin/env python3
"""Verify Proof of Spend chart-of-accounts codes match across spec, JSON Schema and JS."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

MD_CODE_RE = re.compile(r"^\|\s*`([A-Z0-9_]+)`\s*\|", re.MULTILINE)
JS_REGISTRY_RE = re.compile(r"CHART_REGISTRY\s*=\s*Object\.freeze\(\{([\s\S]*?)\}\)", re.MULTILINE)
JS_KEY_RE = re.compile(r"^\s*([A-Z0-9_]+)\s*:", re.MULTILINE)


def parse_spec_charts(md_text: str) -> set[str]:
    marker = "## 8. Chart registry"
    start = md_text.find(marker)
    if start == -1:
        return set()
    rest = md_text[start + len(marker) :]
    nxt = rest.find("\n## ")
    section = rest if nxt == -1 else rest[:nxt]
    return set(MD_CODE_RE.findall(section))


def parse_schema_charts(schema: dict) -> set[str]:
    enum_vals = schema.get("$defs", {}).get("chartCode", {}).get("enum", [])
    return set(enum_vals) if isinstance(enum_vals, list) else set()


def parse_js_charts(js_text: str) -> set[str]:
    match = JS_REGISTRY_RE.search(js_text)
    if not match:
        return set()
    return set(JS_KEY_RE.findall(match.group(1)))


def check_charts_parity(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []
    spec_path = repo_root / "docs" / "proof-of-spend.md"
    schema_path = repo_root / "docs" / "schemas" / "proof-of-spend-v1.schema.json"
    js_path = repo_root / "examples" / "lib" / "report.mjs"

    spec_charts = parse_spec_charts(spec_path.read_text(encoding="utf-8"))
    schema_charts = parse_schema_charts(json.loads(schema_path.read_text(encoding="utf-8")))
    js_charts = parse_js_charts(js_path.read_text(encoding="utf-8"))

    if not spec_charts:
        return [f"{spec_path}: no chart codes found under section 8"]

    if spec_charts != schema_charts:
        errors.append(
            f"Chart registry mismatch (spec vs JSON Schema): "
            f"only_spec={sorted(spec_charts - schema_charts)}, "
            f"only_schema={sorted(schema_charts - spec_charts)}"
        )

    if spec_charts != js_charts:
        errors.append(
            f"Chart registry mismatch (spec vs JS CHART_REGISTRY): "
            f"only_spec={sorted(spec_charts - js_charts)}, "
            f"only_js={sorted(js_charts - spec_charts)}"
        )

    return errors


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    root = Path(args[0]).resolve() if args else REPO_ROOT
    errors = check_charts_parity(root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print("Chart of accounts registry matches across docs/proof-of-spend.md, JSON Schema and JS.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
