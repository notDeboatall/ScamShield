"""URL inspection without ever fetching or opening URLs."""

import ipaddress
import re
from urllib.parse import unquote, urlsplit

_SCHEME_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.\-]*://")


def is_official_domain(host: str, official_domains: list[str]) -> bool:
    """Return True only for exact match or proper subdomain of an official domain."""
    h = host.lower().rstrip(".")
    for domain in official_domains:
        d = domain.lower().rstrip(".")
        if h == d or h.endswith("." + d):
            return True
    return False


def _matches_domain_list(host: str, domains: list[str]) -> bool:
    return is_official_domain(host, domains)


def inspect_url(url: str, rules: dict) -> list[str]:
    """Return triggered URL flag codes for a normalized URL string."""
    candidate = (url or "").strip()
    if not candidate:
        return []

    if not _SCHEME_RE.match(candidate):
        candidate = "http://" + candidate

    parsed = urlsplit(candidate)
    netloc = parsed.netloc
    host = (parsed.hostname or "").lower().rstrip(".")
    if not host:
        return []

    path = unquote(parsed.path or "").lower()
    flags: list[str] = []

    if parsed.scheme.lower() == "http":
        flags.append("URL_NO_HTTPS")

    if "@" in netloc:
        flags.append("URL_AT_SIGN")

    is_ip = False
    try:
        ipaddress.ip_address(host)
        is_ip = True
        flags.append("URL_IP_HOST")
    except ValueError:
        pass

    if any(label.startswith("xn--") for label in host.split(".")):
        flags.append("URL_PUNYCODE")

    if _matches_domain_list(host, rules.get("shorteners", [])):
        flags.append("URL_SHORTENER")

    suspicious_tlds = {t.lower().lstrip(".") for t in rules.get("suspicious_tlds", [])}
    if not is_ip and "." in host:
        tld = host.rsplit(".", 1)[-1]
        if tld in suspicious_tlds:
            flags.append("URL_SUSPICIOUS_TLD")

    if not is_official_domain(host, rules.get("official_domains", [])):
        brands = [b.lower() for b in rules.get("brands", [])]
        if any(b and b in host for b in brands):
            flags.append("URL_BRAND_LOOKALIKE")

        lure_words = [w.lower() for w in rules.get("lure_words", [])]
        target = f"{host} {path}"
        if any(w and w in target for w in lure_words):
            flags.append("SCAM_LURE_WORDS")

    return flags
