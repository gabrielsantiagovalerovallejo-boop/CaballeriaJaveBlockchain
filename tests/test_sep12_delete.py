import base64
import binascii
import io
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit

from examples import sep12_delete


def strkey(prefix, version, payload):
    raw = bytes([version]) + payload
    checksum = binascii.crc_hqx(raw, 0).to_bytes(2, "little")
    return base64.b32encode(raw + checksum).decode("ascii").rstrip("=")


class FakeResponse(io.BytesIO):
    def __init__(self, status=200):
        super().__init__(b"")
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


class Sep12DeleteTests(unittest.TestCase):
    def setUp(self):
        self.server = "https://anchor.example.test/kyc"
        self.account = strkey("G", 6 << 3, b"\x01" * 32)

    def test_delete_uses_authenticated_request_and_shared_account_memo(self):
        opener = RecordingOpener(FakeResponse())
        self.assertTrue(sep12_delete.delete_customer(
            self.server, self.account, "jwt", memo="shared+user", memo_type="text",
            opener=opener,
        ))
        request, timeout = opener.requests[0]
        self.assertEqual(request.get_method(), "DELETE")
        self.assertEqual(urlsplit(request.full_url).path, "/kyc/customer/" + self.account)
        self.assertEqual(urlsplit(request.full_url).query, "")
        self.assertEqual(parse_qs(request.data.decode("utf-8")), {
            "memo": ["shared+user"], "memo_type": ["text"],
        })
        self.assertEqual(request.get_header("Content-type"), "application/x-www-form-urlencoded")
        self.assertEqual(request.get_header("Authorization"), "Bearer jwt")
        self.assertEqual(timeout, sep12_delete.TIMEOUT_SECONDS)

    def test_accepts_muxed_and_contract_accounts_without_memo(self):
        for account in (self.account, strkey("C", 2 << 3, b"\x03" * 32)):
            with self.subTest(account_prefix=account[0]):
                opener = RecordingOpener(FakeResponse())
                self.assertTrue(sep12_delete.delete_customer(
                    self.server, account, "jwt", opener=opener,
                ))
        with self.assertRaisesRegex(sep12_delete.StatusCheckError, "cannot be deleted with a memo"):
            sep12_delete.delete_customer(
                self.server, strkey("C", 2 << 3, b"\x03" * 32), "jwt", memo="1",
                opener=RecordingOpener(FakeResponse()),
            )

    def test_rejects_invalid_inputs_before_network(self):
        for server, account, memo, memo_type in (
            ("http://anchor.example.test/kyc", self.account, None, None),
            (self.server, "not-an-account", None, None),
            (self.server, self.account, None, "text"),
            (self.server, self.account, " ", None),
        ):
            opener = RecordingOpener(FakeResponse())
            with self.subTest(server=server, account=account, memo_type=memo_type):
                with self.assertRaises(sep12_delete.StatusCheckError):
                    sep12_delete.delete_customer(
                        server, account, "jwt", memo=memo, memo_type=memo_type,
                        opener=opener,
                    )
                self.assertEqual(opener.requests, [])

    def test_rejects_muxed_account_and_allows_sep12_text_memo_length(self):
        muxed = strkey("M", 12 << 3, b"\x02" * 40)
        with self.assertRaisesRegex(sep12_delete.StatusCheckError, "G... or C..."):
            sep12_delete.delete_customer(
                self.server, muxed, "jwt", opener=RecordingOpener(FakeResponse()),
            )
        # SEP-12 customer memos are not constrained to Stellar transaction memo
        # text's 28-byte limit; the specification's own example uses a UUID.
        opener = RecordingOpener(FakeResponse())
        self.assertTrue(sep12_delete.delete_customer(
            self.server, self.account, "jwt",
            memo="21bf91a4-7db1-401d-8108-fab7660a45d6",
            memo_type="text", opener=opener,
        ))

    def test_validates_legacy_memo_encodings(self):
        opener = RecordingOpener(FakeResponse())
        self.assertTrue(sep12_delete.delete_customer(
            self.server, self.account, "jwt", memo="18446744073709551615",
            memo_type="id", opener=opener,
        ))
        self.assertTrue(sep12_delete.delete_customer(
            self.server, self.account, "jwt", memo="eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHg=",
            memo_type="hash", opener=opener,
        ))
        for memo, memo_type in (
            ("-1", "id"), ("18446744073709551616", "id"),
            ("not-base64", "hash"), ("eA==", "hash"), ("x" * 29, "text"),
        ):
            with self.subTest(memo_type=memo_type, memo=memo[:12]):
                with self.assertRaises(sep12_delete.StatusCheckError):
                    sep12_delete.delete_customer(
                        self.server, self.account, "jwt", memo=memo,
                        memo_type=memo_type, opener=RecordingOpener(FakeResponse()),
                    )

    def test_provider_error_does_not_echo_response_body(self):
        error = HTTPError(self.server, 404, "private customer details", {}, None)
        with self.assertRaisesRegex(sep12_delete.StatusCheckError, "HTTP 404") as raised:
            sep12_delete.delete_customer(
                self.server, self.account, "jwt", opener=RecordingOpener(error),
            )
        self.assertNotIn("private customer details", str(raised.exception))

    def test_cli_requires_explicit_confirmation(self):
        with patch.dict("os.environ", {"SEP12_TOKEN": "jwt"}, clear=True):
            with self.assertRaises(SystemExit):
                sep12_delete.main([
                    "--server", self.server, "--account", self.account,
                ])


if __name__ == "__main__":
    unittest.main()
