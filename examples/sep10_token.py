"""Minimal SEP-10 JWT claim checks used to bind a reviewed case to its wallet.

The anchor's SEP-12 endpoint remains responsible for validating the JWT signature.
This module only checks the signed-token shape, expiry and subject claim before
allowing a case to be synchronized to the on-chain subject address.
"""
import base64
import binascii
import json
import math
import re
import time
from urllib.parse import urlsplit


class Sep10TokenError(ValueError):
    """The supplied SEP-10 token cannot be safely bound to a Stellar subject."""


def _decode_segment(segment):
    if not isinstance(segment, str) or not segment:
        raise Sep10TokenError("SEP-10 token is not a valid compact JWT.")
    try:
        padding = "=" * ((4 - len(segment) % 4) % 4)
        raw = base64.b64decode(segment + padding, altchars=b"-_", validate=True)
        value = json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeError, binascii.Error):
        raise Sep10TokenError("SEP-10 token is not a valid compact JWT.") from None
    if not isinstance(value, dict):
        raise Sep10TokenError("SEP-10 token is not a valid compact JWT.")
    return value


def subject_from_sep10_token(token, *, now=None):
    """Return the unexpired SEP-10 JWT subject; the provider must verify signature."""
    if not isinstance(token, str) or len(token) > 8192:
        raise Sep10TokenError("SEP-10 token is missing or exceeds the size limit.")
    parts = token.split(".")
    if (
        len(parts) != 3
        or any(not part or not re.fullmatch(r"[A-Za-z0-9_-]+", part) for part in parts)
    ):
        raise Sep10TokenError("SEP-10 token is not a valid compact JWT.")
    header = _decode_segment(parts[0])
    claims = _decode_segment(parts[1])
    algorithm = header.get("alg")
    if not isinstance(algorithm, str) or algorithm.lower() == "none":
        raise Sep10TokenError("SEP-10 token must use a signed JWT algorithm.")
    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject.startswith("G") or ":" in subject:
        raise Sep10TokenError(
            "SEP-10 token must identify one non-muxed Stellar G-account subject."
        )
    issuer = claims.get("iss")
    if not isinstance(issuer, str) or not issuer:
        raise Sep10TokenError("SEP-10 token must contain an issuer claim.")
    try:
        issuer_url = urlsplit(issuer)
    except ValueError:
        raise Sep10TokenError("SEP-10 token issuer must be a valid HTTPS URI.") from None
    if (
        issuer_url.scheme != "https" or not issuer_url.hostname
        or issuer_url.username is not None or issuer_url.password is not None
        or issuer_url.query or issuer_url.fragment
    ):
        raise Sep10TokenError("SEP-10 token issuer must be a valid HTTPS URI.")
    issued_at = claims.get("iat")
    expiry = claims.get("exp")
    for claim_name, claim_value in (("issued-at", issued_at), ("expiry", expiry)):
        if (
            isinstance(claim_value, bool)
            or not isinstance(claim_value, (int, float))
            or not math.isfinite(claim_value)
        ):
            raise Sep10TokenError(f"SEP-10 token must contain a numeric {claim_name} claim.")
    current_time = time.time() if now is None else float(now)
    if issued_at > current_time + 60:
        raise Sep10TokenError("SEP-10 token issued-at claim is in the future.")
    if expiry <= issued_at or expiry <= current_time:
        raise Sep10TokenError("SEP-10 token has expired or has an invalid lifetime; authenticate again.")
    return subject
