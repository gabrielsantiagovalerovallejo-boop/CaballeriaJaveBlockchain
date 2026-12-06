"""Discover the SEP-12 service advertised by a trusted Stellar home domain (SEP-1)."""

import urllib.error
from urllib.parse import urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

try:
    import tomllib
except ModuleNotFoundError:  # Python 3.10
    import tomli as tomllib

MAX_TOML_BYTES = 1024 * 1024
TIMEOUT_SECONDS = 10


class Sep12DiscoveryError(ValueError):
    """The trusted home domain does not advertise a usable SEP-12 endpoint."""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # Discovery must not silently move trust to a different home domain.
        return None


OPENER = build_opener(NoRedirect())


def discover_sep12_server(home_domain, *, opener=OPENER):
    """Return KYC_SERVER, falling back to TRANSFER_SERVER, from stellar.toml."""
    domain = home_domain.strip().lower().rstrip(".")
    try:
        parsed_domain = urlsplit(f"https://{domain}") if domain else None
        domain_host = parsed_domain.hostname if parsed_domain else None
        domain_port = parsed_domain.port if parsed_domain else None
    except ValueError:
        raise Sep12DiscoveryError("Provide a valid anchor home domain.") from None
    if (
        not domain or "://" in domain or "/" in domain or "@" in domain
        or parsed_domain is None or domain_host != domain
        or domain_port is not None
    ):
        raise Sep12DiscoveryError("Provide the trusted anchor home domain, without a URL path or port.")

    url = f"https://{domain}/.well-known/stellar.toml"
    try:
        with opener.open(Request(url, headers={"Accept": "text/plain"}), timeout=TIMEOUT_SECONDS) as response:
            if response.status != 200:
                raise Sep12DiscoveryError("Anchor stellar.toml returned an unexpected HTTP status.")
            body = response.read(MAX_TOML_BYTES + 1)
    except Sep12DiscoveryError:
        raise
    except urllib.error.HTTPError as error:
        if getattr(error, "fp", None) is not None:
            error.close()
        raise Sep12DiscoveryError(f"Anchor stellar.toml returned HTTP {error.code}.") from None
    except (TimeoutError, urllib.error.URLError, OSError):
        raise Sep12DiscoveryError("Could not retrieve the anchor stellar.toml file.") from None

    if len(body) > MAX_TOML_BYTES:
        raise Sep12DiscoveryError("Anchor stellar.toml exceeded the size limit.")
    try:
        metadata = tomllib.loads(body.decode("utf-8"))
    except (UnicodeError, ValueError):
        raise Sep12DiscoveryError("Anchor returned an invalid stellar.toml file.") from None

    # SEP-12 requires KYC_SERVER when available; TRANSFER_SERVER is the fallback.
    endpoint = metadata.get("KYC_SERVER") or metadata.get("TRANSFER_SERVER")
    if not isinstance(endpoint, str) or not endpoint.strip():
        raise Sep12DiscoveryError("Anchor stellar.toml must define KYC_SERVER or TRANSFER_SERVER.")
    try:
        parsed = urlsplit(endpoint.strip())
        endpoint_host = parsed.hostname
        endpoint_username = parsed.username
        endpoint_password = parsed.password
    except ValueError:
        raise Sep12DiscoveryError("Advertised SEP-12 endpoint must be a valid HTTPS base URL.") from None
    if (
        parsed.scheme != "https" or not endpoint_host
        or endpoint_username is not None or endpoint_password is not None
        or parsed.query or parsed.fragment
    ):
        raise Sep12DiscoveryError("Advertised SEP-12 endpoint must be a trusted HTTPS base URL.")
    return urlunsplit(parsed._replace(path=parsed.path.rstrip("/")))
