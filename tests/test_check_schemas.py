import json
import unittest
from pathlib import Path

from scripts import check_schemas


class CheckSchemasTests(unittest.TestCase):
    def test_repository_schemas_and_fixtures_conform(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_schemas.check_repository_schemas(repo_root), [])

    def test_detects_missing_required_fields_bad_chart_and_bad_hash(self):
        repo_root = Path(__file__).resolve().parent.parent
        schema = json.loads(
            (repo_root / "docs" / "schemas" / "proof-of-spend-v1.schema.json").read_text(
                encoding="utf-8"
            )
        )
        bundle = {
            "events": [
                {
                    "type": "expense_recorded",
                    "project": "p1",
                    "line": "l1",
                    "source": "s1",
                    "amount": "0",
                    "chart": "UNKNOWN_CHART",
                    "account": "5135",
                    "receipt_hash": "short-hash",
                    "proposer": "G1",
                },
                {
                    "type": "not_a_real_event",
                },
            ]
        }
        errors = check_schemas.validate_event_bundle(bundle, schema)
        joined = "\n".join(errors)
        self.assertIn("missing required field 'approver'", joined)
        self.assertIn("amount", joined)
        self.assertIn("UNKNOWN_CHART", joined)
        self.assertIn("short-hash", joined)
        self.assertIn("unknown event type", joined)


if __name__ == "__main__":
    unittest.main()
