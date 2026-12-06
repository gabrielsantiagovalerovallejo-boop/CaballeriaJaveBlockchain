import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch
from urllib.parse import urlsplit

from examples import sep12_files


class FakeResponse(io.BytesIO):
    def __init__(self, body, status=200):
        super().__init__(body)
        self.status = status
    def __enter__(self):
        return self
    def __exit__(self, *_):
        self.close()


class RecordingOpener:
    def __init__(self, responses):
        self.responses = list(responses)
        self.requests = []
    def open(self, request, *, timeout):
        self.requests.append((request, timeout))
        response = self.responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return response


class Sep12FileTests(unittest.TestCase):
    def test_upload_uses_multipart_and_returns_file_id(self):
        with tempfile.NamedTemporaryFile(suffix=".jpg") as source:
            source.write(b"\xff\xd8\xfffake-jpeg")
            source.flush()
            opener = RecordingOpener([FakeResponse(b'{"file_id":"file-123","content_type":"image/jpeg","size":12}')])
            file_id = sep12_files.upload_file("https://anchor.example.test/kyc",
                                              "jwt", source.name, opener=opener)
        self.assertEqual(file_id, "file-123")
        request, _ = opener.requests[0]
        self.assertEqual(request.get_method(), "POST")
        self.assertEqual(urlsplit(request.full_url).path, "/kyc/customer/files")
        self.assertEqual(request.get_header("Authorization"), "Bearer jwt")
        self.assertIn("multipart/form-data; boundary=", request.get_header("Content-type"))
        self.assertIn(b'name="file"; filename=', request.data)
        self.assertIn(b"fake-jpeg", request.data)

    def test_upload_is_linked_in_following_customer_put(self):
        with tempfile.NamedTemporaryFile(suffix=".png") as source:
            source.write(b"\x89PNG\r\n\x1a\npng")
            source.flush()
            opener = RecordingOpener([
                FakeResponse(b'{"file_id":"file-456","content_type":"image/png","size":11}'),
                FakeResponse(b'{"id":"customer-789"}', 202),
            ])
            customer = sep12_files.upload_and_submit(
                "https://anchor.example.test/kyc", "donor", "jwt", source.name,
                "photo_id_front", {"first_name": "Fictional"}, opener=opener)
        self.assertEqual(customer, "customer-789")
        self.assertEqual([x[0].get_method() for x in opener.requests], ["POST", "PUT"])
        payload = json.loads(opener.requests[1][0].data)
        self.assertEqual(payload["photo_id_front_file_id"], "file-456")
        self.assertEqual(payload["first_name"], "Fictional")

    def test_rejects_invalid_field_and_insecure_url(self):
        with self.assertRaises(sep12_files.StatusCheckError):
            sep12_files.upload_and_submit("https://anchor.example.test/kyc", "donor",
                "jwt", "missing.jpg", "../photo", {}, opener=RecordingOpener([]))
        with tempfile.NamedTemporaryFile(suffix=".jpg") as source:
            source.write(b"not-an-image")
            source.flush()
            with self.assertRaises(sep12_files.StatusCheckError):
                sep12_files.upload_file("http://anchor.example.test/kyc", "jwt",
                                        source.name, opener=RecordingOpener([]))

    def test_rejects_invalid_customer_payload_before_file_upload(self):
        with tempfile.NamedTemporaryFile(suffix=".jpg") as source:
            source.write(b"\xff\xd8\xffdemo")
            source.flush()
            for fields in ({"type": "attacker-type"}, {"bad": float("nan")},
                           {"photo_id_front_file_id": "forged-file-id"}):
                opener = RecordingOpener([])
                with self.subTest(fields=fields), self.assertRaises(sep12_files.StatusCheckError):
                    sep12_files.upload_and_submit(
                        "https://anchor.example.test/kyc", "donor", "jwt", source.name,
                        "photo_id_front", fields, opener=opener,
                    )
                self.assertEqual(opener.requests, [])

    def test_preflights_full_customer_put_size_before_upload(self):
        with tempfile.NamedTemporaryFile(suffix=".jpg") as source:
            source.write(b"\xff\xd8\xffdemo")
            source.flush()
            opener = RecordingOpener([])
            with self.assertRaisesRegex(sep12_files.StatusCheckError, "size limit"):
                sep12_files.upload_and_submit(
                    "https://anchor.example.test/kyc", "donor", "jwt", source.name,
                    "photo_id_front",
                    {"notes": "x" * (sep12_files.MAX_RESPONSE_BYTES - 100)},
                    opener=opener,
                )
            self.assertEqual(opener.requests, [])

    def test_rejects_oversized_provider_file_id(self):
        with tempfile.NamedTemporaryFile(suffix=".jpg") as source:
            source.write(b"\xff\xd8\xffdemo")
            source.flush()
            payload = {
                "file_id": "x" * 1025, "content_type": "image/jpeg", "size": 7,
            }
            with self.assertRaisesRegex(sep12_files.StatusCheckError, "valid file_id"):
                sep12_files.upload_file(
                    "https://anchor.example.test/kyc", "jwt", source.name,
                    opener=RecordingOpener([FakeResponse(json.dumps(payload).encode())]),
                )

    def test_rejects_extension_spoofing(self):
        with tempfile.NamedTemporaryFile(suffix=".jpg") as source:
            source.write(b"not-a-jpeg")
            source.flush()
            with self.assertRaisesRegex(sep12_files.StatusCheckError, "content must match"):
                sep12_files.upload_file("https://anchor.example.test/kyc", "jwt",
                                        source.name, opener=RecordingOpener([]))

    def test_rejects_unsupported_file_type(self):
        with tempfile.NamedTemporaryFile(suffix=".txt") as source:
            source.write(b"text")
            source.flush()
            with self.assertRaises(sep12_files.StatusCheckError):
                sep12_files.upload_file("https://anchor.example.test/kyc", "jwt",
                                        source.name, opener=RecordingOpener([]))

    def test_rejects_mismatched_file_metadata(self):
        with tempfile.NamedTemporaryFile(suffix=".jpg") as source:
            source.write(b"\xff\xd8\xffdemo")
            source.flush()
            for payload in (
                {"file_id": "file-1", "content_type": "image/png", "size": 7},
                {"file_id": "file-1", "content_type": "image/jpeg", "size": 8},
            ):
                with self.subTest(payload=payload), self.assertRaises(sep12_files.StatusCheckError):
                    sep12_files.upload_file(
                        "https://anchor.example.test/kyc", "jwt", source.name,
                        opener=RecordingOpener([FakeResponse(json.dumps(payload).encode())]),
                    )

    def test_rejects_missing_file_id_without_echoing_response(self):
        with tempfile.NamedTemporaryFile(suffix=".pdf") as source:
            source.write(b"%PDF-1.7 fake-pdf")
            source.flush()
            opener = RecordingOpener([FakeResponse(b'{"private":"sensitive"}')])
            with self.assertRaisesRegex(sep12_files.StatusCheckError, "file_id"):
                sep12_files.upload_file("https://anchor.example.test/kyc", "jwt",
                                        source.name, opener=opener)


    def test_cli_discovers_endpoint_and_uploads_then_links_file(self):
        with tempfile.NamedTemporaryFile(suffix=".jpg") as source:
            source.write(b"\xff\xd8\xffdemo")
            source.flush()
            opener = RecordingOpener([
                FakeResponse(b'{"file_id":"file-live-demo","content_type":"image/jpeg","size":7}'),
                FakeResponse(b'{"id":"customer-live-demo"}'),
            ])
            discovery = patch("examples.sep12_files.discover_sep12_server",
                              return_value="https://discovered.anchor.test/kyc")
            output = io.StringIO()
            with (
                patch.dict("os.environ", {
                    "SEP12_TOKEN": "jwt", "SEP12_DONOR_TYPE": "donor-kyc",
                }, clear=True),
                discovery as discover,
                patch.object(sep12_files, "OPENER", opener),
                redirect_stdout(output),
            ):
                self.assertEqual(sep12_files.main([
                    "donor", "--home-domain", "anchor.test", "--file-field",
                    "photo_id_front", "--file", source.name,
                ]), 0)
            discover.assert_called_once_with("anchor.test")
        self.assertEqual(output.getvalue(), "customer-live-demo\n")
        self.assertEqual([request.get_method() for request, _ in opener.requests], ["POST", "PUT"])

if __name__ == "__main__":
    unittest.main()
