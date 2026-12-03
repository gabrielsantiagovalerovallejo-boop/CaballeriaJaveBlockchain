import json
import tempfile
import unittest
from pathlib import Path

from scripts import check_charts_spec


class CheckChartsSpecTests(unittest.TestCase):
    def test_repository_charts_match_across_spec_schema_and_js(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_charts_spec.check_charts_parity(repo_root), [])

    def test_detects_chart_drift_in_schema_and_js(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "docs" / "schemas").mkdir(parents=True, exist_ok=True)
            (root / "examples" / "lib").mkdir(parents=True, exist_ok=True)

            (root / "docs" / "proof-of-spend.md").write_text(
                "## 8. Chart registry (draft)\n"
                "| `chart` | Chart |\n"
                "|---|---|\n"
                "| `CO_PUC` | Colombia |\n"
                "| `IFRS` | Global |\n",
                encoding="utf-8",
            )
            (root / "docs" / "schemas" / "proof-of-spend-v1.schema.json").write_text(
                json.dumps({"$defs": {"chartCode": {"enum": ["CO_PUC"]}}}),
                encoding="utf-8",
            )
            (root / "examples" / "lib" / "report.mjs").write_text(
                "export const CHART_REGISTRY = Object.freeze({\n  CO_PUC: 'x',\n  EXTRA: 'y',\n});\n",
                encoding="utf-8",
            )

            errors = check_charts_spec.check_charts_parity(root)
            joined = "\n".join(errors)
            self.assertIn("only_spec=['IFRS']", joined)
            self.assertIn("only_js=['EXTRA']", joined)


if __name__ == "__main__":
    unittest.main()
