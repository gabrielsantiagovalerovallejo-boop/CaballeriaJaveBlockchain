"""Request deletion of a SEP-12 customer record for the authenticated Stellar account."""

import argparse
import base64
import binascii
import os
import re
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .sep12_discovery import Sep12DiscoveryError, discover_sep12_server
from .sep12_status import TIMEOUT_SECONDS, StatusCheckError, is_safe_bearer_token

ACCOUNT_FORMATS = {"G": (6 << 3, 32), "C": (2 << 3, 32)}


def valid_account(value):
    """Validate a Stellar account StrKey prefix, payload length and CRC."""
    if not isinstance(value, str) or not value or value[0] not in ACCOUNT_FORMATS:
        return False
    version, payload_size = ACCOUNT_FORMATS[value[0]]
    padding = "=" * ((8 - len(value) % 8) % 8)
    try:
        raw = base64.b32decode(value + padding)
    except (ValueError, binascii.Error):
        return False
    return (
        len(raw) == payload_size + 3 and raw[0] == version
        and raw[-2:] == binascii.crc_hqx(raw[:-2], 0).to_bytes(2, "little")
    )


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = build_opener(NoRedirect())


def delete_customer(server, account, token, *, memo=None, memo_type=None, opener=None):
    """Send authenticated DELETE /customer/{account}; return only on HTTP 200."""
    opener = opener or OPENER
    provider = urlsplit(server)
    if (
        provider.scheme != "https" or not provider.hostname
        or provider.username is not None or provider.password is not None
        or provider.query or provider.fragment
    ):
        raise StatusCheckError("Provide the trusted SEP-12 HTTPS base URL.")
    if not valid_account(account):
        raise StatusCheckError("SEP-12 deletion requires a valid Stellar G... or C... account.")
    if not is_safe_bearer_token(token):
        raise StatusCheckError("SEP-10 token is required.")
    if memo is not None and (not isinstance(memo, str) or not memo.strip()):
        raise StatusCheckError("Memo cannot be blank.")
    if memo_type is not None and memo_type not in {"text", "id", "hash"}:
        raise StatusCheckError("Memo type must be text, id or hash.")
    if memo_type is not None and memo is None:
        raise StatusCheckError("Memo type requires a memo.")
    if memo_type == "id":
        if not re.fullmatch(r"[0-9]{1,20}", memo) or int(memo) > (2**64 - 1):
            raise StatusCheckError("ID memo must be an unsigned 64-bit integer.")
    if memo_type == "hash":
        try:
            decoded_memo = base64.b64decode(memo, validate=True)
        except (ValueError, binascii.Error):
            raise StatusCheckError("Hash memo must be valid base64.") from None
        if len(decoded_memo) != 32:
            raise StatusCheckError("Hash memo must decode to exactly 32 bytes.")
    if account.startswith("C") and memo is not None:
        raise StatusCheckError("Contract accounts cannot be deleted with a memo.")

    # SEP-12 specifies memo and memo_type in an optional form-encoded DELETE body,
    # not as query parameters. This is a protocol-defined DELETE request body.
    body_fields = {}
    if memo is not None:
        body_fields["memo"] = memo
    if memo_type is not None:
        body_fields["memo_type"] = memo_type
    body = urlencode(body_fields).encode("utf-8") if body_fields else None
    path = provider.path.rstrip("/") + "/customer/" + account
    endpoint = urlunsplit(provider._replace(path=path, query=""))
    headers = {
        "Accept": "application/json", "User-Agent": "truway-kyc-demo/1.0",
        "Authorization": f"Bearer {token.strip()}",
    }
    if body is not None:
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    request = Request(endpoint, data=body, headers=headers, method="DELETE")
    try:
        with opener.open(request, timeout=TIMEOUT_SECONDS) as response:
            if response.status != 200:
                raise StatusCheckError("Expected HTTP 200 from the SEP-12 deletion endpoint.")
    except HTTPError as error:
        if getattr(error, "fp", None) is not None:
            error.close()
        raise StatusCheckError(f"SEP-12 customer deletion returned HTTP {error.code}.") from None
    except (TimeoutError, URLError, OSError):
        raise StatusCheckError("Could not reach the SEP-12 deletion endpoint.") from None
    return True


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    endpoint = parser.add_mutually_exclusive_group(required=True)
    endpoint.add_argument("--server", help="Trusted SEP-12 HTTPS base URL")
    endpoint.add_argument("--home-domain", help="Discover KYC_SERVER from the anchor stellar.toml (SEP-1)")
    parser.add_argument("--account", required=True, help="Stellar account bound to the SEP-12 customer")
    parser.add_argument("--memo", help="Optional shared-account memo")
    parser.add_argument("--memo-type", choices=("text", "id", "hash"))
    parser.add_argument("--confirm-delete", action="store_true", required=True,
                        help="Confirm this destructive customer-data deletion request")
    args = parser.parse_args(argv)
    token = os.environ.get("SEP12_TOKEN", "")
    if not token.strip():
        print("Set SEP12_TOKEN before requesting deletion.", file=sys.stderr)
        return 1
    try:
        server = args.server or discover_sep12_server(args.home_domain)
        delete_customer(server, args.account, token, memo=args.memo,
                        memo_type=args.memo_type)
    except (StatusCheckError, Sep12DiscoveryError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 1
    print("SEP-12 customer deletion request accepted by the provider.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
