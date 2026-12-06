"""Authenticate a Stellar account with a SEP-10 anchor and print its session token.

This command is intended for controlled testnet use. Production browser wallets should
sign the challenge in the wallet (for example, Freighter) rather than expose a seed
phrase to an application process.
"""

import argparse
import json
import os
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .sep_domain import normalize_home_domain
from .sep12_status import is_safe_bearer_token
from .sep10_token import Sep10TokenError, subject_from_sep10_token

try:
    import tomllib
except ModuleNotFoundError:  # Python 3.10
    import tomli as tomllib


MAX_RESPONSE_BYTES = 1024 * 1024
TIMEOUT_SECONDS = 10


class Sep10Error(Exception):
    """SEP-10 discovery or authentication failed."""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # Never forward authentication material to a redirected host.
        return None


OPENER = build_opener(NoRedirect())


def _read_response(response):
    if response.status != 200:
        raise Sep10Error("SEP-10 provider returned an unexpected HTTP status.")
    body = response.read(MAX_RESPONSE_BYTES + 1)
    if len(body) > MAX_RESPONSE_BYTES:
        raise Sep10Error("SEP-10 provider response exceeded the size limit.")
    return body


def _json_object(body, label):
    try:
        payload = json.loads(body)
    except (UnicodeError, ValueError):
        raise Sep10Error(f"SEP-10 provider returned invalid {label} JSON.") from None
    if not isinstance(payload, dict):
        raise Sep10Error(f"SEP-10 provider returned invalid {label} JSON.")
    return payload


def _https_url(value, label):
    parsed = urlsplit(value)
    if (
        parsed.scheme != "https" or not parsed.hostname
        or parsed.username is not None or parsed.password is not None
        or parsed.fragment
    ):
        raise Sep10Error(f"{label} must be a trusted HTTPS URL.")
    return parsed


