import json
import tempfile
import unittest
from pathlib import Path

from scripts import check_events_spec


class CheckEventsSpecTests(unittest.TestCase):
    def test_repository_events_match_across_rust_schema_and_js(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_events_spec.check_events_parity(repo_root), [])

    def test_detects_missing_event_and_field_drift(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "contracts" / "budget-treasury" / "src").mkdir(parents=True, exist_ok=True)
            (root / "docs" / "schemas").mkdir(parents=True, exist_ok=True)
            (root / "examples" / "lib").mkdir(parents=True, exist_ok=True)

            (root / "contracts" / "budget-treasury" / "src" / "events.rs").write_text(
                "#[contractevent]\npub struct BudgetSet {\n    pub project: BytesN<32>,\n    pub budget: i128,\n}\n",
                encoding="utf-8",
            )
            (root / "docs" / "schemas" / "proof-of-spend-v1.schema.json").write_text(
                json.dumps(
                    {
                        "$defs": {
                            "budgetSet": {
                                "properties": {
                                    "type": {"const": "budget_set"},
                                    "project": {"type": "string"},
                                }
                            }
                        }
                    }
                ),
                encoding="utf-8",
            )
            (root / "examples" / "lib" / "proof-of-spend.mjs").write_text(
                "export const PROOF_OF_SPEND_EVENTS = Object.freeze(['other_event']);\n",
                encoding="utf-8",
            )

            errors = check_events_spec.check_events_parity(root)
            joined = "\n".join(errors)
            self.assertIn("Event name mismatch (Rust vs JS", joined)
            self.assertIn("missing_in_schema=['budget']", joined)


if __name__ == "__main__":
    unittest.main()
