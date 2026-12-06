"""Upload one SEP-12 binary field and link it to a customer with PUT /customer.

Identity evidence is sensitive. File bytes stay in memory, uploads are limited
to 10 MiB, and neither file contents nor provider response bodies are printed.
"""
import argparse
import json
import mimetypes
import os
import re
import secrets
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .sep12_discovery import Sep12DiscoveryError, discover_sep12_server
from .sep12_status import TIMEOUT_SECONDS, TYPE_VARIABLES, StatusCheckError
from .sep12_submit import MAX_RESPONSE_BYTES, RESERVED_FIELDS, submit_customer

MAX_FILE_BYTES = 10 * 1024 * 1024
FIELD_NAME = re.compile(r"^[a-z][a-z0-9_]{0,127}$")
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "application/pdf"}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = build_opener(NoRedirect())


def _endpoint(server):
    provider = urlsplit(server)
    if (provider.scheme != "https" or not provider.hostname or provider.username is not None
            or provider.password is not None or provider.query or provider.fragment):
        raise StatusCheckError("Provide the trusted SEP-12 HTTPS base URL.")
    return urlunsplit(provider._replace(path=provider.path.rstrip("/") + "/customer/files"))


def upload_file(server, token, file_path, *, opener=None):
    """POST a single binary file to /customer/files and return its file_id."""
    opener = opener or OPENER
    if not isinstance(token, str) or not token.strip():
        raise StatusCheckError("SEP-10 token is required.")
    path = Path(file_path)
    try:
        size = path.stat().st_size
        if size <= 0 or size > MAX_FILE_BYTES:
            raise StatusCheckError("Identity file must be between 1 byte and 10 MiB.")
        data = path.read_bytes()
    except OSError:
        raise StatusCheckError("Could not read the identity file.") from None
    if len(data) != size:
        raise StatusCheckError("Identity file changed while it was being read.")
    content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    signatures = {
        "image/jpeg": data.startswith(b"\xff\xd8\xff"),
        "image/png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        "application/pdf": data.startswith(b"%PDF-"),
    }
    if content_type not in ALLOWED_CONTENT_TYPES or not signatures.get(content_type, False):
        raise StatusCheckError("Identity file extension and content must match JPEG, PNG or PDF.")
    filename = re.sub(r"[^A-Za-z0-9._-]", "_", path.name)[:120] or "identity-file"
    boundary = "sep12-" + secrets.token_hex(16)
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode("ascii") + data + f"\r\n--{boundary}--\r\n".encode("ascii")
    request = Request(_endpoint(server), data=body, headers={
        "Accept": "application/json",
        "Authorization": f"Bearer {token.strip()}",
        "Content-Type": f"multipart/form-data; boundary={boundary}",
    }, method="POST")
    try:
        with opener.open(request, timeout=TIMEOUT_SECONDS) as response:
            if response.status != 200:
                raise StatusCheckError("Expected HTTP 200 from SEP-12 file upload.")
            response_body = response.read(MAX_RESPONSE_BYTES + 1)
    except HTTPError as error:
        if getattr(error, "fp", None) is not None:
            error.close()
        raise StatusCheckError(f"SEP-12 file upload returned HTTP {error.code}.") from None
    except (TimeoutError, URLError, OSError):
        raise StatusCheckError("Could not reach the SEP-12 file endpoint.") from None
    if len(response_body) > MAX_RESPONSE_BYTES:
        raise StatusCheckError("SEP-12 file response exceeded the size limit.")
    try:
        result = json.loads(response_body)
    except (UnicodeError, ValueError):
        raise StatusCheckError("SEP-12 file endpoint did not return valid JSON.") from None
    file_id = result.get("file_id") if isinstance(result, dict) else None
    if (
        not isinstance(file_id, str) or not file_id.strip() or len(file_id) > 1024
        or any(ord(char) < 32 or ord(char) == 127 or 0xD800 <= ord(char) <= 0xDFFF for char in file_id)
    ):
        raise StatusCheckError("SEP-12 file response did not contain a valid file_id.")
    if result.get("content_type") != content_type:
        raise StatusCheckError("SEP-12 file response content_type did not match the uploaded file.")
    if type(result.get("size")) is not int or result["size"] != len(data):
        raise StatusCheckError("SEP-12 file response size did not match the uploaded file.")
    return file_id