def authenticate(home_domain, secret_key, network="testnet", *, opener=OPENER, sdk=None):
    """Discover an anchor, validate and sign its SEP-10 challenge, and return its JWT."""
    try:
        domain = normalize_home_domain(home_domain)
    except ValueError:
        raise Sep10Error("Provide a valid trusted anchor home domain.") from None
    if not secret_key.strip():
        raise Sep10Error("SEP10_SECRET_KEY is required.")

    try:
        if sdk is None:
            from stellar_sdk import Keypair, Network
            from stellar_sdk.sep.stellar_web_authentication import (
                read_challenge_transaction, verify_challenge_transaction,
            )
        else:
            Keypair, Network = sdk.Keypair, sdk.Network
            read_challenge_transaction = sdk.read_challenge_transaction
            verify_challenge_transaction = sdk.verify_challenge_transaction
        keypair = Keypair.from_secret(secret_key)
        network_passphrase = (
            Network.TESTNET_NETWORK_PASSPHRASE
            if network == "testnet" else Network.PUBLIC_NETWORK_PASSPHRASE
        )

        toml_url = f"https://{domain}/.well-known/stellar.toml"
        with opener.open(Request(toml_url, headers={"Accept": "text/plain", "User-Agent": "truway-kyc-demo/1.0"}), timeout=TIMEOUT_SECONDS) as response:
            toml_body = _read_response(response)
        try:
            stellar_toml = tomllib.loads(toml_body.decode("utf-8"))
        except (UnicodeError, ValueError):
            raise Sep10Error("Anchor returned an invalid stellar.toml file.") from None

        toml_passphrase = stellar_toml.get("NETWORK_PASSPHRASE")
        if toml_passphrase and toml_passphrase != network_passphrase:
            raise Sep10Error("Anchor stellar.toml uses a different Stellar network.")
        endpoint = stellar_toml.get("WEB_AUTH_ENDPOINT")
        server_key = stellar_toml.get("SIGNING_KEY")
        if not isinstance(endpoint, str) or not isinstance(server_key, str):
            raise Sep10Error("Anchor stellar.toml must define WEB_AUTH_ENDPOINT and SIGNING_KEY.")
        parsed_endpoint = _https_url(endpoint, "WEB_AUTH_ENDPOINT")
        if parsed_endpoint.query:
            raise Sep10Error("WEB_AUTH_ENDPOINT must not contain a query string.")

        query = urlencode({"account": keypair.public_key, "home_domain": domain})
        challenge_url = urlunsplit(parsed_endpoint._replace(
            query=f"{parsed_endpoint.query}&{query}" if parsed_endpoint.query else query
        ))
        with opener.open(
            Request(challenge_url, headers={"Accept": "application/json", "User-Agent": "truway-kyc-demo/1.0"}),
            timeout=TIMEOUT_SECONDS,
        ) as response:
            challenge_payload = _json_object(_read_response(response), "challenge")
        returned_passphrase = challenge_payload.get("network_passphrase")
        if returned_passphrase and returned_passphrase != network_passphrase:
            raise Sep10Error("SEP-10 challenge uses a different Stellar network.")
        challenge_xdr = challenge_payload.get("transaction")
        if not isinstance(challenge_xdr, str) or not challenge_xdr:
            raise Sep10Error("SEP-10 challenge response did not contain a transaction.")

        # This validates the server signature, sequence number, time bounds,
        # home-domain claim and web-auth-domain claim before asking the wallet to sign.
        challenge = read_challenge_transaction(
            challenge_xdr, server_key, domain, parsed_endpoint.hostname, network_passphrase
        )
        if challenge.client_account_id != keypair.public_key:
            raise Sep10Error("SEP-10 challenge belongs to a different Stellar account.")

        challenge.transaction.sign(keypair)
        signed_xdr = challenge.transaction.to_xdr()
        # Verify both the anchor signature and local account signature before POST.
        verify_challenge_transaction(
            signed_xdr, server_key, domain, parsed_endpoint.hostname, network_passphrase
        )
        body = json.dumps({"transaction": signed_xdr}).encode("utf-8")
        request = Request(
            endpoint,
            data=body,
            headers={"Accept": "application/json", "User-Agent": "truway-kyc-demo/1.0", "Content-Type": "application/json"},
            method="POST",
        )
        with opener.open(request, timeout=TIMEOUT_SECONDS) as response:
            token_payload = _json_object(_read_response(response), "token")
        token = token_payload.get("token")
        if not is_safe_bearer_token(token):
            raise Sep10Error("SEP-10 provider did not issue a valid session token.")
        try:
            token_subject = subject_from_sep10_token(token)
        except Sep10TokenError:
            raise Sep10Error("SEP-10 provider did not issue a valid unexpired JWT.") from None
        if token_subject != keypair.public_key:
            raise Sep10Error("SEP-10 JWT subject does not match the authenticated Stellar account.")
        return token
    except Sep10Error:
        raise
    except ImportError:
        raise Sep10Error("Install the KYC dependencies with: pip install -r requirements-kyc.txt.") from None
    except HTTPError as error:
        if getattr(error, "fp", None) is not None:
            error.close()
        raise Sep10Error(f"SEP-10 provider returned HTTP {error.code}.") from None
    except (TimeoutError, URLError, OSError):
        raise Sep10Error("Could not reach the SEP-10 provider.") from None
    except Exception:
        # SDK parsing/signing errors can contain XDR or provider data; keep output
        # deliberately generic so it cannot disclose credentials or raw responses.
        raise Sep10Error("SEP-10 challenge validation or signing failed.") from None


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("home_domain", help="Anchor domain from its trusted documentation")
    parser.add_argument("--network", choices=("testnet", "mainnet"), default="testnet")
    args = parser.parse_args(argv)
    secret_key = os.environ.get("SEP10_SECRET_KEY", "")
    try:
        # stdout contains only the short-lived JWT so it can be captured by the
        # caller; never print it as part of diagnostics.
        print(authenticate(args.home_domain, secret_key, args.network))
        return 0
    except Sep10Error as error:
        print(str(error), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
