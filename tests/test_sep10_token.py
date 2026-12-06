import base64
import json
import unittest

from examples.sep10_token import Sep10TokenError, subject_from_sep10_token


def token(header, claims):
    def segment(value):
        raw = json.dumps(value, separators=(",", ":")).encode()
        return base64.urlsafe_b64encode(raw).decode().rstrip("=")
    return segment(header) + "." + segment(claims) + ".signature"


class Sep10TokenTests(unittest.TestCase):
    def setUp(self):
        self.subject = "G" + "A" * 55
        self.valid = token(
            {"alg": "RS256", "typ": "JWT"},
            {"sub": self.subject, "iss": "https://anchor.example.test", "iat": 900, "exp": 2000},
        )

    def test_extracts_subject_from_unexpired_signed_jwt(self):
        self.assertEqual(subject_from_sep10_token(self.valid, now=1000), self.subject)

    def test_rejects_expired_token(self):
        expired = token({"alg": "RS256"}, {"sub": self.subject, "iss": "https://anchor.example.test", "iat": 900, "exp": 999})
        with self.assertRaisesRegex(Sep10TokenError, "expired"):
            subject_from_sep10_token(expired, now=1000)

    def test_rejects_unsigned_or_malformed_jwt(self):
        for value in ("", "not-a-jwt", "a.b", "a.b.c.d"):
            with self.subTest(value=value), self.assertRaises(Sep10TokenError):
                subject_from_sep10_token(value, now=1000)
        unsigned = token({"alg": "none"}, {"sub": self.subject, "iss": "https://anchor.example.test", "iat": 900, "exp": 2000})
        with self.assertRaisesRegex(Sep10TokenError, "signed JWT"):
            subject_from_sep10_token(unsigned, now=1000)

    def test_rejects_missing_or_invalid_subject_and_expiry(self):
        invalid_claims = (
            {"exp": 2000},
            {"sub": "C" + "A" * 55, "iss": "https://anchor.example.test", "iat": 900, "exp": 2000},
            {"sub": self.subject, "iss": "https://anchor.example.test", "iat": 900, "exp": "2000"},
            {"sub": self.subject, "iss": "https://anchor.example.test", "iat": 900, "exp": True},
        )
        for claims in invalid_claims:
            with self.subTest(claims=claims), self.assertRaises(Sep10TokenError):
                subject_from_sep10_token(token({"alg": "RS256"}, claims), now=1000)

    def test_rejects_missing_issuer_invalid_issuer_and_future_issued_at(self):
        invalid_claims = (
            {"sub": self.subject, "iat": 900, "exp": 2000},
            {"sub": self.subject, "iss": "http://anchor.example.test", "iat": 900, "exp": 2000},
            {"sub": self.subject, "iss": "https://anchor.example.test", "iat": 1061, "exp": 2000},
            {"sub": self.subject, "iss": "https://anchor.example.test", "iat": 1200, "exp": 1100},
        )
        for claims in invalid_claims:
            with self.subTest(claims=claims), self.assertRaises(Sep10TokenError):
                subject_from_sep10_token(token({"alg": "RS256"}, claims), now=1000)

    def test_rejects_shared_account_subjects_not_supported_by_registry(self):
        for subject in ("G" + "A" * 55 + ":123", "M" + "A" * 55):
            claims = {
                "sub": subject, "iss": "https://anchor.example.test",
                "iat": 900, "exp": 2000,
            }
            with self.subTest(subject=subject), self.assertRaises(Sep10TokenError):
                subject_from_sep10_token(token({"alg": "RS256"}, claims), now=1000)

    def test_rejects_invalid_base64url_in_any_jwt_segment(self):
        invalid_tokens = (
            "%%%." + self.valid.split(".")[1] + ".sig",
            self.valid.rsplit(".", 1)[0] + ".bad+signature",
        )
        for invalid in invalid_tokens:
            with self.subTest(token=invalid), self.assertRaises(Sep10TokenError):
                subject_from_sep10_token(invalid, now=1000)


if __name__ == "__main__":
    unittest.main()
