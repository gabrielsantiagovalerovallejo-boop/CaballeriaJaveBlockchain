"""Inspect file metadata attached to a SEP-12 customer without downloading evidence."""

import argparse
import json
import os
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .sep12_discovery import Sep12DiscoveryError, discover_sep12_server
from .sep12_status import MAX_RESPONSE_BYTES, TIMEOUT_SECONDS, StatusCheckError, is_safe_bearer_token, is_safe_provider_identifier


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = build_opener(NoRedirect())


def list_customer_files(server, token, *, file_id=None, customer_id=None, opener=None):
    """GET /customer/files and return metadata only; never fetch binary contents."""
    opener = opener or OPENER
    provider = urlsplit(server)
    if (
        provider.scheme != "https" or not provider.hostname
        or provider.username is not None or provider.password is not None
        or provider.query or provider.fragment
    ):
        raise StatusCheckError("Provide the trusted SEP-12 HTTPS base URL.")
    if not is_safe_bearer_token(token):
        raise StatusCheckError("SEP-10 token is required.")
    if (file_id is None) == (customer_id is None):
        raise StatusCheckError("Provide exactly one of file_id or customer_id.")
    identifier = file_id if file_id is not None else customer_id
    if not is_safe_provider_identifier(identifier):
        raise StatusCheckError("File or customer ID cannot be blank.")

    query = {"file_id" if file_id is not None else "customer_id": identifier.strip()}
    endpoint = urlunsplit(provider._replace(
        path=provider.path.rstrip("/") + "/customer/files",
        query=urlencode(query),
    ))
    request = Request(endpoint, headers={
        "Accept": "application/json", "User-Agent": "truway-kyc-demo/1.0",
        "Authorization": f"Bearer {token.strip()}",
    })
    try:
        with opener.open(request, timeout=TIMEOUT_SECONDS) as response:
            if response.status != 200:
                raise StatusCheckError("Expected HTTP 200 from the SEP-12 file endpoint.")
            body = response.read(MAX_RESPONSE_BYTES + 1)
    except HTTPError as error:
        if getattr(error, "fp", None) is not None:
            error.close()
        raise StatusCheckError(f"SEP-12 file lookup returned HTTP {error.code}.") from None
    except (TimeoutError, URLError, OSError):
        raise StatusCheckError("Could not reach the SEP-12 file endpoint.") from None
    if len(body) > MAX_RESPONSE_BYTES:
        raise StatusCheckError("SEP-12 file response exceeded the size limit.")
    try:
        payload = json.loads(body)
    except (UnicodeError, ValueError):
        raise StatusCheckError("SEP-12 file endpoint did not return valid JSON.") from None
    files = payload.get("files") if isinstance(payload, dict) else None
    if not isinstance(files, list):
        raise StatusCheckError("SEP-12 file endpoint returned an invalid files list.")

    safe_files = []
    for item in files:
        if not isinstance(item, dict):
            raise StatusCheckError("SEP-12 file endpoint returned invalid file metadata.")
        returned_id = item.get("file_id")
        content_type = item.get("content_type")
        size = item.get("size")
        expires_at = item.get("expires_at")
        if (
            not is_safe_provider_identifier(returned_id)
            or not is_safe_provider_identifier(content_type, max_length=128)
            or type(size) is not int or size < 0
            or (expires_at is not None and not is_safe_provider_identifier(expires_at, max_length=64))
        ):
            raise StatusCheckError("SEP-12 file endpoint returned invalid file metadata.")
        safe_files.append({
            "file_id": returned_id,
            "content_type": content_type,
            "size": size,
            **({"expires_at": expires_at} if expires_at else {}),
        })
    return safe_files


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    endpoint = parser.add_mutually_exclusive_group(required=True)
    endpoint.add_argument("--server", help="Trusted SEP-12 HTTPS base URL")
    endpoint.add_argument("--home-domain", help="Discover KYC_SERVER from the anchor stellar.toml (SEP-1)")
    lookup = parser.add_mutually_exclusive_group(required=True)
    lookup.add_argument("--file-id")
    lookup.add_argument("--customer-id")
    args = parser.parse_args(argv)
    token = os.environ.get("SEP12_TOKEN", "")
    if not token.strip():
        print("Set SEP12_TOKEN before looking up files.", file=sys.stderr)
        return 1
    try:
        server = args.server or discover_sep12_server(args.home_domain)
        files = list_customer_files(
            server, token, file_id=args.file_id, customer_id=args.customer_id,
        )
    except (StatusCheckError, Sep12DiscoveryError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 1
    # Do not echo customer_id or any document bytes from the provider.
    print(json.dumps({"files": files}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
