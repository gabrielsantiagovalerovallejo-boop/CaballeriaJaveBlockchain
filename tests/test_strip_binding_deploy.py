import tempfile
import unittest
from pathlib import Path

from scripts import strip_binding_deploy


class StripBindingDeployTests(unittest.TestCase):
    def test_replaces_generated_deploy_with_kyc_guard(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "index.ts"
            path.write_text(
                "export class Client extends ContractClient {\n"
                "  static async deploy<T = Client>(args: {kyc_registry: string; foundation_subject: string}, options: Options) {\n"
                "    return ContractClient.deploy(args, options)\n"
                "  }\n"
                "  constructor(public readonly options: ContractClientOptions) {}\n"
                "}\n",
                encoding="utf-8",
            )
            strip_binding_deploy.strip_deploy_helper(path)
            result = path.read_text(encoding="utf-8")
            self.assertIn("KYC registry and foundation_subject are mandatory deployment bindings.", result)
            self.assertIn("foundation_subject", result)
            self.assertIn("always throws", result)
            self.assertIn("throw new Error", result)
            self.assertNotIn("return ContractClient.deploy", result)
            self.assertIn("constructor(public readonly options", result)

    def test_is_idempotent(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "index.ts"
            path.write_text(
                "export class Client extends ContractClient {\n"
                "  static async deploy<T = Client>(args: {kyc_registry: string; foundation_subject: string}, options: Options) {\n"
                "    return ContractClient.deploy(args, options)\n"
                "  }\n"
                "  constructor(public readonly options: ContractClientOptions) {}\n"
                "}\n",
                encoding="utf-8",
            )
            strip_binding_deploy.strip_deploy_helper(path)
            once = path.read_text(encoding="utf-8")
            strip_binding_deploy.strip_deploy_helper(path)
            self.assertEqual(path.read_text(encoding="utf-8"), once)

if __name__ == "__main__":
    unittest.main()
