import tempfile
import unittest
from pathlib import Path

from scripts import check_kyc_spec


class CheckKycSpecTests(unittest.TestCase):
    def test_repository_kyc_spec_matches(self):
        repo_root = Path(__file__).resolve().parent.parent
        self.assertEqual(check_kyc_spec.check_kyc_parity(repo_root), [])


    def test_registry_declares_expected_wasm_event_schema(self):
        repo_root = Path(__file__).resolve().parent.parent
        lib_text = (
            repo_root / "contracts" / "kyc-registry" / "src" / "lib.rs"
        ).read_text(encoding="utf-8")
        self.assertEqual(
            check_kyc_spec.CONTRACT_META_RE.findall(lib_text),
            [check_kyc_spec.EXPECTED_EVENT_SCHEMA],
        )

    def test_detects_undocumented_function_event_and_field(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "contracts" / "kyc-registry" / "src").mkdir(parents=True, exist_ok=True)
            (root / "docs").mkdir(parents=True, exist_ok=True)
            (root / "packages" / "common" / "src").mkdir(parents=True, exist_ok=True)

            (root / "contracts" / "kyc-registry" / "src" / "lib.rs").write_text(
                'contractmeta!(key = "event_schema", val = "kyc-registry/1");\n'
                "#[contractimpl]\nimpl KycRegistryContract {\n"
                "    pub fn __constructor(env: Env) {}\n"
                "    pub fn rotate_verifier(env: Env) {}\n"
                "}\n",
                encoding="utf-8",
            )
            (root / "packages" / "common" / "src" / "kyc.rs").write_text(
                "pub trait KycRegistryInterface {\\n"
                "    fn is_verified(env: Env, subject: Address, kind: SubjectKind) -> bool;\\n"
                "}\\n",
                encoding="utf-8",
            )

            (root / "contracts" / "kyc-registry" / "src" / "events.rs").write_text(
                "pub struct VerificationUpdated {\n    pub subject: Address,\n"
                "    pub expires_at_ledger: u32,\n}\n"
                "pub struct VerifierGranted {\n    pub delegate: Address,\n}\n",
                encoding="utf-8",
            )
            (root / "contracts" / "kyc-registry" / "README.md").write_text(
                "| `__constructor(verifier)` | Sets verifier |\n",
                encoding="utf-8",
            )
            (root / "docs" / "events.md").write_text(
                "## `kyc-registry`\n"
                "| `VerificationUpdated` | `(\"verification_updated\", subject)` | `status` |\n",
                encoding="utf-8",
            )

            errors = check_kyc_spec.check_kyc_parity(root)
            joined = "\n".join(errors)
            self.assertIn("undocumented=['rotate_verifier']", joined)
            self.assertIn("expires_at_ledger", joined)
            self.assertIn("VerifierGranted", joined)


if __name__ == "__main__":
    unittest.main()
