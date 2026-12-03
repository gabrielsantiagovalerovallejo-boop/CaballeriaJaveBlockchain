import tempfile
import unittest
from pathlib import Path

from scripts import check_error_codes


def write_fixture(root: Path, rust_body: str, ts_body: str, readme_body: str):
    (root / "contracts" / "budget-treasury" / "src").mkdir(parents=True, exist_ok=True)
    (root / "bindings" / "typescript" / "budget-treasury" / "src").mkdir(
        parents=True, exist_ok=True
    )
    (root / "contracts" / "budget-treasury" / "src" / "types.rs").write_text(
        rust_body, encoding="utf-8"
    )
    (root / "bindings" / "typescript" / "budget-treasury" / "src" / "index.ts").write_text(
        ts_body, encoding="utf-8"
    )
    (root / "contracts" / "budget-treasury" / "README.md").write_text(
        readme_body, encoding="utf-8"
    )


class CheckErrorCodesTests(unittest.TestCase):
    def test_repository_error_codes_match(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_error_codes.check_error_code_parity(repo_root), [])

    def test_detects_renumbered_ts_and_readme_codes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_fixture(
                root,
                "pub enum Error {\n    Unauthorized = 1,\n    SelfApproval = 2,\n}\n",
                'export const Errors = {\n  1: {message:"Unauthorized"},\n  3: {message:"SelfApproval"}\n}\n',
                "| Rule | `SelfApproval` (9) |\n",
            )
            errors = check_error_codes.check_error_code_parity(root)
            joined = "\n".join(errors)
            self.assertIn("Rust vs TypeScript Error code mismatch", joined)
            self.assertIn("README documents SelfApproval (9)", joined)


if __name__ == "__main__":
    unittest.main()
