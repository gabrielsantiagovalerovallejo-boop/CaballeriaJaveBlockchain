#!/usr/bin/env python3
"""Compare the public TypeScript invocation API without comparing deploy-only XDR specs."""

from __future__ import annotations

import re
import sys
from pathlib import Path

INTERFACE_RE = re.compile(r"export interface Client\\s*\\{([\\s\\S]*?)\\n\\}", re.MULTILINE)
METHOD_RE = re.compile(r"^\\s{2}([a-z][a-z0-9_]*):\\s*(.+?)\\s*$", re.MULTILINE)
ERRORS_RE = re.compile(r"export\\s+const\\s+Errors\\s*=\\s*\\{(.*?)\\n\\}", re.DOTALL)
ERROR_ENTRY_RE = re.compile(r'^\\s*(\\d+)\\s*:\\s*\\{\\s*message\\s*:\\s*"([A-Z][A-Za-z0-9_]*)"\\s*\\}', re.MULTILINE)


def parse_methods(source: str) -> dict[str, str]:
    match = INTERFACE_RE.search(source)
    if not match:
        return {}
    return {
        name: re.sub(r"\\s+", " ", signature).strip()
        for name, signature in METHOD_RE.findall(match.group(1))
    }


def parse_errors(source: str) -> dict[int, str]:
    match = ERRORS_RE.search(source)
    if not match:
        return {}
    return {int(code): name for code, name in ERROR_ENTRY_RE.findall(match.group(1))}


def check_bindings(generated: Path, committed: Path) -> list[str]:
    generated_text = generated.read_text(encoding="utf-8")
    committed_text = committed.read_text(encoding="utf-8")
    errors: list[str] = []

    generated_methods = parse_methods(generated_text)
    committed_methods = parse_methods(committed_text)
    if not generated_methods:
        errors.append(f"{generated}: no public Client methods found")
    elif generated_methods != committed_methods:
        errors.append(
            "TypeScript invocation method mismatch: "
            f"generated_only={sorted(set(generated_methods) - set(committed_methods))}, "
            f"committed_only={sorted(set(committed_methods) - set(generated_methods))}, "
            f"changed={sorted(name for name in generated_methods.keys() & committed_methods.keys() if generated_methods[name] != committed_methods[name])}"
        )

    generated_errors = parse_errors(generated_text)
    committed_errors = parse_errors(committed_text)
    if generated_errors != committed_errors:
        errors.append(
            "TypeScript error-code mismatch: "
            f"generated={generated_errors}, committed={committed_errors}"
        )
    return errors


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    if len(args) != 2:
        print("Usage: check_typescript_binding_api.py <generated-index.ts> <committed-index.ts>", file=sys.stderr)
        return 2
    errors = check_bindings(Path(args[0]), Path(args[1]))
    if errors:
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        return 1
    print("Committed TypeScript invocation methods and error codes match the generated contract.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
