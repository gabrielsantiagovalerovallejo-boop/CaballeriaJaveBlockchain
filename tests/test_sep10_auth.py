import base64
import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from examples import sep10_auth


class FakeKeypair:
    public_key = "GCLIENT"

    @classmethod
    def from_secret(cls, secret):
        if secret != "test-secret":
            raise ValueError("invalid secret")
        return cls()


class FakeTransaction:
    def __init__(self):
        self.signed_by = None

    def sign(self, keypair):
        self.signed_by = keypair.public_key

    def to_xdr(self):
        return "signed-challenge-xdr"


class FakeSDK:
    Keypair = FakeKeypair
    Network = SimpleNamespace(
        TESTNET_NETWORK_PASSPHRASE="Test SDF Network ; September 2015",
        PUBLIC_NETWORK_PASSPHRASE="Public Global Stellar Network ; September 2015",
    )
    transaction = FakeTransaction()
    seen = {}
    verified = []

    @classmethod
    def read_challenge_transaction(cls, xdr, server, domain, auth_domain, passphrase):
        cls.seen = {
            "xdr": xdr, "server": server, "domain": domain,
            "auth_domain": auth_domain, "passphrase": passphrase,
        }
        return SimpleNamespace(transaction=cls.transaction, client_account_id="GCLIENT")

    @classmethod
    def verify_challenge_transaction(cls, xdr, server, domain, auth_domain, passphrase):
        cls.verified.append((xdr, server, domain, auth_domain, passphrase))


class FakeResponse(io.BytesIO):
    status = 200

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


def response(body):
    return FakeResponse(body.encode())


def jwt_for(subject):
    def segment(value):
        raw = json.dumps(value, separators=(",", ":")).encode()
        return base64.urlsafe_b64encode(raw).decode().rstrip("=")
    return segment({"alg": "RS256", "typ": "JWT"}) + "." + segment({
        "sub": subject, "iss": "https://anchor.example.test", "iat": 1700000000, "exp": 4102444800,
    }) + ".anchor-signature"


