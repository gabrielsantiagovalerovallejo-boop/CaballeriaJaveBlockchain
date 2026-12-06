import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit

from examples import sep12_files_list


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


class Sep12FilesListTests(unittest.TestCase):
    def setUp(self):
        self.server = "https://anchor.example.test/kyc"
        self.token = "short-lived-jwt"
        self.payload = {
            "files": [{
                "file_id": "file-123", "content_type": "image/jpeg", "size": 4096,
                "expires_at": "2027-01-01T00:00:00Z",
                "customer_id": "private-customer-id",
            }],
        }

    def test_lists_file_metadata_by_customer_without_exposing_customer_id(self):
        opener = RecordingOpener(FakeResponse(json.dumps(self.payload).encode()))
        files = sep12_files_list.list_customer_files(
            self.server, self.token, customer_id="customer-123", opener=opener,
        )
        self.assertEqual(files, [{
            "file_id": "file-123", "content_type": "image/jpeg", "size": 4096,
            "expires_at": "2027-01-01T00:00:00Z",
        }])
        request, timeout = opener.requests[0]
        self.assertEqual(request.get_method(), "GET")
        self.assertEqual(request.get_header("Authorization"), "Bearer short-lived-jwt")
        self.assertEqual(urlsplit(request.full_url).path, "/kyc/customer/files")
        self.assertEqual(parse_qs(urlsplit(request.full_url).query), {
            "customer_id": ["customer-123"],
        })
        self.assertEqual(timeout, sep12_files_list.TIMEOUT_SECONDS)

    def test_lists_by_file_id_and_cli_prints_sanitized_metadata(self):
        opener = RecordingOpener(FakeResponse(json.dumps(self.payload).encode()))
        files = sep12_files_list.list_customer_files(
            self.server, self.token, file_id="file-123", opener=opener,
        )
        self.assertEqual(files[0]["file_id"], "file-123")
        self.assertEqual(parse_qs(urlsplit(opener.requests[0][0].full_url).query), {
            "file_id": ["file-123"],
        })

        output = io.StringIO()
        with (
            patch.dict("os.environ", {"SEP12_TOKEN": self.token}, clear=True),
            patch.object(sep12_files_list, "OPENER", RecordingOpener(
                FakeResponse(json.dumps(self.payload).encode())
            )),
            redirect_stdout(output),
        ):
            self.assertEqual(sep12_files_list.main([
                "--server", self.server, "--customer-id", "customer-123",
            ]), 0)
        self.assertIn("file-123", output.getvalue())
        self.assertNotIn("private-customer-id", output.getvalue())

    def test_requires_exactly_one_identifier_and_secure_url(self):
        opener = RecordingOpener(FakeResponse(b'{"files":[]}'))
        for kwargs in ({}, {"file_id": "file", "customer_id": "customer"}):
            with self.subTest(kwargs=kwargs), self.assertRaises(sep12_files_list.StatusCheckError):
                sep12_files_list.list_customer_files(
                    self.server, self.token, opener=opener, **kwargs,
                )
        with self.assertRaises(sep12_files_list.StatusCheckError):
            sep12_files_list.list_customer_files(
                "http://anchor.example.test/kyc", self.token,
                customer_id="customer", opener=opener,
            )
        self.assertEqual(opener.requests, [])

    def test_rejects_invalid_metadata_and_oversized_response(self):
        for payload in (
            {"files": [{"file_id": "x", "content_type": "image/jpeg", "size": True}]},
            {"files": "not-a-list"},
            {"files": [None]},
        ):
            with self.subTest(payload=payload), self.assertRaises(sep12_files_list.StatusCheckError):
                sep12_files_list.list_customer_files(
                    self.server, self.token, customer_id="customer",
                    opener=RecordingOpener(FakeResponse(json.dumps(payload).encode())),
                )
        with self.assertRaisesRegex(sep12_files_list.StatusCheckError, "size limit"):
            sep12_files_list.list_customer_files(
                self.server, self.token, customer_id="customer",
                opener=RecordingOpener(FakeResponse(
                    b"x" * (sep12_files_list.MAX_RESPONSE_BYTES + 1)
                )),
            )

    def test_provider_error_does_not_echo_response_body(self):
        error = HTTPError(self.server, 404, "private customer details", {}, None)
        with self.assertRaisesRegex(sep12_files_list.StatusCheckError, "HTTP 404") as raised:
            sep12_files_list.list_customer_files(
                self.server, self.token, customer_id="customer",
                opener=RecordingOpener(error),
            )
        self.assertNotIn("private customer details", str(raised.exception))


if __name__ == "__main__":
    unittest.main()
