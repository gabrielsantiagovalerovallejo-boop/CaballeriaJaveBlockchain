import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
from unittest.mock import patch

from examples import sep12_demo, sep12_status


class DemoTests(unittest.TestCase):
    def test_no_network_and_all_ten_profile_results(self):
        output = io.StringIO()
        with patch.object(sep12_status.OPENER, "open") as network, redirect_stdout(output):
            self.assertEqual(sep12_demo.main([]), 0)
        network.assert_not_called()

        results = [json.loads(line) for line in output.getvalue().splitlines()]
        expected = [
            {"role": role, "status": "UNKNOWN" if status == "UNRECOGNIZED" else status, "verified": status == "ACCEPTED"}
            for role in ("donor", "organization")
            for status in ("ACCEPTED", "PROCESSING", "NEEDS_INFO", "REJECTED", "UNRECOGNIZED")
        ]
        self.assertEqual(results, expected)

    def test_provider_outage_is_an_error_not_an_unverified_result(self):
        output, errors = io.StringIO(), io.StringIO()
        with redirect_stdout(output), redirect_stderr(errors):
            self.assertEqual(sep12_demo.main(["--unavailable"]), 1)
        self.assertEqual(output.getvalue(), "")
        self.assertEqual(errors.getvalue(), "Could not reach the SEP-12 provider.\n")


if __name__ == "__main__":
    unittest.main()
