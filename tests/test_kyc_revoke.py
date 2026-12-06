import io
import subprocess
import unittest
from contextlib import redirect_stderr, redirect_stdout
from types import SimpleNamespace

from examples import kyc_revoke


class KycRevokeTests(unittest.TestCase):
    def setUp(self):
        self.args = SimpleNamespace(
            role="organization", registry="C" + "R" * 55,
            subject="G" + "A" * 55, verifier="G" + "B" * 55,
            source_account="kyc-verifier", network="testnet",
            confirm_binding=True, confirm_revocation=True,
        )
        self.environment = {
            "SEP12_TOKEN": "private-token",
            "SEP10_SECRET_KEY": "private-seed",
            "KEEP_ME": "safe",
        }

    def runner(self, calls, *, signer=None, authorized="true\n",
               readback="true\n", active="false\n", tx_returncode=0):
        signer = signer or self.args.verifier
        def run(command, *, check, env, capture_output=False, text=False, timeout=None):
            calls.append((command, check, env))
            if command[:3] == ["stellar", "keys", "address"]:
                return SimpleNamespace(returncode=0, stdout=signer + "\n")
            if "is_verifier" in command:
                return SimpleNamespace(returncode=0, stdout=authorized)
            if "set_status" in command:
                return SimpleNamespace(returncode=tx_returncode, stdout="submitted")
            if "has_record" in command:
                return SimpleNamespace(returncode=0, stdout=readback)
            if "is_verified" in command:
                return SimpleNamespace(returncode=0, stdout=active)
            raise AssertionError(command)
        return run

    def test_revokes_only_the_requested_kind_and_confirms_readback(self):
        calls = []
        output = io.StringIO()
        with redirect_stdout(output):
            result = kyc_revoke.revoke(
                self.args, environ=self.environment, runner=self.runner(calls),
            )
        self.assertEqual(result, 0)
        self.assertEqual(len(calls), 5)
        command, _, child_env = calls[2]
        self.assertEqual(command[command.index("--kind") + 1], "Kyb")
        self.assertEqual(command[command.index("--status") + 1], "Revoked")
        self.assertEqual(command[command.index("--expires_at_ledger") + 1], "0")
        readback = calls[3][0]
        self.assertIn("has_record", readback)
        self.assertEqual(readback[readback.index("--status") + 1], "Revoked")
        self.assertEqual(readback[readback.index("--expires_at_ledger") + 1], "0")
        self.assertNotIn("SEP12_TOKEN", child_env)
        self.assertNotIn("SEP10_SECRET_KEY", child_env)
        self.assertIn("is_verified", calls[4][0])
        self.assertIn("revocation confirmed", output.getvalue())


    def test_revocation_submission_timeout_requires_manual_reconciliation(self):
        calls = []
        base_runner = self.runner(calls)

        def timed_runner(command, **kwargs):
            if "set_status" in command:
                calls.append((command, kwargs.get("check"), kwargs.get("env")))
                raise subprocess.TimeoutExpired(command, kyc_revoke.CLI_TIMEOUT_SECONDS)
            return base_runner(command, **kwargs)

        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_revoke.revoke(
                self.args, environ=self.environment, runner=timed_runner,
            )
        self.assertEqual(result, 3)
        self.assertEqual(len(calls), 3)
        self.assertIn("ledger outcome is unknown", errors.getvalue())
        self.assertNotIn(self.environment["SEP10_SECRET_KEY"], errors.getvalue())

    def test_revocation_fails_if_registry_still_reports_verified(self):
        calls = []
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_revoke.revoke(
                self.args, environ=self.environment,
                runner=self.runner(calls, active="true\n"),
            )
        self.assertEqual(result, 3)
        self.assertEqual(len(calls), 5)
        self.assertIn("still reports", errors.getvalue())

    def test_signer_mismatch_stops_before_broadcast(self):
        calls = []
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_revoke.revoke(
                self.args, environ=self.environment,
                runner=self.runner(calls, signer="G" + "C" * 55),
            )
        self.assertEqual(result, 2)
        self.assertEqual(len(calls), 1)
        self.assertIn("does not match", errors.getvalue())

    def test_unauthorized_verifier_stops_before_broadcast(self):
        calls = []
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_revoke.revoke(
                self.args, environ=self.environment,
                runner=self.runner(calls, authorized="false\n"),
            )
        self.assertEqual(result, 2)
        self.assertEqual(len(calls), 2)
        self.assertIn("not authorized", errors.getvalue())

    def test_failed_readback_is_not_reported_as_success(self):
        calls = []
        errors = io.StringIO()
        with redirect_stderr(errors):
            result = kyc_revoke.revoke(
                self.args, environ=self.environment,
                runner=self.runner(calls, readback="false\n"),
            )
        self.assertEqual(result, 3)
        self.assertIn("did not match", errors.getvalue())

    def test_cli_requires_both_confirmations(self):
        errors = io.StringIO()
        with redirect_stderr(errors), self.assertRaises(SystemExit):
            kyc_revoke.main([
                "donor", "--registry", self.args.registry,
                "--subject", self.args.subject, "--verifier", self.args.verifier,
                "--source-account", self.args.source_account,
            ])


if __name__ == "__main__":
    unittest.main()
