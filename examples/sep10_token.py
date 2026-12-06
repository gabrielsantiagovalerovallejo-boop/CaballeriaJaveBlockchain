"""Minimal SEP-10 JWT claim checks used to bind a reviewed case to its wallet.

The anchor's SEP-12 endpoint remains responsible for validating the JWT signature.
This module only checks the signed-token shape, expiry and subject claim before
allowing a case to be synchronized to the on-chain subject address.
"""
import base64
import binascii
import json
import time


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
    if len(parts) != 3 or any(not part for part in parts):
        raise Sep10TokenError("SEP-10 token is not a valid compact JWT.")
    header = _decode_segment(parts[0])
    claims = _decode_segment(parts[1])
    algorithm = header.get("alg")
    if not isinstance(algorithm, str) or algorithm.lower() == "none":
        raise Sep10TokenError("SEP-10 token must use a signed JWT algorithm.")
    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject.startswith("G"):
        raise Sep10TokenError("SEP-10 token does not identify a Stellar account subject.")
    expiry = claims.get("exp")
    if type(expiry) is not int:
        raise Sep10TokenError("SEP-10 token must contain an integer expiry claim.")
    current_time = int(time.time()) if now is None else int(now)
    if expiry <= current_time:
        raise Sep10TokenError("SEP-10 token has expired; authenticate again.")
    return subject
