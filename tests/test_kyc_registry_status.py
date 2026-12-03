import io
import unittest
from contextlib import redirect_stderr
from unittest.mock import patch

from examples import registry_status


REGISTRY = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4"
ACCOUNT = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"


class RegistryStatusTests(unittest.TestCase):
    def test_queries_each_role_on_testnet_without_signing(self):
        for role, kind in (("donor", "Kyc"), ("organization", "Kyb")):
            with self.subTest(role=role), patch.object(registry_status.subprocess, "run") as run:
                run.return_value.returncode = 0
                self.assertEqual(registry_status.main([REGISTRY, ACCOUNT, role]), 0)
                run.assert_called_once_with([
                    "stellar", "contract", "invoke", "--id", REGISTRY, "--network", "testnet",
                    "--source-account", ACCOUNT, "--send=no", "--",
                    "is_verified", "--subject", ACCOUNT, "--kind", kind,
                ], check=False)

    def test_invalid_checksum_and_wrong_address_kind_never_call_stellar(self):
        for registry, subject in ((ACCOUNT, ACCOUNT), (REGISTRY, ACCOUNT[:-1] + "G")):
            with (
                self.subTest(registry=registry, subject=subject),
                patch.object(registry_status.subprocess, "run") as run,
                redirect_stderr(io.StringIO()),
                self.assertRaises(SystemExit) as raised,
            ):
                registry_status.main([registry, subject, "donor"])
            self.assertEqual(raised.exception.code, 2)
            run.assert_not_called()

    def test_reports_missing_cli_and_propagates_failures(self):
        with patch.object(registry_status.subprocess, "run") as run:
            run.return_value.returncode = 7
            self.assertEqual(registry_status.main([REGISTRY, ACCOUNT, "donor"]), 7)
            run.side_effect = FileNotFoundError()
            with redirect_stderr(io.StringIO()) as error:
                self.assertEqual(registry_status.main([REGISTRY, ACCOUNT, "donor"]), 1)
            self.assertIn("Install Stellar CLI 27", error.getvalue())

    def test_supports_mainnet_and_details_mode_without_signing(self):
        with patch.object(registry_status.subprocess, "run") as run:
            run.return_value.returncode = 0
            code = registry_status.main(
                [REGISTRY, ACCOUNT, "organization", "--network", "mainnet", "--details"]
            )
            self.assertEqual(code, 0)
            run.assert_called_once_with([
                "stellar", "contract", "invoke", "--id", REGISTRY, "--network", "mainnet",
                "--source-account", ACCOUNT, "--send=no", "--",
                "get_verification", "--subject", ACCOUNT, "--kind", "Kyb",
            ], check=False)

    def test_rejects_unknown_network(self):
        with (
            patch.object(registry_status.subprocess, "run") as run,
            redirect_stderr(io.StringIO()),
            self.assertRaises(SystemExit) as raised,
        ):
            registry_status.main([REGISTRY, ACCOUNT, "donor", "--network", "futurenet"])
        self.assertEqual(raised.exception.code, 2)
        run.assert_not_called()


if __name__ == "__main__":
    unittest.main()
