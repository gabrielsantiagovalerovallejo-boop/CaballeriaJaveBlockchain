import io
import json
import unittest
from examples import sep12_requirements


class FakeResponse(io.BytesIO):
    status = 200
    def __enter__(self):
        return self
    def __exit__(self, *_):
        self.close()


class RecordingOpener:
    def __init__(self, payload):
        self.payload = payload
        self.requests = []
    def open(self, request, *, timeout):
        self.requests.append((request, timeout))
        return FakeResponse(json.dumps(self.payload).encode())


class Sep12RequirementsTests(unittest.TestCase):
    def test_returns_required_field_schema_without_provided_values(self):
        opener = RecordingOpener({
            "id": "customer-secret",
            "status": "NEEDS_INFO",
            "message": "private case message",
            "fields": {
                "photo_id_front": {"type": "binary", "description": "Front of ID"},
                "email_address": {"type": "string", "description": "Email", "optional": True,
                                  "choices": ["a@example.test"]},
            },
            "provided_fields": {"first_name": {"type": "string", "value": "Private Name"}},
        })
        result = sep12_requirements.customer_requirements(
            "https://anchor.example.test/kyc", "donor", "jwt",
            customer_id="customer-secret", opener=opener)
        self.assertEqual(result["status"], "NEEDS_INFO")
        self.assertEqual(result["fields"]["photo_id_front"]["type"], "binary")
        self.assertNotIn("provided_fields", result)
        self.assertNotIn("message", result)
        request = opener.requests[0][0]
        self.assertIn("id=customer-secret", request.full_url)
        self.assertEqual(request.get_header("Authorization"), "Bearer jwt")

    def test_rejects_needs_info_without_fields(self):
        opener = RecordingOpener({"status": "NEEDS_INFO"})
        with self.assertRaisesRegex(sep12_requirements.StatusCheckError, "omitted"):
            sep12_requirements.customer_requirements(
                "https://anchor.example.test/kyc", "donor", "jwt", opener=opener)

    def test_rejects_unknown_status_and_invalid_field_type(self):
        for payload in ({"status": "UNKNOWN"}, {
            "status": "NEEDS_INFO", "fields": {"id_photo": {"type": "secret"}}
        }):
            with self.subTest(payload=payload), self.assertRaises(
                sep12_requirements.StatusCheckError
            ):
                sep12_requirements.customer_requirements(
                    "https://anchor.example.test/kyc", "donor", "jwt",
                    opener=RecordingOpener(payload))

    def test_rejects_non_https_before_request(self):
        opener = RecordingOpener({"status": "ACCEPTED"})
        with self.assertRaises(sep12_requirements.StatusCheckError):
            sep12_requirements.customer_requirements(
                "http://anchor.example.test/kyc", "donor", "jwt", opener=opener)
        self.assertEqual(opener.requests, [])


if __name__ == "__main__":
    unittest.main()