def upload_and_submit(server, customer_type, token, file_path, field_name, fields,
                      *, customer_id=None, opener=None):
    """Upload a binary field, then associate its file_id using PUT /customer."""
    opener = opener or OPENER
    if not isinstance(field_name, str) or not FIELD_NAME.fullmatch(field_name):
        raise StatusCheckError("Provide a valid SEP-9 binary field name.")
    if not isinstance(fields, dict):
        raise StatusCheckError("Additional customer fields must be a JSON object.")
    if not isinstance(customer_type, str) or not customer_type.strip():
        raise StatusCheckError("Provider customer type is required.")
    if not isinstance(token, str) or not token.strip():
        raise StatusCheckError("SEP-10 token is required.")
    if any(not isinstance(key, str) or not key.strip() for key in fields):
        raise StatusCheckError("SEP-12 field names must be non-empty strings.")
    if RESERVED_FIELDS.intersection(fields):
        raise StatusCheckError("Customer fields must not override SEP-12 protocol fields.")
    if f"{field_name}_file_id" in fields:
        raise StatusCheckError("The binary file reference is supplied by the upload helper.")
    if customer_id is not None and (not isinstance(customer_id, str) or not customer_id.strip()):
        raise StatusCheckError("Customer ID cannot be blank.")
    # Reserve the maximum accepted file_id size (including worst-case JSON
    # escaping) and protocol fields before uploading, avoiding orphaned files
    # when the subsequent PUT would exceed the request limit.
    payload = dict(fields)
    payload[f"{field_name}_file_id"] = "x" * (1024 * 6)
    payload["type"] = customer_type.strip()
    if customer_id is not None:
        payload["id"] = customer_id.strip()
    try:
        encoded_payload = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode("utf-8")
    except (TypeError, ValueError, UnicodeError):
        raise StatusCheckError("SEP-12 customer fields must be JSON-serializable.") from None
    if len(encoded_payload) > MAX_RESPONSE_BYTES:
        raise StatusCheckError("SEP-12 customer data exceeded the request size limit.")
    file_id = upload_file(server, token, file_path, opener=opener)
    payload = dict(fields)
    payload[f"{field_name}_file_id"] = file_id
    return submit_customer(server, customer_type, token, payload,
                           customer_id=customer_id, opener=opener)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("role", choices=TYPE_VARIABLES)
    endpoint = parser.add_mutually_exclusive_group(required=True)
    endpoint.add_argument("--server", help="Trusted SEP-12 HTTPS base URL")
    endpoint.add_argument("--home-domain", help="Discover KYC_SERVER from the anchor stellar.toml (SEP-1)")
    parser.add_argument("--file-field", required=True)
    parser.add_argument("--file", required=True)
    parser.add_argument("--data-file")
    parser.add_argument("--customer-id")
    args = parser.parse_args(argv)
    customer_type = os.environ.get(TYPE_VARIABLES[args.role], "")
    token = os.environ.get("SEP12_TOKEN", "")
    if not customer_type.strip() or not token.strip():
        print(f"Set {TYPE_VARIABLES[args.role]} and SEP12_TOKEN before uploading.", file=sys.stderr)
        return 1
    try:
        fields = {}
        if args.data_file:
            with open(args.data_file, "r", encoding="utf-8") as source:
                fields = json.load(source)
        server = args.server or discover_sep12_server(args.home_domain)
        customer_id = upload_and_submit(server, customer_type, token, args.file,
                                        args.file_field, fields, customer_id=args.customer_id)
    except OSError:
        print("Could not read the SEP-12 data file.", file=sys.stderr)
        return 1
    except json.JSONDecodeError:
        print("SEP-12 data file must contain valid JSON.", file=sys.stderr)
        return 1
    except (StatusCheckError, Sep12DiscoveryError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 1
    print(customer_id)
    return 0


if __name__ == "__main__":
    sys.exit(main())
