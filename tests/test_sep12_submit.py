import io
import json
import unittest
import tempfile
from contextlib import redirect_stdout
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import urlsplit

from examples import sep12_submit


class FakeResponse(io.BytesIO):
    def __init__(self, body, status=200):
        super().__init__(body)
        self.status = status

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()


class RecordingOpener:
    def __init__(self, response):
        self.response = response
        self.requests = []

    def open(self, request, *, timeout):
        self.requests.append((request, timeout))
        if isinstance(self.response, Exception):
            raise self.response
        return self.response


class Sep12SubmitTests(unittest.TestCase):
    def setUp(self):
        self.server = "https://anchor.example.test/kyc"
        self.fields = {"first_name": "Fictional", "last_name": "Donor"}
        self.opener = RecordingOpener(FakeResponse(b'{"id":"provider-customer-123"}', 202))

    def test_puts_customer_fields_with_sep10_bearer_and_returns_id(self):
        customer_id = sep12_submit.submit_customer(
            self.server, "donor-kyc", "short-lived-jwt", self.fields, opener=self.opener,
        )
        self.assertEqual(customer_id, "provider-customer-123")
        request, timeout = self.opener.requests[0]
        self.assertEqual(request.get_method(), "PUT")
        self.assertEqual(request.get_header("Authorization"), "Bearer short-lived-jwt")
        self.assertEqual(request.get_header("Content-type"), "application/json")
        self.assertEqual(urlsplit(request.full_url).path, "/kyc/customer")
        self.assertEqual(json.loads(request.data), {
            "first_name": "Fictional", "last_name": "Donor", "type": "donor-kyc",
        })
        self.assertEqual(timeout, sep12_submit.TIMEOUT_SECONDS)

    def test_updates_existing_customer_id_without_overwriting_type(self):
        self.opener = RecordingOpener(FakeResponse(b'{"id":"existing-provider-id"}'))
        sep12_submit.submit_customer(
            self.server, "business-kyb", "token", {"organization_name": "Example Org"},
            customer_id="existing-provider-id", opener=self.opener,
        )
        payload = json.loads(self.opener.requests[0][0].data)
        self.assertEqual(payload["id"], "existing-provider-id")
        self.assertEqual(payload["type"], "business-kyb")

    def test_rejects_provider_changing_customer_id_during_update(self):
        opener = RecordingOpener(FakeResponse(b'{"id":"different-customer"}'))
        with self.assertRaisesRegex(
            sep12_submit.StatusCheckError, "different customer ID"
        ):
            sep12_submit.submit_customer(
                self.server, "donor-kyc", "token", self.fields,
                customer_id="existing-customer", opener=opener,
            )

    def test_rejects_non_string_provider_type_or_token(self):
        for customer_type, token in ((None, "jwt"), ("donor-kyc", None)):
            with self.subTest(customer_type=customer_type, token=token):
                with self.assertRaises(sep12_submit.StatusCheckError):
                    sep12_submit.submit_customer(
                        self.server, customer_type, token, self.fields,
                        opener=self.opener,
                    )
        self.assertEqual(self.opener.requests, [])

    def test_rejects_protocol_fields_in_customer_data(self):
        for fields in (
            {"type": "attacker-selected"},
            {"account": "G" + "A" * 55},
            {"id": "another-customer"},
            {},
        ):
            with self.subTest(fields=fields), self.assertRaises(sep12_submit.StatusCheckError):
                sep12_submit.submit_customer(
                    self.server, "donor-kyc", "token", fields, opener=self.opener,
                )
        self.assertEqual(self.opener.requests, [])


    def test_rejects_oversized_or_non_json_customer_fields(self):
        with self.assertRaisesRegex(sep12_submit.StatusCheckError, "size limit"):
            sep12_submit.submit_customer(
                self.server, "donor-kyc", "token",
                {"notes": "x" * (sep12_submit.MAX_RESPONSE_BYTES + 1)},
                opener=self.opener,
            )
        with self.assertRaisesRegex(sep12_submit.StatusCheckError, "JSON-serializable"):
            sep12_submit.submit_customer(
                self.server, "donor-kyc", "token", {"bad": object()}, opener=self.opener,
            )
        self.assertEqual(self.opener.requests, [])

    def test_rejects_non_standard_json_numbers(self):
        for value in (float("nan"), float("inf"), float("-inf")):
            with self.subTest(value=value), self.assertRaisesRegex(
                sep12_submit.StatusCheckError, "JSON-serializable"
            ):
                sep12_submit.submit_customer(
                    self.server, "donor-kyc", "token", {"amount": value}, opener=self.opener,
                )
        self.assertEqual(self.opener.requests, [])

    def test_rejects_insecure_url_before_sending_bearer_token(self):
        for server in ("http://anchor.example.test/kyc", "https://user:pass@anchor.example.test/kyc"):
            with self.subTest(server=server), self.assertRaises(sep12_submit.StatusCheckError):
                sep12_submit.submit_customer(
                    server, "donor-kyc", "token", self.fields, opener=self.opener,
                )
        self.assertEqual(self.opener.requests, [])

    def test_requires_customer_id_in_provider_response(self):
        opener = RecordingOpener(FakeResponse(b'{"status":"ACCEPTED"}'))
        with self.assertRaisesRegex(sep12_submit.StatusCheckError, "customer ID"):
            sep12_submit.submit_customer(
                self.server, "donor-kyc", "token", self.fields, opener=opener,
            )


    def test_cli_prints_only_provider_id_not_customer_fields(self):
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".json") as source:
            json.dump(self.fields, source)
            source.flush()
            output = io.StringIO()
            with (
                patch.dict("os.environ", {
                    "SEP12_TOKEN": "short-lived-jwt",
                    "SEP12_DONOR_TYPE": "donor-kyc",
                }, clear=True),
                patch.object(sep12_submit, "OPENER", self.opener),
                redirect_stdout(output),
            ):
                result = sep12_submit.main([
                    "donor", "--server", self.server, "--data-file", source.name,
                ])
        self.assertEqual(result, 0)
        self.assertEqual(output.getvalue(), "provider-customer-123\n")
        self.assertNotIn("Fictional", output.getvalue())
        self.assertNotIn("Donor", output.getvalue())

    def test_http_errors_do_not_disclose_provider_body(self):
        error = HTTPError(self.server, 401, "private customer details", {}, None)
        opener = RecordingOpener(error)
        with self.assertRaisesRegex(sep12_submit.StatusCheckError, "HTTP 401") as raised:
            sep12_submit.submit_customer(
                self.server, "donor-kyc", "token", self.fields, opener=opener,
            )
        self.assertNotIn("private customer details", str(raised.exception))


    def test_cli_can_discover_sep12_server_from_home_domain(self):
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".json") as source:
            json.dump(self.fields, source)
            source.flush()
            discovery = patch("examples.sep12_submit.discover_sep12_server",
                              return_value="https://discovered.anchor.test/kyc")
            with (
                discovery as discover,
                patch.dict("os.environ", {
                    "SEP12_TOKEN": "short-lived-jwt",
                    "SEP12_DONOR_TYPE": "donor-kyc",
                }, clear=True),
                patch.object(sep12_submit, "OPENER", self.opener),
            ):
                self.assertEqual(sep12_submit.main([
                    "donor", "--home-domain", "anchor.test", "--data-file", source.name,
                ]), 0)
            discover.assert_called_once_with("anchor.test")
        self.assertEqual(urlsplit(self.opener.requests[0][0].full_url).netloc, "discovered.anchor.test")

if __name__ == "__main__":
    unittest.main()
