import tempfile
import unittest
from pathlib import Path

from scripts import check_typescript_binding_api


class TypeScriptBindingApiTests(unittest.TestCase):
    def test_matching_public_methods_and_errors_pass(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            generated = root / "generated.ts"
            committed = root / "committed.ts"
            source = (
                "export const Errors = {\\n"
                '  18: {message:"CounterpartyNotVerified"}\\n'
                "}\\n"
                "export interface Client {\\n"
                "  fund: ({from}: {from: string}) => Promise<Result>\\n"
                "}\\n"
            )
            generated.write_text(source, encoding="utf-8")
            committed.write_text(source, encoding="utf-8")
            self.assertEqual(
                check_typescript_binding_api.check_bindings(generated, committed),
                [],
            )

    def test_detects_method_and_error_drift(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            generated = root / "generated.ts"
            committed = root / "committed.ts"
            generated.write_text(
                'export const Errors = {\\n  18: {message:"CounterpartyNotVerified"}\\n}\\n'
                "export interface Client {\\n  fund: (options?: MethodOptions) => Promise<Result>\\n}\\n",
                encoding="utf-8",
            )
            committed.write_text(
                'export const Errors = {\\n  17: {message:"InvalidRecipient"}\\n}\\n'
                "export interface Client {\\n  funds: (options?: MethodOptions) => Promise<Result>\\n}\\n",
                encoding="utf-8",
            )
            errors = check_typescript_binding_api.check_bindings(generated, committed)
            self.assertTrue(any("method mismatch" in error for error in errors))
            self.assertTrue(any("error-code mismatch" in error for error in errors))


if __name__ == "__main__":
    unittest.main()
