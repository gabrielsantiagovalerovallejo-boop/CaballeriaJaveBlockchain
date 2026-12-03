#!/usr/bin/env python3
"""Verify Cargo workspace consistency across contracts/* and packages/*.

Checks:
1. Root Cargo.toml defines workspace members, shared package metadata,
   soroban-sdk workspace dependency, and safe Soroban release profile settings
   (overflow-checks=true, panic="abort", opt-level="z", lto=true).
2. Every matched workspace member has a unique package name, matches the
   workspace Rust edition, never enables publish=true, and inherits
   soroban-sdk via `workspace = true` in both dependencies and dev-dependencies
   to prevent SDK version drift.
3. Every crate under contracts/* declares a `cdylib` target, has `src/lib.rs`,
   and includes a non-empty `README.md`.
"""

from __future__ import annotations

import argparse
import sys
import tomllib
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent


def _load_toml(path: Path) -> dict:
    with path.open("rb") as fh:
        return tomllib.load(fh)


def _check_soroban_dep(dep_spec: object, crate_rel: str, section: str, errors: list[str]) -> None:
    if not isinstance(dep_spec, dict) or dep_spec.get("workspace") is not True:
        errors.append(
            f"{crate_rel}: [{section}].soroban-sdk must use `workspace = true` to avoid SDK version drift"
        )


def check_cargo_workspace(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []
    root_toml_path = repo_root / "Cargo.toml"
    if not root_toml_path.is_file():
        return [f"Missing root Cargo.toml at {root_toml_path}"]

    try:
        root_doc = _load_toml(root_toml_path)
    except tomllib.TOMLDecodeError as exc:
        return [f"Invalid root Cargo.toml: {exc}"]

    workspace = root_doc.get("workspace")
    if not isinstance(workspace, dict):
        return ["Cargo.toml is missing [workspace] section"]

    members_globs = workspace.get("members")
    if not isinstance(members_globs, list) or not members_globs:
        errors.append("Cargo.toml [workspace].members must be a non-empty list")
        return errors

    ws_pkg = workspace.get("package", {})
    ws_edition = ws_pkg.get("edition")
    if not ws_edition:
        errors.append("Cargo.toml [workspace.package].edition must be set")

    ws_deps = workspace.get("dependencies", {})
    if "soroban-sdk" not in ws_deps:
        errors.append("Cargo.toml [workspace.dependencies] must pin soroban-sdk")

    # Release profile safety checks for Soroban WASM builds.
    release_profile = root_doc.get("profile", {}).get("release", {})
    if release_profile.get("overflow-checks") is not True:
        errors.append("Cargo.toml [profile.release].overflow-checks must be true")
    if release_profile.get("panic") != "abort":
        errors.append('Cargo.toml [profile.release].panic must be "abort"')
    if release_profile.get("opt-level") != "z":
        errors.append('Cargo.toml [profile.release].opt-level must be "z"')
    if release_profile.get("lto") is not True:
        errors.append("Cargo.toml [profile.release].lto must be true")

    member_dirs: list[Path] = []
    for pattern in members_globs:
        matched = sorted(p for p in repo_root.glob(pattern) if p.is_dir())
        if not matched:
            errors.append(f"Workspace member pattern '{pattern}' matched no directories")
        member_dirs.extend(matched)

    seen_names: dict[str, str] = {}

    for crate_dir in member_dirs:
        rel_dir = crate_dir.relative_to(repo_root).as_posix()
        manifest_path = crate_dir / "Cargo.toml"
        if not manifest_path.is_file():
            errors.append(f"{rel_dir}: missing Cargo.toml")
            continue

        try:
            doc = _load_toml(manifest_path)
        except tomllib.TOMLDecodeError as exc:
            errors.append(f"{rel_dir}/Cargo.toml: invalid TOML ({exc})")
            continue

        pkg = doc.get("package")
        if not isinstance(pkg, dict):
            errors.append(f"{rel_dir}/Cargo.toml: missing [package] table")
            continue

        name = pkg.get("name")
        if not isinstance(name, str) or not name.strip():
            errors.append(f"{rel_dir}/Cargo.toml: missing [package].name")
        elif name in seen_names:
            errors.append(
                f"{rel_dir}/Cargo.toml: duplicate package name '{name}' (already declared in {seen_names[name]})"
            )
        else:
            seen_names[name] = rel_dir

        edition = pkg.get("edition")
        edition_ok = (isinstance(edition, dict) and edition.get("workspace") is True) or (
            isinstance(edition, str) and ws_edition and edition == ws_edition
        )
        if not edition_ok:
            errors.append(
                f"{rel_dir}/Cargo.toml: [package].edition must inherit workspace or match '{ws_edition}'"
            )

        if pkg.get("publish") is True:
            errors.append(f"{rel_dir}/Cargo.toml: [package].publish must not be true")

        deps = doc.get("dependencies", {})
        if "soroban-sdk" in deps:
            _check_soroban_dep(deps["soroban-sdk"], f"{rel_dir}/Cargo.toml", "dependencies", errors)

        dev_deps = doc.get("dev-dependencies", {})
        if "soroban-sdk" in dev_deps:
            _check_soroban_dep(
                dev_deps["soroban-sdk"], f"{rel_dir}/Cargo.toml", "dev-dependencies", errors
            )

        if rel_dir.startswith("contracts/"):
            lib = doc.get("lib", {})
            crate_types = lib.get("crate-type", [])
            if not isinstance(crate_types, list) or "cdylib" not in crate_types:
                errors.append(
                    f'{rel_dir}/Cargo.toml: contract crate [lib].crate-type must include "cdylib"'
                )
            if not (crate_dir / "src" / "lib.rs").is_file():
                errors.append(f"{rel_dir}: missing src/lib.rs")
            readme = crate_dir / "README.md"
            if not readme.is_file() or not readme.read_text(encoding="utf-8").strip():
                errors.append(f"{rel_dir}: missing or empty README.md")

    return errors


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--root",
        type=Path,
        default=REPO_ROOT,
        help="Repository root directory (defaults to parent of scripts/)",
    )
    args = parser.parse_args(argv)

    errors = check_cargo_workspace(args.root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1

    print("Cargo workspace consistency check passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
