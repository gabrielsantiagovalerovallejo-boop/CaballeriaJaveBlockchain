"""Submit SEP-9 customer fields to an anchor through SEP-12 PUT /customer.

The JSON data file may contain personal information. Keep it outside version control,
restrict its filesystem permissions, and never attach it to logs or demo recordings.
"""
import argparse
import json
import os
import sys
from http import HTTPStatus
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .sep12_discovery import Sep12DiscoveryError, discover_sep12_server
from .sep12_status import (
    MAX_RESPONSE_BYTES,
    TIMEOUT_SECONDS,
    TYPE_VARIABLES,
    StatusCheckError,
    is_safe_bearer_token,
    is_safe_provider_identifier,
)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # SEP-12 bearer tokens must not be forwarded to a redirect destination.
        return None


OPENER = build_opener(NoRedirect())
RESERVED_FIELDS = {"id", "type", "account", "memo", "memo_type", "transaction_id"}


def submit_customer(server, customer_type, token, fields, *, customer_id=None, opener=None):
    """Create or update the authenticated SEP-12 customer and return its provider ID."""
    opener = opener or OPENER
    provider = urlsplit(server)
    if (
        provider.scheme != "https" or not provider.hostname
        or provider.username is not None or provider.password is not None
        or provider.query or provider.fragment
    ):
        raise StatusCheckError("Provide the trusted SEP-12 HTTPS base URL.")
    if not is_safe_provider_identifier(customer_type, max_length=128) or not is_safe_bearer_token(token):
        raise StatusCheckError("Provider type and SEP-10 token are required.")
    if not isinstance(fields, dict) or not fields:
        raise StatusCheckError("The SEP-12 data file must contain a non-empty JSON object.")
    if any(not isinstance(key, str) or not key.strip() for key in fields):
        raise StatusCheckError("SEP-12 field names must be non-empty strings.")
    if RESERVED_FIELDS.intersection(fields):
        raise StatusCheckError("The data file must contain customer fields only; protocol fields are supplied separately.")
    if customer_id is not None and not is_safe_provider_identifier(customer_id):
        raise StatusCheckError("Customer ID cannot be blank.")

    payload = dict(fields)
    payload["type"] = customer_type.strip()
    if customer_id is not None:
        payload["id"] = customer_id.strip()
    try:
        request_body = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode("utf-8")
    except (TypeError, ValueError, UnicodeError):
        raise StatusCheckError("SEP-12 customer fields must be JSON-serializable.") from None
    if len(request_body) > MAX_RESPONSE_BYTES:
        raise StatusCheckError("SEP-12 customer data exceeded the request size limit.")
    endpoint = urlunsplit(provider._replace(path=provider.path.rstrip("/") + "/customer"))
    request = Request(
        endpoint,
        data=request_body,
        headers={
            "Accept": "application/json", "User-Agent": "truway-kyc-demo/1.0",
            "Authorization": f"Bearer {token.strip()}",
            "Content-Type": "application/json",
        },
        method="PUT",
    )
    try:
        with opener.open(request, timeout=TIMEOUT_SECONDS) as response:
            if response.status not in (HTTPStatus.OK, HTTPStatus.ACCEPTED):
                raise StatusCheckError("Expected HTTP 200 or 202 from the SEP-12 provider.")
            body = response.read(MAX_RESPONSE_BYTES + 1)
    except HTTPError as error:
        if getattr(error, "fp", None) is not None:
            error.close()
        raise StatusCheckError(f"SEP-12 provider returned HTTP {error.code}.") from None
    except (TimeoutError, URLError, OSError):
        raise StatusCheckError("Could not reach the SEP-12 provider.") from None

    if len(body) > MAX_RESPONSE_BYTES:
        raise StatusCheckError("SEP-12 response exceeded the size limit.")
    try:
        result = json.loads(body)
    except (UnicodeError, ValueError):
        raise StatusCheckError("SEP-12 provider did not return valid JSON.") from None
    customer_id_result = result.get("id") if isinstance(result, dict) else None
    if not is_safe_provider_identifier(customer_id_result):
        raise StatusCheckError("SEP-12 provider response did not contain a customer ID.")
    customer_id_result = customer_id_result.strip()
    if customer_id is not None and customer_id_result != customer_id.strip():
        raise StatusCheckError("SEP-12 provider returned a different customer ID for an update.")
    return customer_id_result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("role", choices=TYPE_VARIABLES)
    endpoint = parser.add_mutually_exclusive_group(required=True)
    endpoint.add_argument("--server", help="Trusted SEP-12 HTTPS base URL")
    endpoint.add_argument("--home-domain", help="Discover KYC_SERVER from the anchor stellar.toml (SEP-1)")
    parser.add_argument("--data-file", required=True, help="Local JSON file containing anchor-required SEP-9 fields")
    parser.add_argument("--customer-id", help="Existing provider customer ID to update")
    args = parser.parse_args(argv)

    type_variable = TYPE_VARIABLES[args.role]
    customer_type = os.environ.get(type_variable, "")
    token = os.environ.get("SEP12_TOKEN", "")
    if not customer_type.strip() or not token.strip():
        print(f"Set {type_variable} and SEP12_TOKEN before submitting.", file=sys.stderr)
        return 1
    try:
        with open(args.data_file, "r", encoding="utf-8") as source:
            fields = json.load(source)
        server = args.server or discover_sep12_server(args.home_domain)
        customer_id = submit_customer(
            server, customer_type, token, fields, customer_id=args.customer_id,
        )
    except OSError:
        print("Could not read the SEP-12 data file.", file=sys.stderr)
        return 1
    except json.JSONDecodeError:
        print("SEP-12 data file must contain valid JSON.", file=sys.stderr)
        return 1
    except (StatusCheckError, Sep12DiscoveryError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 1

    # The provider ID is printed only so the operator can pass it to the status
    # check. Customer fields and provider response bodies are never echoed.
    print(customer_id)
    return 0


if __name__ == "__main__":
    sys.exit(main())
