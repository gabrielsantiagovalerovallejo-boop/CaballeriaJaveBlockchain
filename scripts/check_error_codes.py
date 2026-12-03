#!/usr/bin/env python3
"""Verify that budget-treasury error codes match across Rust, TypeScript bindings and README."""

from __future__ import annotations

import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

RUST_ENUM_RE = re.compile(r"pub\s+enum\s+Error\s*\{(.*?)\}", re.DOTALL)
RUST_VARIANT_RE = re.compile(r"^\s*([A-Z][A-Za-z0-9_]*)\s*=\s*(\d+)\s*,?\s*$", re.MULTILINE)
TS_ERRORS_RE = re.compile(r"export\s+const\s+Errors\s*=\s*\{(.*?)\n\}", re.DOTALL)
TS_ENTRY_RE = re.compile(r'^\s*(\d+)\s*:\s*\{\s*message\s*:\s*"([A-Z][A-Za-z0-9_]*)"\s*\}', re.MULTILINE)
README_ERR_RE = re.compile(r"`([A-Z][A-Za-z0-9_]*)`\s*\((\d+)\)")


def parse_rust_errors(text: str) -> dict[int, str]:
    match = RUST_ENUM_RE.search(text)
    if not match:
        return {}
    return {int(code): name for name, code in RUST_VARIANT_RE.findall(match.group(1))}


def parse_ts_errors(text: str) -> dict[int, str]:
    match = TS_ERRORS_RE.search(text)
    if not match:
        return {}
    return {int(code): name for code, name in TS_ENTRY_RE.findall(match.group(1))}


def parse_readme_errors(text: str) -> dict[int, str]:
    return {int(code): name for name, code in README_ERR_RE.findall(text)}


def check_error_code_parity(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []
    rust_path = repo_root / "contracts" / "budget-treasury" / "src" / "types.rs"
    ts_path = repo_root / "bindings" / "typescript" / "budget-treasury" / "src" / "index.ts"
    readme_path = repo_root / "contracts" / "budget-treasury" / "README.md"

    rust_codes = parse_rust_errors(rust_path.read_text(encoding="utf-8"))
    ts_codes = parse_ts_errors(ts_path.read_text(encoding="utf-8"))
    readme_codes = parse_readme_errors(readme_path.read_text(encoding="utf-8"))

    if not rust_codes:
        return [f"{rust_path}: no Error enum variants found"]
    if not ts_codes:
        return [f"{ts_path}: no Errors entries found"]

    if rust_codes != ts_codes:
        only_rust = sorted(set(rust_codes.items()) - set(ts_codes.items()))
        only_ts = sorted(set(ts_codes.items()) - set(rust_codes.items()))
        errors.append(
            f"Rust vs TypeScript Error code mismatch: only_in_rust={only_rust}, only_in_ts={only_ts}"
        )

    for code, name in sorted(readme_codes.items()):
        if rust_codes.get(code) != name:
            errors.append(
                f"README documents {name} ({code}), but Rust defines {rust_codes.get(code)!r} for code {code}"
            )

    return errors


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    root = Path(args[0]).resolve() if args else REPO_ROOT
    errors = check_error_code_parity(root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print("budget-treasury error codes match across Rust, TypeScript bindings and README.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
