#!/usr/bin/env python3
"""Verify that deployed contract DataKey variants stay documented in docs/storage-and-ttl.md."""

from __future__ import annotations

import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

RUST_DATAKEY_RE = re.compile(r"pub\s+enum\s+DataKey\s*\{([\s\S]*?)\}", re.MULTILINE)
RUST_VARIANT_RE = re.compile(r"^\s*([A-Z][A-Za-z0-9_]*)(?:\([^)]*\))?\s*,?\s*$", re.MULTILINE)
MD_BACKTICK_VARIANT_RE = re.compile(r"`([A-Z][A-Za-z0-9_]*)(?:\([^)]*\))?`")


def parse_rust_datakeys(text: str) -> set[str]:
    match = RUST_DATAKEY_RE.search(text)
    if not match:
        return set()
    return set(RUST_VARIANT_RE.findall(match.group(1)))


def parse_doc_section_datakeys(doc_text: str, heading: str) -> set[str]:
    marker = f"## {heading}"
    start = doc_text.find(marker)
    if start == -1:
        return set()
    rest = doc_text[start + len(marker) :]
    next_heading = rest.find("\n## ")
    section = rest if next_heading == -1 else rest[:next_heading]

    variants: set[str] = set()
    for line in section.splitlines():
        if not line.lstrip().startswith("|"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if not cells or cells[0] in ("Key", "---"):
            continue
        variants.update(MD_BACKTICK_VARIANT_RE.findall(cells[0]))
    return variants


def check_storage_keys(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []
    doc_path = repo_root / "docs" / "storage-and-ttl.md"
    doc_text = doc_path.read_text(encoding="utf-8")

    targets = [
        (
            "budget-treasury",
            repo_root / "contracts" / "budget-treasury" / "src" / "storage.rs",
            "Layout of `budget-treasury`",
        ),
        (
            "kyc-registry",
            repo_root / "contracts" / "kyc-registry" / "src" / "lib.rs",
            "Layout of `kyc-registry`",
        ),
    ]

    for name, rust_path, heading in targets:
        rust_keys = parse_rust_datakeys(rust_path.read_text(encoding="utf-8"))
        doc_keys = parse_doc_section_datakeys(doc_text, heading)
        if not rust_keys:
            errors.append(f"{rust_path}: no DataKey variants found")
            continue
        if rust_keys != doc_keys:
            errors.append(
                f"{name} DataKey mismatch (Rust vs docs/storage-and-ttl.md): "
                f"undocumented={sorted(rust_keys - doc_keys)}, "
                f"stale_in_docs={sorted(doc_keys - rust_keys)}"
            )

    return errors


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    root = Path(args[0]).resolve() if args else REPO_ROOT
    errors = check_storage_keys(root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print("budget-treasury and kyc-registry DataKey variants match docs/storage-and-ttl.md.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
