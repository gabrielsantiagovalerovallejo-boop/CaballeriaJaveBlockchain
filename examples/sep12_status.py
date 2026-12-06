"""Read a donor or organisation's verification status from a SEP-12 provider."""

import argparse
import json
import os
import sys
from http import HTTPStatus
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .sep12_discovery import Sep12DiscoveryError, discover_sep12_server


class StatusCheckError(Exception):
    """The provider did not return a usable verification status."""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # The bearer token is only for the configured provider.
        return None


OPENER = build_opener(NoRedirect())
CUSTOMER_STATUS_ORDER = ("ACCEPTED", "PROCESSING", "NEEDS_INFO", "REJECTED")
CUSTOMER_STATUSES = frozenset(CUSTOMER_STATUS_ORDER)
TYPE_VARIABLES = {"donor": "SEP12_DONOR_TYPE", "organization": "SEP12_ORGANIZATION_TYPE"}
MAX_RESPONSE_BYTES = 1024 * 1024
TIMEOUT_SECONDS = 10

def is_safe_bearer_token(value):
    """Accept a bounded, printable compact bearer token without header whitespace."""
    return (
        isinstance(value, str) and 0 < len(value) <= 8192
        and value == value.strip()
        and all(33 <= ord(char) <= 126 for char in value)
    )


def is_safe_provider_identifier(value, *, max_length=1024):
    """Bound opaque anchor IDs and reject whitespace, controls, and escapes."""
    return (
        isinstance(value, str) and 0 < len(value) <= max_length
        and value == value.strip()
        and not any(
            char == "\\" or ord(char) < 32 or ord(char) == 127
            or 0xD800 <= ord(char) <= 0xDFFF
            for char in value
        )
)
PROVIDER_ERRORS = {
    HTTPStatus.UNAUTHORIZED: "Check that the token is valid for this provider.",
    HTTPStatus.FORBIDDEN: "The token does not grant access to this verification request.",
    HTTPStatus.NOT_FOUND: "The provider could not find this customer.",
    HTTPStatus.TOO_MANY_REQUESTS: "The provider rate limited the request. Try again later.",
}


def customer_status(server, customer_id, customer_type, token, *, opener=OPENER):
    """Return the SEP-12 status for a customer ID and provider-defined type."""
    provider = urlsplit(server)
    if (
        provider.scheme != "https" or not provider.hostname
        or provider.username is not None or provider.password is not None
        or provider.query or provider.fragment
    ):
        raise StatusCheckError("Provide the trusted SEP-12 HTTPS base URL.")
    if not is_safe_provider_identifier(customer_type, max_length=128) or not is_safe_bearer_token(token):
        raise StatusCheckError("Provider type and SEP-10 token are required.")
    if customer_id is not None and not is_safe_provider_identifier(customer_id):
        raise StatusCheckError("Customer ID cannot be blank. Use token lookup to omit it.")

    customer_type = customer_type.strip()
    token = token.strip()
    query_fields = {"type": customer_type}
    if customer_id is not None:
        query_fields["id"] = customer_id.strip()
    query = urlencode(query_fields)
    path = provider.path.rstrip("/") + "/customer"
    endpoint = urlunsplit(provider._replace(path=path, query=query))
    request = Request(
        endpoint, headers={"Accept": "application/json", "User-Agent": "truway-kyc-demo/1.0", "Authorization": f"Bearer {token}"},
    )

    try:
        with opener.open(request, timeout=TIMEOUT_SECONDS) as response:
            if response.status != HTTPStatus.OK:
                raise StatusCheckError("Expected HTTP 200 from the SEP-12 provider.")
            body = response.read(MAX_RESPONSE_BYTES + 1)
    except HTTPError as error:
        if getattr(error, "fp", None) is not None:
            error.close()
        message = f"SEP-12 provider returned HTTP {error.code}."
        explanation = PROVIDER_ERRORS.get(error.code)
        if explanation:
            message += f" {explanation}"
        raise StatusCheckError(message) from None
    except (TimeoutError, URLError) as error:
        if isinstance(error, TimeoutError) or isinstance(error.reason, TimeoutError):
            raise StatusCheckError("The SEP-12 provider took too long to respond.") from None
        raise StatusCheckError("Could not reach the SEP-12 provider.") from None
    except OSError:
        raise StatusCheckError("Could not reach the SEP-12 provider.") from None

    if len(body) > MAX_RESPONSE_BYTES:
        raise StatusCheckError("SEP-12 response exceeded the size limit.")
    try:
        payload = json.loads(body)
    except (UnicodeError, ValueError):
        raise StatusCheckError("SEP-12 provider did not return valid JSON.") from None

    status = payload.get("status") if isinstance(payload, dict) else None
    if not isinstance(status, str) or not status.strip():
        raise StatusCheckError("SEP-12 provider response omitted a valid verification status.")
    if status not in CUSTOMER_STATUSES:
        # Preserve an explicit unknown state so the attestation workflow can
        # fail closed to Unverified instead of leaving a prior approval active.
        return "UNKNOWN"
    if status == "ACCEPTED" and "fields" in payload:
        fields = payload["fields"]
        if not isinstance(fields, dict):
            raise StatusCheckError("SEP-12 ACCEPTED response returned an invalid fields schema.")
        for name, metadata in fields.items():
            if not isinstance(name, str) or not isinstance(metadata, dict):
                raise StatusCheckError("SEP-12 ACCEPTED response returned invalid field metadata.")
            optional = metadata.get("optional", False)
            if not isinstance(optional, bool):
                raise StatusCheckError("SEP-12 ACCEPTED response returned invalid optional-field metadata.")
            if not optional:
                raise StatusCheckError("SEP-12 ACCEPTED response still lists a required field.")
    return status


def format_result(role, status):
    return {"role": role, "status": status, "verified": status == "ACCEPTED"}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("role", choices=TYPE_VARIABLES)
    endpoint = parser.add_mutually_exclusive_group(required=True)
    endpoint.add_argument("--server", help="Trusted SEP-12 base URL")
    endpoint.add_argument("--home-domain", help="Discover KYC_SERVER from the anchor stellar.toml (SEP-1)")
    lookup = parser.add_mutually_exclusive_group(required=True)
    lookup.add_argument("--customer-id", help="Existing customer ID at the provider")
    lookup.add_argument(
        "--by-token", action="store_true", help="Let the provider identify the token's customer",
    )
    args = parser.parse_args(argv)

    type_variable = TYPE_VARIABLES[args.role]
    customer_type = os.environ.get(type_variable, "")
    token = os.environ.get("SEP12_TOKEN", "")
    if not customer_type.strip() or not token.strip():
        print(f"Set {type_variable} and SEP12_TOKEN before checking this role.", file=sys.stderr)
        return 1

    try:
        server = args.server or discover_sep12_server(args.home_domain)
        status = customer_status(server, args.customer_id, customer_type, token)
    except (StatusCheckError, Sep12DiscoveryError, ValueError) as error:
        message = str(error) if isinstance(error, (StatusCheckError, Sep12DiscoveryError)) else "Invalid SEP-12 configuration."
        print(message, file=sys.stderr)
        return 1

    print(json.dumps(format_result(args.role, status)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
