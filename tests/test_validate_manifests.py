import unittest
from pathlib import Path

from scripts import validate_manifests


VALID_CONTRACT = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4"
VALID_ACCOUNT_1 = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"
VALID_ACCOUNT_2 = "GBGS46GSNUBTNWKZ5L6FDEBTJ4DSGMHA6J5PSS6N5ZDJ2OJTBKMFJ4MH"
VALID_SHA256 = "183dd156444f4bd3a6073702e1eaf7df42ba4ec5720997429ab5cd793c6262ca"


class ValidateManifestsTests(unittest.TestCase):
    def test_repository_manifests_are_valid(self):
        repo_root = Path(__file__).resolve().parent.parent
        for name in ("testnet.json", "mainnet.json"):
            with self.subTest(manifest=name):
                self.assertEqual(validate_manifests.validate_file(repo_root / "deployments" / name), [])

    def test_strkey_checksum_and_prefix_validation(self):
        self.assertTrue(
            validate_manifests.is_valid_strkey(VALID_CONTRACT, (validate_manifests.STRKEY_CONTRACT,))
        )
        self.assertFalse(
            validate_manifests.is_valid_strkey(VALID_ACCOUNT_1, (validate_manifests.STRKEY_CONTRACT,))
        )
        self.assertFalse(
            validate_manifests.is_valid_strkey(
                VALID_CONTRACT[:-1] + "A", (validate_manifests.STRKEY_CONTRACT,)
            )
        )

    def test_rejects_bad_hash_date_and_duplicate_admins(self):
        manifest = {
            "network": "testnet",
            "network_passphrase": "Test SDF Network ; September 2015",
            "contracts": {
                "budget-treasury": {
                    "contract_id": VALID_CONTRACT,
                    "wasm_hash": "not-a-sha256",
                    "source_commit": "abc1234",
                    "deployed_at": "2026-13-40",
                    "admins": [VALID_ACCOUNT_1, VALID_ACCOUNT_1],
                    "token": VALID_ACCOUNT_1,
                    "build_verified": True,
                    "release": None,
                }
            },
        }
        errors = validate_manifests.validate_manifest(manifest)
        joined = "\n".join(errors)
        self.assertIn("wasm_hash", joined)
        self.assertIn("deployed_at", joined)
        self.assertIn("two distinct addresses", joined)
        self.assertIn("invalid token contract address", joined)
        self.assertIn("release tag is missing", joined)

    def test_kyc_registry_requires_a_valid_primary_verifier_when_deployed(self):
        manifest = {
            "network": "testnet",
            "network_passphrase": "Test SDF Network ; September 2015",
            "contracts": {
                "kyc-registry": {
                    "contract_id": VALID_CONTRACT,
                    "wasm_hash": VALID_SHA256,
                    "source_commit": "abc1234",
                    "deployed_at": "2026-12-03",
                    "deployer": VALID_ACCOUNT_1,
                    "primary_verifier": "not-a-stellar-address",
                    "event_schema": "kyc-registry/1",
                    "build_verified": False,
                    "release": None,
                },
            },
        }
        errors = validate_manifests.validate_manifest(manifest)
        self.assertTrue(any("invalid primary_verifier" in error for error in errors))

        manifest["contracts"]["kyc-registry"]["primary_verifier"] = VALID_ACCOUNT_1
        self.assertEqual(validate_manifests.validate_manifest(manifest), [])

    def test_deployed_kyc_registry_cannot_omit_primary_verifier(self):
        manifest = {
            "network": "testnet",
            "network_passphrase": "Test SDF Network ; September 2015",
            "contracts": {
                "kyc-registry": {
                    "contract_id": VALID_CONTRACT,
                    "wasm_hash": VALID_SHA256,
                    "source_commit": "abc1234",
                    "deployed_at": "2026-12-03",
                    "event_schema": "kyc-registry/1",
                },
            },
        }
        self.assertTrue(any(
            "missing required field 'primary_verifier'" in error
            for error in validate_manifests.validate_manifest(manifest)
        ))


    def test_v05_treasury_requires_valid_immutable_kyc_gate_bindings(self):
        manifest = {
            "network": "testnet",
            "network_passphrase": "Test SDF Network ; September 2015",
            "contracts": {
                "budget-treasury": {
                    "contract_id": VALID_CONTRACT,
                    "wasm_hash": VALID_SHA256,
                    "source_commit": "abc1234",
                    "deployed_at": "2026-12-03",
                    "version": "0.5.0",
                    "kyc_gate": "required",
                    "kyc_registry": VALID_CONTRACT,
                    "foundation_subject": VALID_ACCOUNT_2,
                    "admins": [VALID_ACCOUNT_1, VALID_ACCOUNT_2],
                    "token": VALID_CONTRACT,
                    "build_verified": False,
                    "release": None,
                }
            },
        }
        self.assertEqual(validate_manifests.validate_manifest(manifest), [])

        del manifest["contracts"]["budget-treasury"]["foundation_subject"]
        errors = validate_manifests.validate_manifest(manifest)
        self.assertTrue(any("foundation_subject" in error for error in errors))

        manifest["contracts"]["budget-treasury"]["foundation_subject"] = VALID_ACCOUNT_2
        manifest["contracts"]["budget-treasury"]["kyc_gate"] = "not_enforced_legacy_demo"
        errors = validate_manifests.validate_manifest(manifest)
        self.assertTrue(any("v0.5.0+" in error for error in errors))

    def test_accepts_valid_verified_manifest_with_retired_entry(self):
        manifest = {
            "network": "mainnet",
            "network_passphrase": "Public Global Stellar Network ; September 2015",
            "contracts": {
                "budget-treasury": {
                    "contract_id": VALID_CONTRACT,
                    "wasm_hash": VALID_SHA256,
                    "source_commit": "abc1234",
                    "deployed_at": "2026-12-03",
                    "deployer": VALID_ACCOUNT_1,
                    "admins": [VALID_ACCOUNT_1, VALID_ACCOUNT_2],
                    "token": VALID_CONTRACT,
                    "build_verified": True,
                    "release": "v1.0.0",
                }
            },
            "retired": {
                "budget-treasury-old": {
                    "contract_id": VALID_CONTRACT,
                    "wasm_hash": VALID_SHA256,
                    "deployed_at": "2026-11-07",
                    "superseded_by": VALID_CONTRACT,
                }
            },
        }
        self.assertEqual(validate_manifests.validate_manifest(manifest), [])


if __name__ == "__main__":
    unittest.main()
