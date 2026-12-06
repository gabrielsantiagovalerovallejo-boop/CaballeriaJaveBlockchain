import io
import unittest
from urllib.error import HTTPError
from urllib.parse import urlsplit

from examples.sep12_discovery import Sep12DiscoveryError, discover_sep12_server


class FakeResponse(io.BytesIO):
    status = 200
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


class Sep12DiscoveryTests(unittest.TestCase):
    def test_prefers_kyc_server_over_transfer_server(self):
        opener = RecordingOpener(FakeResponse(
            b'KYC_SERVER = "https://kyc.anchor.test/api"\nTRANSFER_SERVER = "https://transfer.anchor.test"'
        ))
        self.assertEqual(discover_sep12_server("anchor.test", opener=opener),
                         "https://kyc.anchor.test/api")
        request, timeout = opener.requests[0]
        self.assertEqual(urlsplit(request.full_url).path, "/.well-known/stellar.toml")
        self.assertEqual(timeout, 10)

    def test_falls_back_to_transfer_server(self):
        opener = RecordingOpener(FakeResponse(b'TRANSFER_SERVER = "https://anchor.test/sep6/"'))
        self.assertEqual(discover_sep12_server("anchor.test", opener=opener),
                         "https://anchor.test/sep6")

    def test_rejects_untrusted_home_domain_before_network(self):
        opener = RecordingOpener(FakeResponse(b""))
        for domain in ("http://anchor.test", "anchor.test/path", "user@anchor.test", "anchor.test:8443"):
            with self.subTest(domain=domain), self.assertRaises(Sep12DiscoveryError):
                discover_sep12_server(domain, opener=opener)
        self.assertEqual(opener.requests, [])

    def test_rejects_missing_or_insecure_advertised_endpoint(self):
        for toml in (
            b'WEB_AUTH_ENDPOINT = "https://anchor.test/auth"',
            b'KYC_SERVER = "http://anchor.test/kyc"',
            b'KYC_SERVER = "https://user:pass@anchor.test/kyc"',
            b'KYC_SERVER = "https://anchor.test/kyc?token=x"',
        ):
            with self.subTest(toml=toml), self.assertRaises(Sep12DiscoveryError):
                discover_sep12_server("anchor.test", opener=RecordingOpener(FakeResponse(toml)))

    def test_rejects_malformed_and_oversized_toml(self):
        for body in (b"not toml [", b"x" * (1024 * 1024 + 1)):
            with self.subTest(size=len(body)), self.assertRaises(Sep12DiscoveryError):
                discover_sep12_server("anchor.test", opener=RecordingOpener(FakeResponse(body)))

    def test_http_error_does_not_expose_provider_body(self):
        error = HTTPError("https://anchor.test/.well-known/stellar.toml", 500, "private", {}, None)
        with self.assertRaisesRegex(Sep12DiscoveryError, "HTTP 500") as raised:
            discover_sep12_server("anchor.test", opener=RecordingOpener(error))
        self.assertNotIn("private", str(raised.exception))


if __name__ == "__main__":
    unittest.main()
