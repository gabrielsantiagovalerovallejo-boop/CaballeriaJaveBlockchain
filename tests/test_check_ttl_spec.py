import tempfile
import unittest
from pathlib import Path

from scripts import check_ttl_spec


class CheckTtlSpecTests(unittest.TestCase):
    def test_repository_ttl_constants_match(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_ttl_spec.check_ttl_parity(repo_root), [])

    def test_detects_doc_and_js_ttl_drift(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "packages" / "common" / "src").mkdir(parents=True, exist_ok=True)
            (root / "docs").mkdir(parents=True, exist_ok=True)
            (root / "examples" / "lib").mkdir(parents=True, exist_ok=True)

            (root / "packages" / "common" / "src" / "ttl.rs").write_text(
                "pub const DAY_IN_LEDGERS: u32 = 17_280;\n"
                "pub const BUMP_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;\n"
                "pub const BUMP_TO: u32 = 120 * DAY_IN_LEDGERS;\n",
                encoding="utf-8",
            )
            (root / "docs" / "storage-and-ttl.md").write_text(
                "| `BUMP_THRESHOLD` | 15 days (259,200 ledgers) |\n"
                "| `BUMP_TO` | 120 days (2,073,600 ledgers) |\n",
                encoding="utf-8",
            )
            (root / "examples" / "lib" / "rpc-health.mjs").write_text(
                "const LEDGERS_PER_DAY = 10_000;\n",
                encoding="utf-8",
            )

            errors = check_ttl_spec.check_ttl_parity(root)
            joined = "\n".join(errors)
            self.assertIn("BUMP_THRESHOLD mismatch", joined)
            self.assertIn("LEDGERS_PER_DAY mismatch", joined)


if __name__ == "__main__":
    unittest.main()
