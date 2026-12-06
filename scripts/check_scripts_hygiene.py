#!/usr/bin/env python3
"""Verify hygiene and CI/Makefile/documentation parity across repository scripts.

Checks:
1. Every verifier under scripts/ (check_*.py and validate_*.py) is wired into
   .github/workflows/ci.yml, Makefile (including check-all), and docs/cli-tools.md.
2. Every Node.js CLI under examples/*.mjs starts with `#!/usr/bin/env node`, has
   an entry in examples/package.json scripts, and is documented in docs/cli-tools.md.
3. Makefile contains no space-indented recipe lines (all recipes use tabs).
4. JSON files in deployments/, docs/schemas/, examples/fixtures/, and
   examples/package.json parse as valid JSON.
5. Shell scripts have a Bash shebang, strict mode, executable bit and valid syntax.
"""

from __future__ import annotations

import argparse
import json
import re
import stat
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

TARGET_HEADER_RE = re.compile(r"^([A-Za-z0-9_.-]+)\s*:(?!=)")


def _parse_makefile_targets(makefile_text: str) -> tuple[dict[str, str], str]:
    targets: dict[str, str] = {}
    check_all_prereqs = ""
    current_target: str | None = None

    for line in makefile_text.splitlines():
        if line.startswith("check-all:"):
            check_all_prereqs = line.split(":", 1)[1]
            current_target = "check-all"
            targets.setdefault(current_target, "")
            continue
        match = TARGET_HEADER_RE.match(line)
        if match and not line.startswith("."):
            current_target = match.group(1)
            targets.setdefault(current_target, "")
        elif current_target and line.startswith("\t"):
            targets[current_target] += line + "\n"

    return targets, check_all_prereqs


def check_scripts_hygiene(repo_root: Path = REPO_ROOT) -> list[str]:
    errors: list[str] = []

    ci_path = repo_root / ".github" / "workflows" / "ci.yml"
    makefile_path = repo_root / "Makefile"
    cli_docs_path = repo_root / "docs" / "cli-tools.md"
    pkg_json_path = repo_root / "examples" / "package.json"

    for required in (ci_path, makefile_path, cli_docs_path, pkg_json_path):
        if not required.is_file():
            errors.append(f"Missing required file: {required.relative_to(repo_root).as_posix()}")
    if errors:
        return errors

    ci_text = ci_path.read_text(encoding="utf-8")
    makefile_text = makefile_path.read_text(encoding="utf-8")
    cli_docs_text = cli_docs_path.read_text(encoding="utf-8")

    # 1. Makefile tab-only recipe check
    for lineno, line in enumerate(makefile_text.splitlines(), start=1):
        if line.startswith("  ") and not line.lstrip().startswith("#"):
            errors.append(f"Makefile:{lineno}: space-indented line detected (use tabs for recipes)")

    targets, check_all_prereqs = _parse_makefile_targets(makefile_text)
    check_all_set = set(check_all_prereqs.split())

    # 2. Every scripts/check_*.py and scripts/validate_*.py wired into CI, Makefile, and docs
    scripts_dir = repo_root / "scripts"
    verifier_scripts = sorted(
        p
        for p in scripts_dir.glob("*.py")
        if p.name.startswith("check_") or p.name.startswith("validate_")
    )
    for script in verifier_scripts:
        rel = f"scripts/{script.name}"
        if rel not in ci_text:
            errors.append(f"{rel}: not wired into .github/workflows/ci.yml")
        if rel not in cli_docs_text:
            errors.append(f"{rel}: not documented in docs/cli-tools.md")

        matching_targets = [t for t, body in targets.items() if rel in body]
        if not matching_targets:
            errors.append(f"{rel}: no Makefile target invokes this verifier")
        elif not any(t in check_all_set for t in matching_targets):
            errors.append(
                f"{rel}: Makefile target(s) {matching_targets} not included in check-all"
            )

    # 3. Every examples/*.mjs CLI has shebang, package.json script, and docs/cli-tools.md entry
    try:
        pkg = json.loads(pkg_json_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        errors.append(f"examples/package.json: invalid JSON ({exc})")
        pkg = {}

    npm_script_values = " ".join(str(v) for v in pkg.get("scripts", {}).values())
    examples_dir = repo_root / "examples"
    for cli in sorted(examples_dir.glob("*.mjs")):
        first_line = cli.read_text(encoding="utf-8").splitlines()[0] if cli.stat().st_size > 0 else ""
        if first_line.strip() != "#!/usr/bin/env node":
            errors.append(f"examples/{cli.name}: missing `#!/usr/bin/env node` shebang on line 1")
        if cli.name not in npm_script_values:
            errors.append(f"examples/{cli.name}: missing script alias in examples/package.json")
        if f"examples/{cli.name}" not in cli_docs_text:
            errors.append(f"examples/{cli.name}: not documented in docs/cli-tools.md")

    # 4. Validate shell script permissions and syntax
    for shell_script in sorted(scripts_dir.glob("*.sh")):
        rel = f"scripts/{shell_script.name}"
        lines = shell_script.read_text(encoding="utf-8").splitlines()
        if not lines or lines[0].strip() != "#!/usr/bin/env bash":
            errors.append(f"{rel}: missing Bash shebang on line 1")
        if "set -euo pipefail" not in lines:
            errors.append(f"{rel}: missing strict Bash mode (set -euo pipefail)")
        if not shell_script.stat().st_mode & stat.S_IXUSR:
            errors.append(f"{rel}: missing executable owner bit")
        result = subprocess.run(
            ["bash", "-n", str(shell_script)],
            capture_output=True, text=True, check=False,
        )
        if result.returncode != 0:
            detail = result.stderr.strip().splitlines()
            errors.append(f"{rel}: Bash syntax check failed ({detail[-1] if detail else 'unknown error'})")

    # 5. Validate JSON files across key directories
    json_globs = [
        repo_root / "deployments",
        repo_root / "docs" / "schemas",
        repo_root / "examples" / "fixtures",
    ]
    for directory in json_globs:
        if not directory.is_dir():
            continue
        for jf in sorted(directory.glob("*.json")):
            try:
                json.loads(jf.read_text(encoding="utf-8"))
            except json.JSONDecodeError as exc:
                errors.append(f"{jf.relative_to(repo_root).as_posix()}: invalid JSON ({exc})")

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

    errors = check_scripts_hygiene(args.root)
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1

    print("Repository scripts and CI hygiene check passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
