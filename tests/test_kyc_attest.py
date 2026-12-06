import io
import unittest
from contextlib import redirect_stderr, redirect_stdout
from types import SimpleNamespace

from examples import kyc_attest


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
            "SEP12_TOKEN": "short-lived-secret-token",
            "SEP12_ORGANIZATION_TYPE": "business-kyb",
            "SEP10_SECRET_KEY": "local-secret-seed",
            "KEEP_ME": "safe",
        }

    def test_accepted_case_submits_kyb_and_strips_credentials_from_child(self):
        calls = []
        output = io.StringIO()

        def runner(command, *, check, env, capture_output=False, text=False):
            calls.append((command, check, env))
            if command[:3] == ["stellar", "keys", "address"]:
                output = self.args.verifier + "\\n"
            elif "is_verifier" in command:
                output = "true\\n"
            elif "--send=no" in command:
                output = "true\\n"
            else:
                output = ""
            return SimpleNamespace(returncode=0, stdout=output)

        with redirect_stdout(output):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED", runner=runner,
            )
        self.assertEqual(result, 0)
        self.assertEqual(len(calls), 4)
        self.assertEqual(calls[0][0][:3], ["stellar", "keys", "address"])
        self.assertIn("is_verifier", calls[1][0])
        command, check, child_env = calls[2]
        self.assertFalse(check)
        self.assertEqual(command[command.index("--kind") + 1], "Kyb")
        self.assertEqual(command[command.index("--status") + 1], "Approved")
        self.assertEqual(command[command.index("--subject") + 1], self.args.subject)
        self.assertEqual(command[command.index("--expires_at_ledger") + 1], "900")
        readback, _, _ = calls[3]
        self.assertEqual(readback[readback.index("--send=no") + 1], "--")
        self.assertEqual(readback[readback.index("is_verified") + 1], "--subject")
        self.assertEqual(readback[readback.index("--kind") + 1], "Kyb")
        self.assertNotIn("SEP12_TOKEN", child_env)
        self.assertNotIn("SEP10_SECRET_KEY", child_env)
        self.assertEqual(child_env["KEEP_ME"], "safe")
        self.assertNotIn(self.args.customer_id, output.getvalue())
        self.assertNotIn("short-lived-secret-token", output.getvalue())

    def test_donor_processing_status_clears_any_prior_approval(self):
        self.args.role = "donor"
        calls = []

        def runner(command, *, check, env, capture_output=False, text=False):
            calls.append(command)
            if command[:3] == ["stellar", "keys", "address"]:
                return SimpleNamespace(returncode=0, stdout=self.args.verifier + "\\n")
            if "is_verifier" in command:
                return SimpleNamespace(returncode=0, stdout="true\\n")
            if "--send=no" in command:
                return SimpleNamespace(returncode=0, stdout="false\\n")
            return SimpleNamespace(returncode=0, stdout="")

        output = io.StringIO()
        with redirect_stdout(output):
            result = kyc_attest.attest(
                self.args, environ={
                    "SEP12_TOKEN": "token", "SEP12_DONOR_TYPE": "donor-kyc",
                },
                status_reader=lambda *args: "PROCESSING", runner=runner,
            )
        self.assertEqual(result, 0)
        self.assertEqual(calls[2][calls[2].index("--status") + 1], "Unverified")
        self.assertEqual(calls[3][calls[3].index("--kind") + 1], "Kyc")
        self.assertIn("is_verified returned false", output.getvalue())

    def test_rejected_provider_status_is_written_as_rejected(self):
        calls = []

        def runner(command, *, check, env, capture_output=False, text=False):
            calls.append(command)
            if "--send=no" in command:
                return SimpleNamespace(returncode=0, stdout="false\n")
            return SimpleNamespace(returncode=0, stdout="")

        result = kyc_attest.attest(
            self.args, environ=self.environment,
            status_reader=lambda *args: "REJECTED", runner=runner,
        )
        self.assertEqual(result, 0)
        self.assertEqual(calls[2][calls[2].index("--status") + 1], "Rejected")


    def test_needs_info_status_is_kept_unverified_on_chain(self):
        calls = []

        def runner(command, *, check, env, capture_output=False, text=False):
            calls.append(command)
            if "--send=no" in command:
                return SimpleNamespace(returncode=0, stdout="false\n")
            return SimpleNamespace(returncode=0, stdout="")

        result = kyc_attest.attest(
            self.args, environ=self.environment,
            status_reader=lambda *args: "NEEDS_INFO", runner=runner,
        )
        self.assertEqual(result, 0)
        self.assertEqual(calls[2][calls[2].index("--status") + 1], "Unverified")

    def test_preview_does_not_broadcast(self):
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
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED",
                runner=lambda *args, **kwargs: SimpleNamespace(returncode=9, stdout=""),
            )
        self.assertEqual(result, 9)
        self.assertIn("transaction failed", errors.getvalue())


    def test_submission_without_confirmed_readback_is_not_reported_as_complete(self):
        calls = []

        def runner(command, *, check, env, capture_output=False, text=False):
            calls.append(command)
            if len(calls) == 1:
                return SimpleNamespace(returncode=0, stdout="transaction submitted")
            return SimpleNamespace(returncode=0, stdout="false\n")

        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED", runner=runner,
            )
        self.assertEqual(result, 3)
        self.assertEqual(len(calls), 4)
        self.assertIn("read-back did not confirm", errors.getvalue())

    def test_signer_mismatch_stops_before_registry_transaction(self):
        calls = []
        def runner(command, *, check, env, capture_output=False, text=False):
            calls.append(command)
            return SimpleNamespace(returncode=0, stdout="G" + "C" * 55 + "\\n")
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED", runner=runner,
            )
        self.assertEqual(result, 2)
        self.assertEqual(len(calls), 1)
        self.assertIn("does not match", errors.getvalue())

    def test_unauthorized_verifier_stops_before_broadcast(self):
        calls = []
        def runner(command, *, check, env, capture_output=False, text=False):
            calls.append(command)
            if command[:3] == ["stellar", "keys", "address"]:
                return SimpleNamespace(returncode=0, stdout=self.args.verifier + "\\n")
            return SimpleNamespace(returncode=0, stdout="false\\n")
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_attest.attest(
                self.args, environ=self.environment,
                status_reader=lambda *args: "ACCEPTED", runner=runner,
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
