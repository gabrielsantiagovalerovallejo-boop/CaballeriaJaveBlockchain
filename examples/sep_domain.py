"""Shared validation for trusted Stellar SEP-1 home domains."""

import re

_LABEL = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")


def normalize_home_domain(value):
    """Return a canonical IDNA hostname; reject URL syntax, ports and invalid labels."""
    if not isinstance(value, str):
        raise ValueError("Provide a valid anchor home domain.")
    domain = value.strip()
    if domain.endswith("."):
        domain = domain[:-1]
    if not domain or any(char in domain for char in ("/", "@", ":", "\\", "?", "#")):
        raise ValueError("Provide the anchor home domain, without a URL path or port.")
    try:
        domain = domain.encode("idna").decode("ascii").lower()
    except UnicodeError:
        raise ValueError("Provide a valid IDNA anchor home domain.") from None
    labels = domain.split(".")
    if len(domain) > 253 or any(not _LABEL.fullmatch(label) for label in labels):
        raise ValueError("Provide a valid DNS home domain with no empty or invalid labels.")
    return domain
