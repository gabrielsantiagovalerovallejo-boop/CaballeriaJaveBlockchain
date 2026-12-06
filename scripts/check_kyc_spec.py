#!/usr/bin/env python3
"""Verify kyc-registry public functions and events match README and docs/events.md."""

from __future__ import annotations

import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

CONTRACT_IMPL_RE = re.compile(r"#\[contractimpl\]\s*impl[^{]*\{([\s\S]*?)\n\}", re.MULTILINE)
FN_NAME_RE = re.compile(r"^\s*(?:pub\s+)?fn\s+([a-z_][a-z0-9_]*)\s*\(", re.MULTILINE)
README_FN_RE = re.compile(r"^\|\s*`([a-z_][a-z0-9_]*)\([^\`]*\)`\s*\|", re.MULTILINE)
INTERFACE_RE = re.compile(r"pub\s+trait\s+KycRegistryInterface\s*\{([\s\S]*?)\n\}", re.MULTILINE)
CONTRACT_META_RE = re.compile(r'contractmeta!\(key\s*=\s*"event_schema",\s*val\s*=\s*"([^"]+)"\s*\)')
EXPECTED_EVENT_SCHEMA = "kyc-registry/1"
EVENT_NAME_RE = re.compile(r"^pub\s+struct\s+([A-Z][A-Za-z0-9_]*)\s*\{", re.MULTILINE)
EVENT_DOC_RE = re.compile(r"^\|\s*`([A-Z][A-Za-z0-9_]*)`\s*\|", re.MULTILINE)
EVENT_FIELD_RE = re.compile(r"^\s*pub\s+([a-z][a-z0-9_]*)\s*:", re.MULTILINE)


def parse_rust_kyc_functions(lib_text: str) -> set[str]:
    fns: set[str] = set()
    for block in CONTRACT_IMPL_RE.findall(lib_text):
        fns.update(FN_NAME_RE.findall(block))
    return fns


def parse_readme_kyc_functions(readme_text: str) -> set[str]:
    return set(README_FN_RE.findall(readme_text))


def check_kyc_parity(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []
    lib_path = repo_root / "contracts" / "kyc-registry" / "src" / "lib.rs"
    events_path = repo_root / "contracts" / "kyc-registry" / "src" / "events.rs"
    readme_path = repo_root / "contracts" / "kyc-registry" / "README.md"
    docs_events_path = repo_root / "docs" / "events.md"

    lib_text = lib_path.read_text(encoding="utf-8")
    event_schemas = CONTRACT_META_RE.findall(lib_text)
    if event_schemas != [EXPECTED_EVENT_SCHEMA]:
        errors.append(
            f"{lib_path}: expected exactly one event_schema metadata declaration "
            f"with value {EXPECTED_EVENT_SCHEMA!r}; found {event_schemas!r}"
        )
    rust_fns = parse_rust_kyc_functions(lib_text)
    readme_fns = parse_readme_kyc_functions(readme_path.read_text(encoding="utf-8"))
    interface_blocks = INTERFACE_RE.findall(
        (repo_root / "packages" / "common" / "src" / "kyc.rs").read_text(encoding="utf-8")
    )
    if len(interface_blocks) != 1:
        errors.append("packages/common/src/kyc.rs: expected exactly one KycRegistryInterface trait")
    else:
        interface_fns = set(FN_NAME_RE.findall(interface_blocks[0]))
        missing_interface_fns = sorted(interface_fns - rust_fns)
        if missing_interface_fns:
            errors.append(
                f"kyc-registry contract is missing shared interface function(s): {missing_interface_fns}"
            )

    if not rust_fns:
        errors.append(f"{lib_path}: no #[contractimpl] functions found")
    elif rust_fns != readme_fns:
        errors.append(
            f"kyc-registry function mismatch (Rust vs README): "
            f"undocumented={sorted(rust_fns - readme_fns)}, "
            f"stale_in_readme={sorted(readme_fns - rust_fns)}"
        )

    events_text = events_path.read_text(encoding="utf-8")
    event_names = set(EVENT_NAME_RE.findall(events_text))
    event_fields = set(EVENT_FIELD_RE.findall(events_text))
    docs_events = docs_events_path.read_text(encoding="utf-8")
    marker = "## `kyc-registry`"
    start = docs_events.find(marker)
    if start == -1:
        errors.append(f"{docs_events_path}: missing '## `kyc-registry`' section")
    else:
        rest = docs_events[start + len(marker) :]
        nxt = rest.find("\n## ")
        section = rest if nxt == -1 else rest[:nxt]
        documented_events = set(EVENT_DOC_RE.findall(section))
        missing_events = sorted(event_names - documented_events)
        if missing_events:
            errors.append(
                f"docs/events.md kyc-registry section missing event(s): {missing_events}"
            )
        missing_fields = sorted(f for f in event_fields if f not in section)
        if missing_fields:
            errors.append(
                f"docs/events.md kyc-registry section missing event field(s): {missing_fields}"
            )

    return errors


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    root = Path(args[0]).resolve() if args else REPO_ROOT
    errors = check_kyc_parity(root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print("kyc-registry functions and events match README and docs/events.md.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
