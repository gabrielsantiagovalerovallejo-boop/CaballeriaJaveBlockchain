import base64
import io
import json
import subprocess
import unittest
from contextlib import redirect_stderr, redirect_stdout
from types import SimpleNamespace

from examples import kyc_attest


def make_sep10_token(subject):
    def segment(value):
        raw = json.dumps(value, separators=(",", ":")).encode()
        return base64.urlsafe_b64encode(raw).decode().rstrip("=")
    return segment({"alg": "RS256", "typ": "JWT"}) + "." + segment({
        "sub": subject, "iss": "https://anchor.example.test", "iat": 1700000000, "exp": 4102444800,
    }) + ".signature-from-anchor"


class KycAttestTests(unittest.TestCase):
    def setUp(self):
        self.args = SimpleNamespace(
            role="organization", server="https://anchor.example.test/kyc",
            customer_id="private-customer-id", registry="C" + "R" * 55,
            subject="G" + "A" * 55, verifier="G" + "B" * 55,
            source_account="kyc-verifier", expires_at_ledger=900,
            network="testnet", submit=True, confirm_binding=True, confirm_review=True,
        )
        self.environment = {
            "SEP12_TOKEN": make_sep10_token(self.args.subject),
            "SEP12_ORGANIZATION_TYPE": "business-kyb",
            "SEP10_SECRET_KEY": "local-secret-seed",
            "KEEP_ME": "safe",
        }

    def runner(self, calls, *, signer=None, authorized="true\n",
               readback="true\n", active="true\n", tx_returncode=0):
        signer = signer or self.args.verifier

        def run(command, *, check, env, capture_output=False, text=False, timeout=None):
            calls.append((command, check, env))
            if command[:3] == ["stellar", "keys", "address"]:
                return SimpleNamespace(returncode=0, stdout=signer + "\n")
            if "is_verifier" in command:
                return SimpleNamespace(returncode=0, stdout=authorized)
            if "set_status" in command:
                return SimpleNamespace(
                    returncode=tx_returncode, stdout="transaction submitted",
                )
            if "has_record" in command:
                return SimpleNamespace(returncode=0, stdout=readback)
            if "is_verified" in command:
                return SimpleNamespace(returncode=0, stdout=active)
            raise AssertionError(f"Unexpected command: {command}")

        return run


    def test_sep10_token_subject_must_match_the_on_chain_subject(self):
        self.environment["SEP12_TOKEN"] = make_sep10_token("G" + "C" * 55)
        calls = []
        with self.assertRaisesRegex(
            kyc_attest.StatusCheckError, "does not match the on-chain subject"
        ):
            kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: self.fail("provider must not be queried"),
                runner=lambda *args, **kwargs: calls.append(args),
            )
        self.assertEqual(calls, [])

    def test_accepted_case_checks_signer_and_authorization_before_kyb_submission(self):
        calls = []
        output = io.StringIO()
        with redirect_stdout(output):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED",
                runner=self.runner(calls),
            )
        self.assertEqual(result, 0)
        self.assertEqual(len(calls), 5)
        self.assertEqual(calls[0][0][:3], ["stellar", "keys", "address"])
        self.assertIn("is_verifier", calls[1][0])
        command, check, child_env = calls[2]
        self.assertFalse(check)
        self.assertEqual(command[command.index("--kind") + 1], "Kyb")
        self.assertEqual(command[command.index("--status") + 1], "Approved")
        self.assertEqual(command[command.index("--subject") + 1], self.args.subject)
        self.assertEqual(command[command.index("--expires_at_ledger") + 1], "900")
        readback, _, _ = calls[3]
        self.assertEqual(readback[readback.index("has_record") + 1], "--subject")
        self.assertEqual(readback[readback.index("--status") + 1], "Approved")
        self.assertEqual(readback[readback.index("--expires_at_ledger") + 1], "900")
        self.assertIn("is_verified", calls[4][0])
        self.assertNotIn("SEP12_TOKEN", child_env)
        self.assertNotIn("SEP10_SECRET_KEY", child_env)
        self.assertEqual(child_env["KEEP_ME"], "safe")
        self.assertNotIn(self.args.customer_id, output.getvalue())
        self.assertNotIn(self.environment["SEP12_TOKEN"], output.getvalue())

    def test_donor_processing_clears_any_prior_approval(self):
        self.args.role = "donor"
        calls = []
        output = io.StringIO()
        with redirect_stdout(output):
            result = kyc_attest.attest(
                self.args,
                environ={"SEP12_TOKEN": make_sep10_token(self.args.subject), "SEP12_DONOR_TYPE": "donor-kyc"},
                status_reader=lambda *args: "PROCESSING",
                runner=self.runner(calls),
            )
        self.assertEqual(result, 0)
        self.assertEqual(calls[2][0][calls[2][0].index("--status") + 1], "Unverified")
        self.assertEqual(calls[2][0][calls[2][0].index("--expires_at_ledger") + 1], "0")
        self.assertEqual(calls[3][0][calls[3][0].index("--status") + 1], "Unverified")
        self.assertEqual(calls[2][0][calls[2][0].index("--kind") + 1], "Kyc")
        self.assertEqual(calls[3][0][calls[3][0].index("--status") + 1], "Unverified")
        self.assertEqual(calls[3][0][calls[3][0].index("--expires_at_ledger") + 1], "0")
        self.assertIn("Unverified with expiry ledger 0 confirmed", output.getvalue())

    def test_rejected_provider_status_is_written_as_rejected(self):
        calls = []
        result = kyc_attest.attest(
            self.args, environ=self.environment,
            status_reader=lambda *args: "REJECTED",
            runner=self.runner(calls),
        )
        self.assertEqual(result, 0)
        self.assertEqual(calls[2][0][calls[2][0].index("--status") + 1], "Rejected")
        self.assertEqual(calls[2][0][calls[2][0].index("--expires_at_ledger") + 1], "0")
        self.assertEqual(calls[3][0][calls[3][0].index("--status") + 1], "Rejected")
        self.assertEqual(calls[3][0][calls[3][0].index("--expires_at_ledger") + 1], "0")

    def test_needs_info_status_is_kept_unverified_on_chain(self):
        self.args.expires_at_ledger = None
        calls = []
        result = kyc_attest.attest(
            self.args, environ=self.environment,
            status_reader=lambda *args: "NEEDS_INFO",
            runner=self.runner(calls),
        )
        self.assertEqual(result, 0)
        self.assertEqual(calls[2][0][calls[2][0].index("--status") + 1], "Unverified")
        self.assertEqual(calls[2][0][calls[2][0].index("--expires_at_ledger") + 1], "0")

    def test_unknown_provider_status_clears_prior_approval(self):
        calls = []
        output = io.StringIO()
        with redirect_stdout(output):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "UNKNOWN",
                runner=self.runner(calls),
            )
        self.assertEqual(result, 0)
        self.assertEqual(calls[2][0][calls[2][0].index("--status") + 1], "Unverified")
        self.assertEqual(calls[2][0][calls[2][0].index("--expires_at_ledger") + 1], "0")
        self.assertEqual(calls[3][0][calls[3][0].index("--status") + 1], "Unverified")
        self.assertIn("SEP-12 organization status: UNKNOWN", output.getvalue())

    def test_accepted_status_requires_an_expiry_ledger(self):
        self.args.expires_at_ledger = None
        with self.assertRaisesRegex(kyc_attest.StatusCheckError, "positive expiry ledger"):
            kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED",
                runner=lambda *args, **kwargs: self.fail("must not invoke Stellar CLI"),
            )

    def test_preview_does_not_broadcast_or_resolve_signer(self):
        self.args.submit = False
        calls = []
        result = kyc_attest.attest(
            self.args, environ=self.environment,
            status_reader=lambda *args: "ACCEPTED",
            runner=lambda *args, **kwargs: calls.append(args),
        )
        self.assertEqual(result, 0)
        self.assertEqual(calls, [])

    def test_cli_failure_is_propagated_without_credentials(self):
        calls = []
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED",
                runner=self.runner(calls, tx_returncode=9),
            )
        self.assertEqual(result, 9)
        self.assertIn("transaction failed", errors.getvalue())
        self.assertNotIn(self.environment["SEP12_TOKEN"], errors.getvalue())


    def test_submission_timeout_requires_manual_reconciliation(self):
        calls = []
        base_runner = self.runner(calls)

        def timed_runner(command, **kwargs):
            if "set_status" in command:
                calls.append((command, kwargs.get("check"), kwargs.get("env")))
                raise subprocess.TimeoutExpired(command, kyc_attest.CLI_TIMEOUT_SECONDS)
            return base_runner(command, **kwargs)

        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED",
                runner=timed_runner,
            )
        self.assertEqual(result, 3)
        self.assertEqual(len(calls), 3)
        self.assertIn("ledger outcome is unknown", errors.getvalue())
        self.assertNotIn(self.environment["SEP12_TOKEN"], errors.getvalue())

    def test_submission_without_confirmed_readback_is_not_reported_as_complete(self):
        calls = []
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED",
                runner=self.runner(calls, readback="false\n"),
            )
        self.assertEqual(result, 3)
        self.assertEqual(len(calls), 4)
        self.assertIn("read-back did not match", errors.getvalue())

    def test_approved_record_that_is_not_currently_active_fails_closed(self):
        calls = []
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED",
                runner=self.runner(calls, active="false\n"),
            )
        self.assertEqual(result, 3)
        self.assertIn("not currently active", errors.getvalue())

    def test_signer_mismatch_stops_before_registry_transaction(self):
        calls = []
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED",
                runner=self.runner(calls, signer="G" + "C" * 55),
            )
        self.assertEqual(result, 2)
        self.assertEqual(len(calls), 1)
        self.assertIn("does not match", errors.getvalue())

    def test_unauthorized_verifier_stops_before_broadcast(self):
        calls = []
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED",
                runner=self.runner(calls, authorized="false\n"),
            )
        self.assertEqual(result, 2)
        self.assertEqual(len(calls), 2)
        self.assertIn("not authorized", errors.getvalue())

    def test_invalid_expiry_is_rejected(self):
        for value in ("0", "-1", "not-a-ledger"):
            with self.subTest(value=value), self.assertRaises(Exception):
                kyc_attest.positive_ledger(value)


if __name__ == "__main__":
    unittest.main()
