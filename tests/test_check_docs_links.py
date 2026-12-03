import tempfile
import unittest
from pathlib import Path

from scripts import check_docs_links


class CheckDocsLinksTests(unittest.TestCase):
    def test_repository_markdown_links_all_resolve(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_docs_links.check_repository(repo_root), [])

    def test_ignores_external_links_anchors_and_fenced_code_blocks(self):
        md = (
            "[ext](https://example.org)\n"
            "[mail](mailto:info@truway.xyz)\n"
            "[anchor](#section)\n"
            "```markdown\n"
            "[ignored](does-not-exist.md)\n"
            "```\n"
            "[local](real.md#heading)\n"
        )
        targets = check_docs_links.extract_relative_targets(md)
        self.assertEqual(targets, [(7, "real.md")])

    def test_detects_broken_relative_links(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "ok.md").write_text("# OK\n", encoding="utf-8")
            (root / "README.md").write_text(
                "See [ok](ok.md) and [missing](missing/file.md).\n",
                encoding="utf-8",
            )
            errors = check_docs_links.check_repository(root)
            self.assertEqual(len(errors), 1)
            self.assertIn("missing/file.md", errors[0])


if __name__ == "__main__":
    unittest.main()
