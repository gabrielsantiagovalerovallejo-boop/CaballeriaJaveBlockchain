import tempfile
import unittest
from pathlib import Path

from scripts import check_cargo_workspace


class CheckCargoWorkspaceTests(unittest.TestCase):
    def test_repository_workspace_is_consistent(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_cargo_workspace.check_cargo_workspace(repo_root), [])

    def test_detects_sdk_drift_missing_cdylib_and_missing_readme(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "contracts" / "demo" / "src").mkdir(parents=True, exist_ok=True)
            (root / "contracts" / "demo" / "src" / "lib.rs").write_text("", encoding="utf-8")

            (root / "Cargo.toml").write_text(
                '[workspace]\n'
                'members = ["contracts/*"]\n'
                '[workspace.package]\n'
                'edition = "2021"\n'
                '[workspace.dependencies]\n'
                'soroban-sdk = "29.0.1"\n'
                '[profile.release]\n'
                'opt-level = "z"\n'
                'overflow-checks = true\n'
                'panic = "abort"\n'
                'lto = true\n',
                encoding="utf-8",
            )
            (root / "contracts" / "demo" / "Cargo.toml").write_text(
                '[package]\n'
                'name = "demo"\n'
                'edition.workspace = true\n'
                '[lib]\n'
                'crate-type = ["rlib"]\n'
                '[dependencies]\n'
                'soroban-sdk = "28.0.0"\n',
                encoding="utf-8",
            )

            errors = check_cargo_workspace.check_cargo_workspace(root)
            joined = "\n".join(errors)
            self.assertIn("soroban-sdk must use `workspace = true`", joined)
            self.assertIn('crate-type must include "cdylib"', joined)
            self.assertIn("missing or empty README.md", joined)

    def test_detects_unsafe_release_profile_and_publish_true(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "packages" / "helper" / "src").mkdir(parents=True, exist_ok=True)

            (root / "Cargo.toml").write_text(
                '[workspace]\n'
                'members = ["packages/*"]\n'
                '[workspace.package]\n'
                'edition = "2021"\n'
                '[workspace.dependencies]\n'
                'soroban-sdk = "29.0.1"\n'
                '[profile.release]\n'
                'opt-level = "z"\n'
                'overflow-checks = false\n'
                'panic = "unwind"\n'
                'lto = true\n',
                encoding="utf-8",
            )
            (root / "packages" / "helper" / "Cargo.toml").write_text(
                '[package]\n'
                'name = "helper"\n'
                'edition = "2018"\n'
                'publish = true\n'
                '[dependencies]\n'
                'soroban-sdk = { workspace = true }\n',
                encoding="utf-8",
            )

            errors = check_cargo_workspace.check_cargo_workspace(root)
            joined = "\n".join(errors)
            self.assertIn("overflow-checks must be true", joined)
            self.assertIn('panic must be "abort"', joined)
            self.assertIn("edition must inherit workspace", joined)
            self.assertIn("publish must not be true", joined)


if __name__ == "__main__":
    unittest.main()
