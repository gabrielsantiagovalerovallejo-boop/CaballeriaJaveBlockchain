#!/usr/bin/env python3
"""Verify that pinned Rust toolchain and Stellar CLI versions stay in sync across config files."""

from __future__ import annotations

import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

RUST_TOML_RE = re.compile(r'^\s*channel\s*=\s*"([^"]+)"\s*$', re.MULTILINE)
WORKFLOW_RUST_RE = re.compile(r'^\s*RUST_TOOLCHAIN:\s*["\']?([^\s"\']+)["\']?\s*$', re.MULTILINE)
WORKFLOW_CLI_RE = re.compile(r'^\s*STELLAR_CLI_VERSION:\s*["\']?([^\s"\']+)["\']?\s*$', re.MULTILINE)


def extract_version(path: Path, pattern: re.Pattern[str], label: str) -> tuple[str | None, str | None]:
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as exc:
        return None, f"{path}: could not read file ({exc})"
    match = pattern.search(text)
    if not match:
        return None, f"{path}: missing {label}"
    return match.group(1), None


def check_toolchain_sync(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []

    rust_toml = repo_root / "rust-toolchain.toml"
    ci_yml = repo_root / ".github" / "workflows" / "ci.yml"
    release_yml = repo_root / ".github" / "workflows" / "release.yml"

    toml_rust, err = extract_version(rust_toml, RUST_TOML_RE, "channel")
    if err:
        errors.append(err)
    ci_rust, err = extract_version(ci_yml, WORKFLOW_RUST_RE, "RUST_TOOLCHAIN")
    if err:
        errors.append(err)
    rel_rust, err = extract_version(release_yml, WORKFLOW_RUST_RE, "RUST_TOOLCHAIN")
    if err:
        errors.append(err)

    rust_versions = {
        "rust-toolchain.toml": toml_rust,
        ".github/workflows/ci.yml": ci_rust,
        ".github/workflows/release.yml": rel_rust,
    }
    present_rust = {v for v in rust_versions.values() if v is not None}
    if len(present_rust) > 1:
        errors.append(f"RUST_TOOLCHAIN drift detected: {rust_versions}")

    ci_cli, err = extract_version(ci_yml, WORKFLOW_CLI_RE, "STELLAR_CLI_VERSION")
    if err:
        errors.append(err)
    rel_cli, err = extract_version(release_yml, WORKFLOW_CLI_RE, "STELLAR_CLI_VERSION")
    if err:
        errors.append(err)

    if ci_cli and rel_cli and ci_cli != rel_cli:
        errors.append(
            f"STELLAR_CLI_VERSION drift detected: ci.yml={ci_cli!r} vs release.yml={rel_cli!r}"
        )

    return errors


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    root = Path(args[0]).resolve() if args else REPO_ROOT
    errors = check_toolchain_sync(root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print("Pinned Rust toolchain and Stellar CLI versions are in sync.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
