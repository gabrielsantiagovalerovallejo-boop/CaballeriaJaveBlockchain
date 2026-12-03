#!/usr/bin/env python3
"""Verify that all relative Markdown links in the repository resolve to existing paths."""

from __future__ import annotations

import re
import sys
from pathlib import Path
from urllib.parse import unquote

REPO_ROOT = Path(__file__).resolve().parent.parent
IGNORED_DIRS = {".git", "node_modules", "target", "dist", "__pycache__"}
IGNORED_FILES = {Path("docs/adr/template.md")}
LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
FENCE_RE = re.compile(r"^\s*(?:```|~~~)")
EXTERNAL_PREFIXES = ("http://", "https://", "mailto:", "tel:", "data:", "#")


def extract_relative_targets(markdown_text: str) -> list[tuple[int, str]]:
    """Return (line_number, relative_path) tuples outside fenced code blocks."""
    results: list[tuple[int, str]] = []
    in_fence = False
    for lineno, line in enumerate(markdown_text.splitlines(), start=1):
        if FENCE_RE.match(line):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        for match in LINK_RE.finditer(line):
            raw_target = match.group(1).strip()
            if raw_target.startswith("<") and raw_target.endswith(">"):
                raw_target = raw_target[1:-1].strip()
            if not raw_target or raw_target.startswith(EXTERNAL_PREFIXES):
                continue
            target_no_fragment = raw_target.split("#", 1)[0].split("?", 1)[0]
            if not target_no_fragment:
                continue
            results.append((lineno, unquote(target_no_fragment)))
    return results


def iter_markdown_files(root: Path) -> list[Path]:
    files: list[Path] = []
    for path in sorted(root.rglob("*.md")):
        rel = path.relative_to(root)
        if any(part in IGNORED_DIRS for part in rel.parts) or rel in IGNORED_FILES:
            continue
        files.append(path)
    return files


def check_file(md_path: Path, repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []
    text = md_path.read_text(encoding="utf-8")
    rel_file = md_path.relative_to(repo_root)
    for lineno, target in extract_relative_targets(text):
        resolved = (md_path.parent / target).resolve()
        if not resolved.exists():
            errors.append(f"{rel_file}:{lineno}: broken link target '{target}'")
    return errors


def check_repository(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []
    for md_file in iter_markdown_files(repo_root):
        errors.extend(check_file(md_file, repo_root=repo_root))
    return errors


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    root = Path(args[0]).resolve() if args else REPO_ROOT
    md_files = iter_markdown_files(root)
    errors = check_repository(root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print(f"Checked relative links across {len(md_files)} Markdown file(s): all OK.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
