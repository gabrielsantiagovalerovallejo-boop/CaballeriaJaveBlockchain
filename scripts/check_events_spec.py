#!/usr/bin/env python3
"""Verify Proof of Spend event names and fields stay aligned across Rust, JSON Schema and JS."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

RUST_EVENT_RE = re.compile(
    r"#\[contractevent\][\s\S]*?pub\s+struct\s+([A-Z][A-Za-z0-9_]*)\s*\{([\s\S]*?)\}",
    re.MULTILINE,
)
RUST_FIELD_RE = re.compile(r"^\s*pub\s+([a-z][a-z0-9_]*)\s*:", re.MULTILINE)
JS_EVENTS_RE = re.compile(r"PROOF_OF_SPEND_EVENTS\s*=\s*Object\.freeze\(\[(.*?)\]\)", re.DOTALL)
JS_STR_RE = re.compile(r"['\"]([a-z0-9_]+)['\"]")


def to_snake_case(name: str) -> str:
    return re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()


def parse_rust_events(text: str) -> dict[str, set[str]]:
    events: dict[str, set[str]] = {}
    for struct_name, body in RUST_EVENT_RE.findall(text):
        event_name = to_snake_case(struct_name)
        fields = set(RUST_FIELD_RE.findall(body))
        events[event_name] = fields
    return events


def parse_schema_events(schema: dict) -> dict[str, set[str]]:
    events: dict[str, set[str]] = {}
    for def_obj in schema.get("$defs", {}).values():
        if not isinstance(def_obj, dict):
            continue
        props = def_obj.get("properties", {})
        type_prop = props.get("type", {})
        if isinstance(type_prop, dict) and "const" in type_prop:
            events[type_prop["const"]] = {k for k in props if k != "type"}
    return events


def parse_js_events(text: str) -> set[str]:
    match = JS_EVENTS_RE.search(text)
    if not match:
        return set()
    return set(JS_STR_RE.findall(match.group(1)))


def check_events_parity(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []
    rust_path = repo_root / "contracts" / "budget-treasury" / "src" / "events.rs"
    schema_path = repo_root / "docs" / "schemas" / "proof-of-spend-v1.schema.json"
    js_path = repo_root / "examples" / "lib" / "proof-of-spend.mjs"

    rust_events = parse_rust_events(rust_path.read_text(encoding="utf-8"))
    schema_events = parse_schema_events(json.loads(schema_path.read_text(encoding="utf-8")))
    js_events = parse_js_events(js_path.read_text(encoding="utf-8"))

    if not rust_events:
        return [f"{rust_path}: no #[contractevent] structs found"]

    if set(rust_events) != set(schema_events):
        errors.append(
            f"Event name mismatch (Rust vs JSON Schema): "
            f"only_rust={sorted(set(rust_events) - set(schema_events))}, "
            f"only_schema={sorted(set(schema_events) - set(rust_events))}"
        )

    if set(rust_events) != js_events:
        errors.append(
            f"Event name mismatch (Rust vs JS PROOF_OF_SPEND_EVENTS): "
            f"only_rust={sorted(set(rust_events) - js_events)}, "
            f"only_js={sorted(js_events - set(rust_events))}"
        )

    for event_name, rust_fields in sorted(rust_events.items()):
        if event_name not in schema_events:
            continue
        schema_fields = schema_events[event_name]
        if rust_fields != schema_fields:
            errors.append(
                f"Event '{event_name}' field mismatch (Rust vs JSON Schema): "
                f"missing_in_schema={sorted(rust_fields - schema_fields)}, "
                f"extra_in_schema={sorted(schema_fields - rust_fields)}"
            )

    return errors


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    root = Path(args[0]).resolve() if args else REPO_ROOT
    errors = check_events_parity(root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print("Proof of Spend events and fields match across Rust, JSON Schema and JS.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
