import tempfile
import unittest
from pathlib import Path

from scripts import check_toolchain_sync


def write_fixture(root: Path, toml_rust: str, ci_rust: str, rel_rust: str, ci_cli: str, rel_cli: str):
    (root / "rust-toolchain.toml").write_text(f'[toolchain]\nchannel = "{toml_rust}"\n', encoding="utf-8")
    workflows = root / ".github" / "workflows"
    workflows.mkdir(parents=True, exist_ok=True)
    (workflows / "ci.yml").write_text(
        f"env:\n  RUST_TOOLCHAIN: {ci_rust}\n  STELLAR_CLI_VERSION: {ci_cli}\n",
        encoding="utf-8",
    )
    (workflows / "release.yml").write_text(
        f"env:\n  RUST_TOOLCHAIN: {rel_rust}\n  STELLAR_CLI_VERSION: {rel_cli}\n",
        encoding="utf-8",
    )


class CheckToolchainSyncTests(unittest.TestCase):
    def test_repository_versions_are_in_sync(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_toolchain_sync.check_toolchain_sync(repo_root), [])

    def test_detects_rust_toolchain_drift(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_fixture(root, "1.96.0", "1.95.0", "1.96.0", "27.0.0", "27.0.0")
            errors = check_toolchain_sync.check_toolchain_sync(root)
            self.assertEqual(len(errors), 1)
            self.assertIn("RUST_TOOLCHAIN drift", errors[0])

    def test_detects_stellar_cli_drift(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_fixture(root, "1.96.0", "1.96.0", "1.96.0", "27.0.0", "26.0.0")
            errors = check_toolchain_sync.check_toolchain_sync(root)
            self.assertEqual(len(errors), 1)
            self.assertIn("STELLAR_CLI_VERSION drift", errors[0])


if __name__ == "__main__":
    unittest.main()
