import io
import unittest
from contextlib import redirect_stderr, redirect_stdout
from types import SimpleNamespace
from unittest.mock import patch

from examples import kyc_trust_check


REGISTRY = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4"
DONOR = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"
FOUNDATION = "GABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEJXA"


class KycTrustCheckTests(unittest.TestCase):
    def test_queries_donor_kyc_and_foundation_kyb_read_only(self):
        calls = []

        def runner(command, **kwargs):
            calls.append((command, kwargs))
            return SimpleNamespace(returncode=0, stdout="true\n")

        output = io.StringIO()
        with redirect_stdout(output):
            result = kyc_trust_check.main(
                [REGISTRY, "--donor", DONOR, "--foundation", FOUNDATION],
                runner=runner,
            )
        self.assertEqual(result, 0)
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[0][0][calls[0][0].index("--kind") + 1], "Kyc")
        self.assertEqual(calls[1][0][calls[1][0].index("--kind") + 1], "Kyb")
        for command, kwargs in calls:
            self.assertIn("--send=no", command)
            self.assertNotIn("--send=yes", command)
            self.assertTrue(kwargs["capture_output"])
            self.assertEqual(kwargs["timeout"], 30)
        self.assertIn("BOTH ACTIVE", output.getvalue())

    def test_inactive_party_returns_incomplete_without_claiming_trust(self):
        results = iter(("true\n", "false\n"))

        def runner(command, **kwargs):
            return SimpleNamespace(returncode=0, stdout=next(results))

        output = io.StringIO()
        with redirect_stdout(output):
            result = kyc_trust_check.main(
                [REGISTRY, "--donor", DONOR, "--foundation", FOUNDATION],
                runner=runner,
            )
        self.assertEqual(result, 1)
        self.assertIn("Foundation KYB: NOT ACTIVE", output.getvalue())
        self.assertIn("Pair result: INCOMPLETE", output.getvalue())

    def test_unknown_cli_output_fails_closed(self):
        with redirect_stderr(io.StringIO()) as error:
            result = kyc_trust_check.main(
                [REGISTRY, "--donor", DONOR, "--foundation", FOUNDATION],
                runner=lambda *args, **kwargs: SimpleNamespace(returncode=0, stdout="maybe"),
            )
        self.assertEqual(result, 2)
        self.assertIn("failing closed", error.getvalue())

    def test_cli_error_or_missing_binary_produces_no_trust_result(self):
        with redirect_stderr(io.StringIO()) as error:
            result = kyc_trust_check.main(
                [REGISTRY, "--donor", DONOR, "--foundation", FOUNDATION],
                runner=lambda *args, **kwargs: SimpleNamespace(returncode=1, stdout=""),
            )
        self.assertEqual(result, 2)
        self.assertIn("query failed", error.getvalue())

        with patch.object(kyc_trust_check.subprocess, "run", side_effect=FileNotFoundError()):
            with redirect_stderr(io.StringIO()) as missing:
                result = kyc_trust_check.main(
                    [REGISTRY, "--donor", DONOR, "--foundation", FOUNDATION],
                )
        self.assertEqual(result, 2)
        self.assertIn("Install Stellar CLI 27", missing.getvalue())

    def test_timeout_and_local_cli_os_errors_fail_closed(self):
        for error in (kyc_trust_check.subprocess.TimeoutExpired("stellar", 30), PermissionError()):
            with self.subTest(error=error), redirect_stderr(io.StringIO()) as errors:
                result = kyc_trust_check.main(
                    [REGISTRY, "--donor", DONOR, "--foundation", FOUNDATION],
                    runner=lambda *args, **kwargs: (_ for _ in ()).throw(error),
                )
            self.assertEqual(result, 2)
            self.assertIn("no trust result", errors.getvalue())

    def test_invalid_addresses_are_rejected_before_queries(self):
        with (
            patch.object(kyc_trust_check.subprocess, "run") as run,
            redirect_stderr(io.StringIO()),
            self.assertRaises(SystemExit) as raised,
        ):
            kyc_trust_check.main(
                [DONOR, "--donor", DONOR, "--foundation", FOUNDATION],
            )
        self.assertEqual(raised.exception.code, 2)
        run.assert_not_called()

    def test_same_subject_cannot_be_used_for_both_roles(self):
        with (
            redirect_stderr(io.StringIO()),
            self.assertRaises(SystemExit) as raised,
        ):
            kyc_trust_check.main(
                [REGISTRY, "--donor", DONOR, "--foundation", DONOR],
                runner=lambda *args, **kwargs: self.fail("must not query"),
            )
        self.assertEqual(raised.exception.code, 2)


if __name__ == "__main__":
    unittest.main()
