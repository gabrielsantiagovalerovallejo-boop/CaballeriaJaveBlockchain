import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlsplit

from examples import sep12_status


class Sep12StatusTests(unittest.TestCase):
    def setUp(self):
        self.environment = {
            "SEP12_TOKEN": "demo-token",
            "SEP12_DONOR_TYPE": "demo-donor",
            "SEP12_ORGANIZATION_TYPE": "demo-organization",
        }
        self.server = "https://anchor.example.test/kyc"

    def run_check(self, role, payload):
        response = MagicMock()
        response.__enter__.return_value.status = 200
        response.__enter__.return_value.read.return_value = json.dumps(payload).encode()
        output = io.StringIO()
        with (
            patch.dict("os.environ", self.environment, clear=True),
            patch.object(sep12_status.OPENER, "open", return_value=response) as request,
            redirect_stdout(output),
        ):
            result = sep12_status.main([role, "--server", self.server, "--customer-id", "demo+id"])
        self.assertEqual(result, 0)
        request.assert_called_once()
        sent = request.call_args.args[0]
        self.assertEqual(sent.get_method(), "GET")
        self.assertEqual(sent.get_header("Authorization"), "Bearer demo-token")
        url = urlsplit(sent.full_url)
        self.assertEqual(url.path, "/kyc/customer")
        self.assertEqual(parse_qs(url.query), {"id": ["demo+id"], "type": [f"demo-{role}"]})
        return json.loads(output.getvalue())

    def test_bearer_tokens_reject_header_whitespace_and_oversized_values(self):
        self.assertTrue(sep12_status.is_safe_bearer_token("header.payload.signature"))
        for token in ("", " token", "token\\nInjected: true", "x" * 8193, "token with spaces"):
            with self.subTest(token=repr(token)):
                self.assertFalse(sep12_status.is_safe_bearer_token(token))

    def test_provider_identifiers_are_bounded_and_terminal_safe(self):
        self.assertTrue(sep12_status.is_safe_provider_identifier("customer-123"))
        self.assertTrue(sep12_status.is_safe_provider_identifier(
            "foundation kyb", max_length=128,
        ))
        for value in ("", " padded ", "line\\nbreak", "x" * 1025, chr(0xD800)):
            with self.subTest(value=repr(value)):
                self.assertFalse(sep12_status.is_safe_provider_identifier(value))

    def test_only_accepted_is_verified_for_either_role(self):
        for role in ("donor", "organization"):
            for status in ("ACCEPTED", "PROCESSING", "NEEDS_INFO", "REJECTED", "UNRECOGNIZED"):
                with self.subTest(role=role, status=status):
                    payload = {"status": status, "message": "private provider details"}
                    self.assertEqual(self.run_check(role, payload), {
                        "role": role, "status": "UNKNOWN" if status == "UNRECOGNIZED" else status, "verified": status == "ACCEPTED",
                    })

    def test_unknown_status_is_reported_without_treating_it_as_approved(self):
        response = MagicMock()
        response.__enter__.return_value.status = 200
        response.__enter__.return_value.read.return_value = b'{"status":"UNRECOGNIZED"}'
        with patch.object(sep12_status.OPENER, "open", return_value=response):
            self.assertEqual(
                sep12_status.customer_status(self.server, "demo-id", "demo-donor", "demo-token"),
                "UNKNOWN",
            )

    def test_accepted_status_cannot_include_unmet_required_fields(self):
        for fields in (
            {"photo_id_front": {"type": "binary", "description": "ID image"}},
            {"photo_id_front": {"type": "binary", "optional": "false"}},
            ["not", "an", "object"],
        ):
            response = MagicMock()
            response.__enter__.return_value.status = 200
            response.__enter__.return_value.read.return_value = json.dumps({
                "status": "ACCEPTED", "fields": fields,
            }).encode()
            with (
                self.subTest(fields=fields),
                patch.object(sep12_status.OPENER, "open", return_value=response),
                self.assertRaises(sep12_status.StatusCheckError),
            ):
                sep12_status.customer_status(
                    self.server, "demo-id", "demo-donor", "demo-token",
                )

    def test_accepted_status_allows_only_optional_unrequested_fields(self):
        response = MagicMock()
        response.__enter__.return_value.status = 200
        response.__enter__.return_value.read.return_value = json.dumps({
            "status": "ACCEPTED",
            "fields": {"preferred_language": {
                "type": "string", "description": "Language", "optional": True,
            }},
        }).encode()
        with patch.object(sep12_status.OPENER, "open", return_value=response):
            self.assertEqual(
                sep12_status.customer_status(
                    self.server, "demo-id", "demo-donor", "demo-token",
                ),
                "ACCEPTED",
            )

    def test_http_error_is_reported_without_provider_details(self):
        response = HTTPError(self.server, 401, "private provider message", {}, None)
        output = io.StringIO()
        errors = io.StringIO()
        with (
            patch.dict("os.environ", self.environment, clear=True),
            patch.object(sep12_status.OPENER, "open", side_effect=response),
            redirect_stdout(output), redirect_stderr(errors),
        ):
            result = sep12_status.main(["donor", "--server", self.server, "--customer-id", "demo-id"])
        self.assertEqual(result, 1)
        self.assertEqual(output.getvalue(), "")
        self.assertEqual(
            errors.getvalue(),
            "SEP-12 provider returned HTTP 401. Check that the token is valid for this provider.\n",
        )

    def test_rejects_missing_type_and_insecure_urls_before_sending_credentials(self):
        with patch.object(sep12_status.OPENER, "open") as request:
            with self.assertRaises(sep12_status.StatusCheckError):
                sep12_status.customer_status(self.server, "demo-id", "", "demo-token")
            with self.assertRaises(sep12_status.StatusCheckError):
                sep12_status.customer_status("http://anchor.example.test", "demo-id", "demo-donor", "demo-token")
        request.assert_not_called()

    def test_timeout_is_distinct_from_connection_failure(self):
        for error, message in (
            (TimeoutError(), "took too long"),
            (URLError(TimeoutError()), "took too long"),
            (URLError("unreachable"), "Could not reach"),
        ):
            with (
                self.subTest(error=error),
                patch.object(sep12_status.OPENER, "open", side_effect=error),
                self.assertRaisesRegex(sep12_status.StatusCheckError, message),
            ):
                sep12_status.customer_status(self.server, "demo-id", "demo-donor", "demo-token")

    def test_rejects_malformed_and_oversized_responses(self):
        for body, message in (
            (b"not-json", "did not return valid JSON"),
            (b"x" * (sep12_status.MAX_RESPONSE_BYTES + 1), "exceeded the size limit"),
        ):
            response = MagicMock()
            stream = response.__enter__.return_value
            stream.status = 200
            stream.read.return_value = body
            with (
                self.subTest(message=message),
                patch.object(sep12_status.OPENER, "open", return_value=response),
                self.assertRaisesRegex(sep12_status.StatusCheckError, message),
            ):
                sep12_status.customer_status(self.server, "demo-id", "demo-donor", "demo-token")
            stream.read.assert_called_once_with(sep12_status.MAX_RESPONSE_BYTES + 1)

    def test_redirects_are_not_followed(self):
        original = sep12_status.Request(self.server, headers={"Authorization": "Bearer demo-token"})
        redirect = sep12_status.NoRedirect().redirect_request(
            original, None, 302, "Found", {}, "https://other.example.test/customer",
        )
        self.assertIsNone(redirect)

    def test_token_lookup_sends_only_the_verification_type(self):
        response = MagicMock()
        response.__enter__.return_value.status = 200
        response.__enter__.return_value.read.return_value = b'{"status":"ACCEPTED"}'
        with (
            patch.dict("os.environ", self.environment, clear=True),
            patch.object(sep12_status.OPENER, "open", return_value=response) as request,
            redirect_stdout(io.StringIO()),
        ):
            self.assertEqual(
                sep12_status.main(["donor", "--server", self.server, "--by-token"]), 0,
            )
        sent = request.call_args.args[0]
        self.assertEqual(parse_qs(urlsplit(sent.full_url).query), {"type": ["demo-donor"]})

    def test_missing_configuration_names_the_expected_role_variable(self):
        errors = io.StringIO()
        with (
            patch.dict("os.environ", {}, clear=True),
            patch.object(sep12_status.OPENER, "open") as request,
            redirect_stderr(errors),
        ):
            self.assertEqual(
                sep12_status.main(["organization", "--server", self.server, "--by-token"]), 1,
            )
        self.assertIn("SEP12_ORGANIZATION_TYPE", errors.getvalue())
        request.assert_not_called()


    def test_cli_can_discover_sep12_server_from_home_domain(self):
        response = MagicMock()
        response.__enter__.return_value.status = 200
        response.__enter__.return_value.read.return_value = b'{"status":"ACCEPTED"}'
        discovery = MagicMock(return_value="https://discovered.anchor.test/kyc")
        output = io.StringIO()
        with (
            patch.dict("os.environ", self.environment, clear=True),
            patch("examples.sep12_status.discover_sep12_server", discovery),
            patch.object(sep12_status.OPENER, "open", return_value=response) as request,
            redirect_stdout(output),
        ):
            self.assertEqual(
                sep12_status.main(["donor", "--home-domain", "anchor.test", "--customer-id", "demo-id"]), 0,
            )
        discovery.assert_called_once_with("anchor.test")
        self.assertEqual(urlsplit(request.call_args.args[0].full_url).netloc, "discovered.anchor.test")

if __name__ == "__main__":
    unittest.main()
