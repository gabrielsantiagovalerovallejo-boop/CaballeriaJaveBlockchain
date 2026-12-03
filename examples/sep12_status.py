"""Read a donor or organisation's verification status from a SEP-12 provider."""

import argparse
import json
import os
import sys
from http import HTTPStatus
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class StatusCheckError(Exception):
    """The provider did not return a usable verification status."""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # The bearer token is only for the configured provider.
        return None


OPENER = build_opener(NoRedirect())
CUSTOMER_STATUSES = ("ACCEPTED", "PROCESSING", "NEEDS_INFO", "REJECTED")
TYPE_VARIABLES = {"donor": "SEP12_DONOR_TYPE", "organization": "SEP12_ORGANIZATION_TYPE"}
MAX_RESPONSE_BYTES = 1024 * 1024


def customer_status(server, customer_id, customer_type, token, *, opener=OPENER):
    """Return the SEP-12 status for a customer ID and provider-defined type."""
    provider = urlsplit(server)
    if (
        provider.scheme != "https" or not provider.hostname
        or provider.username is not None or provider.query or provider.fragment
    ):
        raise StatusCheckError("Provide the trusted SEP-12 HTTPS base URL.")
    if not all(value.strip() for value in (customer_id, customer_type, token)):
        raise StatusCheckError("Customer ID, provider type and SEP-10 token are required.")

    query = urlencode({"id": customer_id, "type": customer_type})
    path = provider.path.rstrip("/") + "/customer"
    endpoint = urlunsplit(provider._replace(path=path, query=query))
    request = Request(
        endpoint, headers={"Accept": "application/json", "Authorization": f"Bearer {token}"},
    )

    try:
        with opener.open(request, timeout=10) as response:
            if response.status != HTTPStatus.OK:
                raise StatusCheckError("Expected HTTP 200 from the SEP-12 provider.")
            body = response.read(MAX_RESPONSE_BYTES + 1)
    except HTTPError as error:
        error.close()
        raise StatusCheckError(f"SEP-12 provider returned HTTP {error.code}.") from None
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
    if status not in CUSTOMER_STATUSES:
        raise StatusCheckError("SEP-12 provider returned an unknown verification status.")
    return status


def format_result(role, status):
    return {"role": role, "status": status, "verified": status == "ACCEPTED"}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("role", choices=TYPE_VARIABLES)
    parser.add_argument("--server", required=True, help="Trusted SEP-12 base URL")
    parser.add_argument("--customer-id", required=True, help="Existing customer ID at the provider")
    args = parser.parse_args(argv)

    try:
        status = customer_status(
            args.server, args.customer_id, os.environ.get(TYPE_VARIABLES[args.role], ""),
            os.environ.get("SEP12_TOKEN", ""),
        )
    except (StatusCheckError, ValueError) as error:
        message = str(error) if isinstance(error, StatusCheckError) else "Invalid SEP-12 configuration."
        print(message, file=sys.stderr)
        return 1

    print(json.dumps(format_result(args.role, status)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
