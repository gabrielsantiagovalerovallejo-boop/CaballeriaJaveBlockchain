#!/usr/bin/env python3
"""Validate Proof of Spend JSON Schemas and check repository fixtures against them."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent


def load_json(path: Path) -> tuple[object | None, str | None]:
    try:
        return json.loads(path.read_text(encoding="utf-8")), None
    except (OSError, json.JSONDecodeError) as exc:
        return None, f"{path}: invalid JSON ({exc})"


def resolve_ref(schema: dict, node: dict) -> dict:
    ref = node.get("$ref")
    if not isinstance(ref, str) or not ref.startswith("#/$defs/"):
        return node
    name = ref.split("/", 2)[2]
    return schema.get("$defs", {}).get(name, {})


def check_value_against_def(value: object, def_node: dict, schema: dict, label: str) -> list[str]:
    node = resolve_ref(schema, def_node)
    if "const" in node and value != node["const"]:
        return [f"{label}: expected constant {node['const']!r}, got {value!r}"]
    if "enum" in node and value not in node["enum"]:
        return [f"{label}: value {value!r} not in allowed enum {node['enum']!r}"]
    if "oneOf" in node:
        for branch in node["oneOf"]:
            if not check_value_against_def(value, branch, schema, label):
                return []
        return [f"{label}: value {value!r} did not match any oneOf branch"]

    expected_type = node.get("type")
    if isinstance(expected_type, list):
        allowed = set(expected_type)
    elif isinstance(expected_type, str):
        allowed = {expected_type}
    else:
        allowed = set()

    if allowed:
        type_ok = (
            ("null" in allowed and value is None)
            or ("boolean" in allowed and isinstance(value, bool))
            or ("integer" in allowed and isinstance(value, int) and not isinstance(value, bool))
            or ("string" in allowed and isinstance(value, str))
            or ("array" in allowed and isinstance(value, list))
            or ("object" in allowed and isinstance(value, dict))
        )
        if not type_ok:
            return [f"{label}: expected type {sorted(allowed)}, got {type(value).__name__}"]

    if isinstance(value, str):
        if "minLength" in node and len(value) < node["minLength"]:
            return [f"{label}: string shorter than minLength {node['minLength']}"]
        if "pattern" in node and not re.match(node["pattern"], value):
            return [f"{label}: string {value!r} does not match pattern {node['pattern']!r}"]
    if isinstance(value, int) and not isinstance(value, bool):
        if "minimum" in node and value < node["minimum"]:
            return [f"{label}: integer {value} below minimum {node['minimum']}"]
    return []


def validate_event_bundle(bundle: object, schema: dict, source: str = "<bundle>") -> list[str]:
    errors: list[str] = []
    if not isinstance(bundle, dict) or not isinstance(bundle.get("events"), list):
        return [f"{source}: expected an object with an 'events' array"]

    defs = schema.get("$defs", {})
    by_type: dict[str, dict] = {}
    for def_obj in defs.values():
        if isinstance(def_obj, dict):
            type_prop = def_obj.get("properties", {}).get("type", {})
            if isinstance(type_prop, dict) and "const" in type_prop:
                by_type[type_prop["const"]] = def_obj

    for idx, evt in enumerate(bundle["events"]):
        prefix = f"{source}:events[{idx}]"
        if not isinstance(evt, dict):
            errors.append(f"{prefix}: expected an object")
            continue
        evt_type = evt.get("type")
        if evt_type not in by_type:
            errors.append(f"{prefix}: unknown event type {evt_type!r}")
            continue
        spec = by_type[evt_type]
        for req in spec.get("required", []):
            if req not in evt:
                errors.append(f"{prefix}: missing required field {req!r}")
        props = spec.get("properties", {})
        for key, val in evt.items():
            if key in props:
                errors.extend(check_value_against_def(val, props[key], schema, f"{prefix}.{key}"))

    return errors


def check_repository_schemas(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []
    schemas_dir = repo_root / "docs" / "schemas"
    pos_schema_path = schemas_dir / "proof-of-spend-v1.schema.json"
    man_schema_path = schemas_dir / "deployment-manifest.schema.json"

    pos_schema, err = load_json(pos_schema_path)
    if err:
        errors.append(err)
    elif not isinstance(pos_schema, dict) or "$schema" not in pos_schema or "$defs" not in pos_schema:
        errors.append(f"{pos_schema_path}: missing $schema or $defs")

    man_schema, err = load_json(man_schema_path)
    if err:
        errors.append(err)
    elif not isinstance(man_schema, dict) or "$schema" not in man_schema or "$defs" not in man_schema:
        errors.append(f"{man_schema_path}: missing $schema or $defs")

    if isinstance(pos_schema, dict):
        fixture_path = repo_root / "examples" / "fixtures" / "sample-events.json"
        fixture, err = load_json(fixture_path)
        if err:
            errors.append(err)
        else:
            errors.extend(validate_event_bundle(fixture, pos_schema, source=str(fixture_path)))

    return errors


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    root = Path(args[0]).resolve() if args else REPO_ROOT
    errors = check_repository_schemas(root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print("Validated JSON Schemas and Proof of Spend fixtures successfully.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