class Sep10AuthTests(unittest.TestCase):
    def setUp(self):
        FakeSDK.transaction = FakeTransaction()
        FakeSDK.seen = {}
        FakeSDK.verified = []
        self.opener = RecordingOpener([
            response('WEB_AUTH_ENDPOINT = "https://auth.anchor.test/auth"\nSIGNING_KEY = "GSERVER"'),
            response(json.dumps({"transaction": "server-signed-challenge"})),
            response(json.dumps({"token": jwt_for("GCLIENT")})),
        ])

    def test_discovers_validates_signs_and_exchanges_sep10_challenge(self):
        token = sep10_auth.authenticate(
            "anchor.test", "test-secret", opener=self.opener, sdk=FakeSDK,
        )
        self.assertEqual(token, jwt_for("GCLIENT"))
        self.assertEqual(len(self.opener.requests), 3)
        discovery, challenge, submit = [item[0] for item in self.opener.requests]
        self.assertEqual(discovery.full_url, "https://anchor.test/.well-known/stellar.toml")
        self.assertEqual(parse_qs(urlsplit(challenge.full_url).query), {
            "account": ["GCLIENT"], "home_domain": ["anchor.test"],
        })
        self.assertEqual(submit.get_method(), "POST")
        self.assertEqual(json.loads(submit.data), {"transaction": "signed-challenge-xdr"})
        self.assertEqual(FakeSDK.transaction.signed_by, "GCLIENT")
        self.assertEqual(FakeSDK.verified, [(
            "signed-challenge-xdr", "GSERVER", "anchor.test", "auth.anchor.test",
            FakeSDK.Network.TESTNET_NETWORK_PASSPHRASE,
        )])
        self.assertEqual(FakeSDK.seen, {
            "xdr": "server-signed-challenge", "server": "GSERVER",
            "domain": "anchor.test", "auth_domain": "auth.anchor.test",
            "passphrase": FakeSDK.Network.TESTNET_NETWORK_PASSPHRASE,
        })
        self.assertTrue(all(timeout == sep10_auth.TIMEOUT_SECONDS for _, timeout in self.opener.requests))



    def test_rejects_stellar_toml_for_a_different_network(self):
        opener = RecordingOpener([
            response(
                'NETWORK_PASSPHRASE = "Public Global Stellar Network ; September 2015"\n'
                'WEB_AUTH_ENDPOINT = "https://auth.anchor.test/auth"\n'
                'SIGNING_KEY = "GSERVER"'
            ),
        ])
        with self.assertRaisesRegex(sep10_auth.Sep10Error, "stellar.toml uses a different Stellar network"):
            sep10_auth.authenticate("anchor.test", "test-secret", opener=opener, sdk=FakeSDK)
        self.assertEqual(len(opener.requests), 1)

    def test_rejects_challenge_for_a_different_network(self):
        opener = RecordingOpener([
            response('WEB_AUTH_ENDPOINT = "https://auth.anchor.test/auth"\nSIGNING_KEY = "GSERVER"'),
            response(json.dumps({
                "transaction": "server-signed-challenge",
                "network_passphrase": "Public Global Stellar Network ; September 2015",
            })),
        ])
        with self.assertRaisesRegex(sep10_auth.Sep10Error, "different Stellar network"):
            sep10_auth.authenticate("anchor.test", "test-secret", opener=opener, sdk=FakeSDK)
        self.assertEqual(len(opener.requests), 2)

    def test_rejects_wrong_client_account_before_posting(self):
        original = FakeSDK.__dict__["read_challenge_transaction"]
        FakeSDK.read_challenge_transaction = lambda *args: SimpleNamespace(
            transaction=FakeTransaction(), client_account_id="GOTHER",
        )
        try:
            with self.assertRaisesRegex(sep10_auth.Sep10Error, "different Stellar account"):
                sep10_auth.authenticate(
                    "anchor.test", "test-secret", opener=self.opener, sdk=FakeSDK,
                )
            self.assertEqual(len(self.opener.requests), 2)
        finally:
            FakeSDK.read_challenge_transaction = original

    def test_rejects_http_auth_endpoint_without_sending_challenge(self):
        opener = RecordingOpener([
            response('WEB_AUTH_ENDPOINT = "http://auth.anchor.test/auth"\nSIGNING_KEY = "GSERVER"'),
        ])
        with self.assertRaisesRegex(sep10_auth.Sep10Error, "HTTPS"):
            sep10_auth.authenticate("anchor.test", "test-secret", opener=opener, sdk=FakeSDK)
        self.assertEqual(len(opener.requests), 1)

    def test_rejects_jwt_for_a_different_stellar_account(self):
        opener = RecordingOpener([
            response('WEB_AUTH_ENDPOINT = "https://auth.anchor.test/auth"\nSIGNING_KEY = "GSERVER"'),
            response(json.dumps({"transaction": "server-signed-challenge"})),
            response(json.dumps({"token": jwt_for("GOTHER")})),
        ])
        with self.assertRaisesRegex(sep10_auth.Sep10Error, "JWT subject does not match"):
            sep10_auth.authenticate("anchor.test", "test-secret", opener=opener, sdk=FakeSDK)
        self.assertEqual(len(opener.requests), 3)

    def test_rejects_missing_session_token(self):
        opener = RecordingOpener([
            response('WEB_AUTH_ENDPOINT = "https://auth.anchor.test/auth"\nSIGNING_KEY = "GSERVER"'),
            response(json.dumps({"transaction": "server-signed-challenge"})),
            response(json.dumps({"access_token": "not-the-sep10-token"})),
        ])
        with self.assertRaisesRegex(sep10_auth.Sep10Error, "did not issue"):
            sep10_auth.authenticate("anchor.test", "test-secret", opener=opener, sdk=FakeSDK)

    def test_main_never_prints_token_on_stderr(self):
        output, errors = io.StringIO(), io.StringIO()
        with (
            patch.dict("os.environ", {"SEP10_SECRET_KEY": "test-secret"}, clear=True),
            patch.object(sep10_auth, "authenticate", return_value=jwt_for("GCLIENT")),
            redirect_stdout(output), redirect_stderr(errors),
        ):
            self.assertEqual(sep10_auth.main(["anchor.test"]), 0)
        self.assertEqual(output.getvalue(), jwt_for("GCLIENT") + "\n")
        self.assertEqual(errors.getvalue(), "")


if __name__ == "__main__":
    unittest.main()
