"""URL inspection without ever fetching or opening URLs, with highlight spans."""

import ipaddress
import re
from urllib.parse import urlsplit

from .normalizer import Span, identity_spans, lower_with_map, span_for_slice, unquote_with_map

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


def _find_url_parts(
    candidate: str,
    prefix_len: int,
    orig_len: int,
) -> tuple[tuple[int, int] | None, tuple[int, int], tuple[int, int], tuple[int, int]]:
    """Return (scheme_range, netloc_range, host_range, path_range) in original url coordinates."""
    parsed = urlsplit(candidate)
    if prefix_len == 0:
        scheme_end = len(parsed.scheme)
        scheme_range: tuple[int, int] | None = (0, scheme_end)
        netloc_start = scheme_end + 3  # skip "://"
    else:
        scheme_range = None
        netloc_start = 0

    netloc_end = netloc_start + len(parsed.netloc)
    netloc_range = (max(0, netloc_start), min(orig_len, netloc_end))

    # Locate host inside netloc (after optional userinfo@, without port/IPv6 brackets).
    at_idx = parsed.netloc.rfind("@")
    host_area_start = netloc_start + (at_idx + 1 if at_idx != -1 else 0)
    host_area = parsed.netloc[at_idx + 1 :] if at_idx != -1 else parsed.netloc
    if host_area.startswith("["):
        close_idx = host_area.find("]")
        raw_host_start = host_area_start + 1
        raw_host_end = host_area_start + close_idx if close_idx != -1 else netloc_end
    else:
        colon_idx = host_area.find(":")
        raw_host_start = host_area_start
        raw_host_end = host_area_start + (colon_idx if colon_idx != -1 else len(host_area))

    # Trim trailing dots from host range to match parsed.hostname.rstrip(".").
    while raw_host_end > raw_host_start and (raw_host_end - 1) < orig_len:
        ch = candidate[prefix_len + raw_host_end - 1]
        if ch == ".":
            raw_host_end -= 1
        else:
            break
    host_range = (max(0, raw_host_start), min(orig_len, raw_host_end))

    path_start = netloc_end
    path_end = path_start + len(parsed.path or "")
    path_range = (max(0, path_start), min(orig_len, path_end))
    return scheme_range, netloc_range, host_range, path_range


def _find_substring_spans(
    text_lower: str,
    text_spans: list[Span],
    terms: list[str],
) -> list[Span]:
    out: list[Span] = []
    for raw_term in terms:
        term = raw_term.lower()
        if not term:
            continue
        start = 0
        while True:
            idx = text_lower.find(term, start)
            if idx == -1:
                break
            sp = span_for_slice(text_spans, idx, idx + len(term))
            if sp is not None:
                out.append(sp)
            start = idx + max(1, len(term))
    return out


def inspect_url_with_matches(
    url: str,
    rules: dict,
    spans: list[Span] | None = None,
) -> dict[str, list[Span]]:
    """Return triggered URL flag codes mapped to original-text highlight spans."""
    raw_url = url or ""
    url_spans = identity_spans(raw_url) if spans is None else spans
    lead = len(raw_url) - len(raw_url.lstrip())
    stripped = raw_url.strip()
    if not stripped:
        return {}
    s_spans = url_spans[lead : lead + len(stripped)]

    if _SCHEME_RE.match(stripped):
        candidate = stripped
        prefix_len = 0
    else:
        candidate = "http://" + stripped
        prefix_len = 7

    parsed = urlsplit(candidate)
    netloc = parsed.netloc
    host = (parsed.hostname or "").lower().rstrip(".")
    if not host:
        return {}

    scheme_range, netloc_range, host_range, path_range = _find_url_parts(
        candidate, prefix_len, len(stripped)
    )
    host_slice_spans = s_spans[host_range[0] : host_range[1]]
    host_text = stripped[host_range[0] : host_range[1]]
    host_lower, host_lower_spans = lower_with_map(host_text, host_slice_spans)

    path_raw = stripped[path_range[0] : path_range[1]]
    path_raw_spans = s_spans[path_range[0] : path_range[1]]
    path_decoded, path_decoded_spans = unquote_with_map(path_raw, path_raw_spans)
    path_lower, path_lower_spans = lower_with_map(path_decoded, path_decoded_spans)

    flag_spans: dict[str, list[Span]] = {}

    def _add(code: str, new_spans: list[Span]) -> None:
        flag_spans.setdefault(code, []).extend(new_spans)

    if parsed.scheme.lower() == "http":
        if scheme_range is not None:
            sp = span_for_slice(s_spans, scheme_range[0], scheme_range[1])
            _add("URL_NO_HTTPS", [sp] if sp is not None else [])
        else:
            _add("URL_NO_HTTPS", [])

    if "@" in netloc:
        at_spans: list[Span] = []
        for idx in range(netloc_range[0], netloc_range[1]):
            if stripped[idx] == "@":
                sp = span_for_slice(s_spans, idx, idx + 1)
                if sp is not None:
                    at_spans.append(sp)
        _add("URL_AT_SIGN", at_spans)

    host_full_span = span_for_slice(s_spans, host_range[0], host_range[1])
    is_ip = False
    try:
        ipaddress.ip_address(host)
        is_ip = True
        _add("URL_IP_HOST", [host_full_span] if host_full_span is not None else [])
    except ValueError:
        pass

    punycode_spans: list[Span] = []
    label_pos = 0
    for label in host_lower.split("."):
        if label.startswith("xn--"):
            sp = span_for_slice(host_lower_spans, label_pos, label_pos + len(label))
            if sp is not None:
                punycode_spans.append(sp)
        label_pos += len(label) + 1
    if punycode_spans:
        _add("URL_PUNYCODE", punycode_spans)

    if _matches_domain_list(host, rules.get("shorteners", [])):
        _add("URL_SHORTENER", [host_full_span] if host_full_span is not None else [])

    suspicious_tlds = {t.lower().lstrip(".") for t in rules.get("suspicious_tlds", [])}
    if not is_ip and "." in host_lower:
        tld = host_lower.rsplit(".", 1)[-1]
        if tld in suspicious_tlds:
            tld_start = len(host_lower) - len(tld)
            sp = span_for_slice(host_lower_spans, tld_start, len(host_lower))
            _add("URL_SUSPICIOUS_TLD", [sp] if sp is not None else [])

    if not is_official_domain(host, rules.get("official_domains", [])):
        brands = [b.lower() for b in rules.get("brands", [])]
        if any(b and b in host for b in brands):
            _add("URL_BRAND_LOOKALIKE", [host_full_span] if host_full_span is not None else [])

        lure_words = [w.lower() for w in rules.get("lure_words", [])]
        lure_hits: list[Span] = []
        lure_hits.extend(_find_substring_spans(host_lower, host_lower_spans, lure_words))
        lure_hits.extend(_find_substring_spans(path_lower, path_lower_spans, lure_words))
        if lure_hits:
            _add("SCAM_LURE_WORDS", lure_hits)

    return flag_spans


def inspect_url(url: str, rules: dict) -> list[str]:
    """Return triggered URL flag codes for a normalized URL string."""
    return list(inspect_url_with_matches(url, rules).keys())
