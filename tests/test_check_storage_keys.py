import tempfile
import unittest
from pathlib import Path

from scripts import check_storage_keys


class CheckStorageKeysTests(unittest.TestCase):
    def test_repository_storage_keys_match_docs(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_storage_keys.check_storage_keys(repo_root), [])

    def test_detects_undocumented_and_stale_storage_keys(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "contracts" / "budget-treasury" / "src").mkdir(parents=True, exist_ok=True)
            (root / "contracts" / "kyc-registry" / "src").mkdir(parents=True, exist_ok=True)
            (root / "docs").mkdir(parents=True, exist_ok=True)

            (root / "contracts" / "budget-treasury" / "src" / "storage.rs").write_text(
                "pub enum DataKey {\n    Token,\n    NewKey(u64),\n}\n",
                encoding="utf-8",
            )
            (root / "contracts" / "kyc-registry" / "src" / "lib.rs").write_text(
                "pub enum DataKey {\n    Verifier,\n}\n",
                encoding="utf-8",
            )
            (root / "docs" / "storage-and-ttl.md").write_text(
                "## Layout of `budget-treasury`\n"
                "| Key | Storage |\n"
                "|---|---|\n"
                "| `Token` | instance |\n"
                "| `RemovedKey` | persistent |\n\n"
                "## Layout of `kyc-registry`\n"
                "| Key | Storage |\n"
                "|---|---|\n"
                "| `Verifier` | instance |\n",
                encoding="utf-8",
            )

            errors = check_storage_keys.check_storage_keys(root)
            self.assertEqual(len(errors), 1)
            self.assertIn("undocumented=['NewKey']", errors[0])
            self.assertIn("stale_in_docs=['RemovedKey']", errors[0])


if __name__ == "__main__":
    unittest.main()
