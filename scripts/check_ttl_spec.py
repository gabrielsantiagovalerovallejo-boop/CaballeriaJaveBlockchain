#!/usr/bin/env python3
"""Verify shared TTL constants match across packages/common/src/ttl.rs, docs and JS."""

from __future__ import annotations

import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

DAY_RE = re.compile(r"pub\s+const\s+DAY_IN_LEDGERS\s*:\s*u32\s*=\s*([0-9_]+)\s*;")
THRESH_RE = re.compile(r"pub\s+const\s+BUMP_THRESHOLD\s*:\s*u32\s*=\s*(\d+)\s*\*\s*DAY_IN_LEDGERS\s*;")
BUMP_TO_RE = re.compile(r"pub\s+const\s+BUMP_TO\s*:\s*u32\s*=\s*(\d+)\s*\*\s*DAY_IN_LEDGERS\s*;")
DOC_ROW_RE = re.compile(
    r"\|\s*`(BUMP_THRESHOLD|BUMP_TO)`\s*\|\s*(\d+)\s+days\s+\(([0-9,]+)\s+ledgers\)\s*\|"
)
JS_DAY_RE = re.compile(r"const\s+LEDGERS_PER_DAY\s*=\s*([0-9_]+)\s*;")


def parse_rust_ttl(text: str) -> dict[str, int]:
    day_m = DAY_RE.search(text)
    thresh_m = THRESH_RE.search(text)
    bump_m = BUMP_TO_RE.search(text)
    if not (day_m and thresh_m and bump_m):
        return {}
    day = int(day_m.group(1).replace("_", ""))
    thresh_days = int(thresh_m.group(1))
    bump_days = int(bump_m.group(1))
    return {
        "day_in_ledgers": day,
        "threshold_days": thresh_days,
        "threshold_ledgers": thresh_days * day,
        "bump_to_days": bump_days,
        "bump_to_ledgers": bump_days * day,
    }


def check_ttl_parity(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []
    rust_path = repo_root / "packages" / "common" / "src" / "ttl.rs"
    doc_path = repo_root / "docs" / "storage-and-ttl.md"
    js_path = repo_root / "examples" / "lib" / "rpc-health.mjs"

    rust_ttl = parse_rust_ttl(rust_path.read_text(encoding="utf-8"))
    if not rust_ttl:
        return [f"{rust_path}: could not parse DAY_IN_LEDGERS, BUMP_THRESHOLD and BUMP_TO"]

    doc_rows = {
        name: (int(days), int(ledgers.replace(",", "")))
        for name, days, ledgers in DOC_ROW_RE.findall(doc_path.read_text(encoding="utf-8"))
    }
    expected_doc = {
        "BUMP_THRESHOLD": (rust_ttl["threshold_days"], rust_ttl["threshold_ledgers"]),
        "BUMP_TO": (rust_ttl["bump_to_days"], rust_ttl["bump_to_ledgers"]),
    }
    for name, expected in expected_doc.items():
        actual = doc_rows.get(name)
        if actual != expected:
            errors.append(
                f"docs/storage-and-ttl.md {name} mismatch: expected {expected}, found {actual}"
            )

    js_match = JS_DAY_RE.search(js_path.read_text(encoding="utf-8"))
    if not js_match:
        errors.append(f"{js_path}: missing LEDGERS_PER_DAY constant")
    else:
        js_day = int(js_match.group(1).replace("_", ""))
        if js_day != rust_ttl["day_in_ledgers"]:
            errors.append(
                f"LEDGERS_PER_DAY mismatch: ttl.rs={rust_ttl['day_in_ledgers']} vs rpc-health.mjs={js_day}"
            )

    return errors


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    root = Path(args[0]).resolve() if args else REPO_ROOT
    errors = check_ttl_parity(root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print("Shared TTL policy constants match across ttl.rs, docs/storage-and-ttl.md and JS.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
