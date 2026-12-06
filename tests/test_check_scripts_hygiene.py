import tempfile
import unittest
from pathlib import Path

from scripts import check_scripts_hygiene


class CheckScriptsHygieneTests(unittest.TestCase):
    def test_repository_hygiene_passes(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_scripts_hygiene.check_scripts_hygiene(repo_root), [])

    def test_detects_orphaned_verifier_missing_shebang_space_makefile_and_bad_json(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".github" / "workflows").mkdir(parents=True, exist_ok=True)
            (root / "scripts").mkdir(parents=True, exist_ok=True)
            (root / "examples" / "fixtures").mkdir(parents=True, exist_ok=True)
            (root / "docs").mkdir(parents=True, exist_ok=True)

            (root / ".github" / "workflows" / "ci.yml").write_text("jobs: {}\n", encoding="utf-8")
            (root / "Makefile").write_text(
                "check-demo:\n"
                "  python -B scripts/check_demo.py\n"
                "check-all:\n",
                encoding="utf-8",
            )
            (root / "docs" / "cli-tools.md").write_text("# CLI Tools\n", encoding="utf-8")
            (root / "examples" / "package.json").write_text('{"scripts": {}}\n', encoding="utf-8")
            (root / "scripts" / "check_demo.py").write_text("print('ok')\n", encoding="utf-8")
            broken_shell = root / "scripts" / "broken.sh"
            broken_shell.write_text(
                "#!/usr/bin/env bash\nset -euo pipefail\nif then\n",
                encoding="utf-8",
            )
            broken_shell.chmod(0o755)
            noexec_shell = root / "scripts" / "noexec.sh"
            noexec_shell.write_text(
                "#!/usr/bin/env bash\nset -euo pipefail\necho ok\n",
                encoding="utf-8",
            )
            noexec_shell.chmod(0o644)
            (root / "examples" / "demo-cli.mjs").write_text("console.log('hi');\n", encoding="utf-8")
            (root / "examples" / "fixtures" / "broken.json").write_text("{bad json", encoding="utf-8")

            errors = check_scripts_hygiene.check_scripts_hygiene(root)
            joined = "\n".join(errors)
            self.assertIn("space-indented line detected", joined)
            self.assertIn("scripts/check_demo.py: not wired into .github/workflows/ci.yml", joined)
            self.assertIn("scripts/check_demo.py: not documented in docs/cli-tools.md", joined)
            self.assertIn("examples/demo-cli.mjs: missing `#!/usr/bin/env node` shebang", joined)
            self.assertIn("examples/demo-cli.mjs: missing script alias in examples/package.json", joined)
            self.assertIn("examples/demo-cli.mjs: not documented in docs/cli-tools.md", joined)
            self.assertIn("examples/fixtures/broken.json: invalid JSON", joined)
            self.assertIn("scripts/broken.sh: Bash syntax check failed", joined)
            self.assertIn("scripts/noexec.sh: missing executable owner bit", joined)


if __name__ == "__main__":
    unittest.main()
