"""Discover the exact customer fields requested by an authenticated SEP-12 anchor.

The output contains field schema metadata only. It deliberately excludes
provided field values and human-readable case messages, which may contain PII.
"""
import argparse
import json
import os
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .sep12_discovery import Sep12DiscoveryError, discover_sep12_server
from .sep12_status import MAX_RESPONSE_BYTES, TIMEOUT_SECONDS, TYPE_VARIABLES, StatusCheckError, is_safe_bearer_token, is_safe_provider_identifier

KNOWN_STATUSES = {"ACCEPTED", "PROCESSING", "NEEDS_INFO", "REJECTED"}
KNOWN_FIELD_TYPES = {"string", "binary", "number", "date"}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = build_opener(NoRedirect())


def _safe_fields(raw_fields):
    if raw_fields is None:
        return {}
    if not isinstance(raw_fields, dict):
        raise StatusCheckError("SEP-12 provider returned an invalid fields schema.")
    result = {}
    for name, metadata in raw_fields.items():
        if not isinstance(name, str) or not isinstance(metadata, dict):
            raise StatusCheckError("SEP-12 provider returned an invalid fields schema.")
        field_type = metadata.get("type")
        description = metadata.get("description", "")
        optional = metadata.get("optional", False)
        choices = metadata.get("choices")
        if field_type not in KNOWN_FIELD_TYPES or not isinstance(description, str):
            raise StatusCheckError("SEP-12 provider returned invalid field metadata.")
        if not isinstance(optional, bool):
            raise StatusCheckError("SEP-12 provider returned invalid optional-field metadata.")
        if choices is not None and (
            not isinstance(choices, list) or not all(isinstance(x, str) for x in choices)
        ):
            raise StatusCheckError("SEP-12 provider returned invalid field choices.")
        result[name] = {
            "type": field_type,
            "description": description,
            "optional": optional,
            **({"choices": choices} if choices is not None else {}),
        }
    return result


def customer_requirements(server, customer_type, token, *, customer_id=None, opener=None):
    """GET /customer and return status plus safe metadata for missing fields."""
    opener = opener or OPENER
    provider = urlsplit(server)
    if (provider.scheme != "https" or not provider.hostname or provider.username is not None
            or provider.password is not None or provider.query or provider.fragment):
        raise StatusCheckError("Provide the trusted SEP-12 HTTPS base URL.")
    if not is_safe_provider_identifier(customer_type, max_length=128) or not is_safe_bearer_token(token):
        raise StatusCheckError("Provider type and SEP-10 token are required.")
    if customer_id is not None and not is_safe_provider_identifier(customer_id):
        raise StatusCheckError("Customer ID cannot be blank.")
    query = {"type": customer_type.strip()}
    if customer_id is not None:
        query["id"] = customer_id.strip()
    endpoint = urlunsplit(provider._replace(
        path=provider.path.rstrip("/") + "/customer", query=urlencode(query)
    ))
    request = Request(endpoint, headers={
        "Accept": "application/json", "User-Agent": "truway-kyc-demo/1.0", "Authorization": f"Bearer {token.strip()}"
    })
    try:
        with opener.open(request, timeout=TIMEOUT_SECONDS) as response:
            if response.status != 200:
                raise StatusCheckError("Expected HTTP 200 from the SEP-12 provider.")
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
        payload = json.loads(body)
    except (UnicodeError, ValueError):
        raise StatusCheckError("SEP-12 provider did not return valid JSON.") from None
    if not isinstance(payload, dict) or payload.get("status") not in KNOWN_STATUSES:
        raise StatusCheckError("SEP-12 provider returned an unknown verification status.")
    fields = _safe_fields(payload.get("fields"))
    if payload["status"] == "NEEDS_INFO" and not fields:
        raise StatusCheckError("SEP-12 NEEDS_INFO response omitted its required fields schema.")
    if payload["status"] == "ACCEPTED" and any(
        not metadata["optional"] for metadata in fields.values()
    ):
        raise StatusCheckError("SEP-12 ACCEPTED response still lists a required field.")
    return {"status": payload["status"], "fields": fields}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("role", choices=TYPE_VARIABLES)
    endpoint = parser.add_mutually_exclusive_group(required=True)
    endpoint.add_argument("--server", help="Trusted SEP-12 HTTPS base URL")
    endpoint.add_argument("--home-domain", help="Discover KYC_SERVER from the anchor stellar.toml (SEP-1)")
    lookup = parser.add_mutually_exclusive_group(required=True)
    lookup.add_argument("--customer-id")
    lookup.add_argument("--by-token", action="store_true")
    args = parser.parse_args(argv)
    customer_type = os.environ.get(TYPE_VARIABLES[args.role], "")
    token = os.environ.get("SEP12_TOKEN", "")
    if not customer_type.strip() or not token.strip():
        print(f"Set {TYPE_VARIABLES[args.role]} and SEP12_TOKEN before checking this role.", file=sys.stderr)
        return 1
    try:
        server = args.server or discover_sep12_server(args.home_domain)
        result = customer_requirements(server, customer_type, token,
                                        customer_id=args.customer_id)
    except (StatusCheckError, Sep12DiscoveryError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 1
    print(json.dumps({"role": args.role, **result}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
