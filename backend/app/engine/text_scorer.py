"""Text scam heuristics, embedded UPI/URL extraction, and highlight spans."""

import ipaddress
import re
from urllib.parse import urlsplit

from .normalizer import Span, identity_spans, lower_with_map, span_for_slice
from .upi_parser import inspect_upi_with_matches
from .url_inspector import inspect_url_with_matches, is_official_domain

_UPI_LINK_RE = re.compile(r"upi://[^\s<>\"'\]\)]+", re.IGNORECASE)
_HTTP_URL_RE = re.compile(r"https?://[^\s<>\"'\]\)]+", re.IGNORECASE)
_BARE_DOMAIN_RE = re.compile(
    r"(?<![@/\w.])(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,24}(?:/[^\s<>\"'\]\)]*)?"
)
_BARE_IP_URL_RE = re.compile(
    r"(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:/[^\s<>\"'\]\)]+)"
)
_TRAILING_PUNCT = ".,;!?"
_OTP_CLAUSE_SPLIT_RE = re.compile(
    r"[.,;!?:\r\n।॥]+|(?<![a-z0-9])(?:but|lekin)(?![a-z0-9])|(?<![\u0900-\u0963\u0966-\u097F])लेकिन(?![\u0900-\u0963\u0966-\u097F])|(?<![\u0B00-\u0B7F])କିନ୍ତୁ(?![\u0B00-\u0B7F])",
    re.IGNORECASE,
)


def _exact_word_pattern(w: str) -> str:
    if w.isascii():
        return rf"(?<![a-z0-9]){re.escape(w)}(?![a-z0-9])"
    if any("\u0900" <= ch <= "\u097F" for ch in w):
        return rf"(?<![\u0900-\u0963\u0966-\u097F]){re.escape(w)}(?![\u0900-\u0963\u0966-\u097F])"
    if any("\u0B00" <= ch <= "\u0B7F" for ch in w):
        return rf"(?<![\u0B00-\u0B7F]){re.escape(w)}(?![\u0B00-\u0B7F])"
    return re.escape(w)


def _keyword_pattern(w: str) -> str:
    if not w.isascii():
        return re.escape(w)
    if len(w) <= 4:
        return rf"(?<![a-z0-9]){re.escape(w)}(?![a-z0-9])"
    return rf"(?<![a-z0-9]){re.escape(w)}"


def _find_pattern_spans(
    text_lower: str,
    text_spans: list[Span],
    words: list[str],
    pattern_fn,
) -> list[Span]:
    hits: list[Span] = []
    for word in words:
        w = word.lower().strip()
        if not w:
            continue
        pat = pattern_fn(w)
        for match in re.finditer(pat, text_lower):
            sp = span_for_slice(text_spans, match.start(), match.end())
            if sp is not None:
                hits.append(sp)
    return hits


def _matches_exact_any(text_lower: str, words: list[str]) -> bool:
    for word in words:
        w = word.lower().strip()
        if not w:
            continue
        if re.search(_exact_word_pattern(w), text_lower):
            return True
    return False


def _otp_pin_spans(
    text_lower: str,
    text_spans: list[Span],
    rules: dict,
) -> list[Span] | None:
    """Return highlight spans if TEXT_ASKS_OTP_PIN triggers, else None."""
    otp_hits = _find_pattern_spans(
        text_lower, text_spans, rules.get("otp_pin_words", []), _keyword_pattern
    )
    if not otp_hits:
        return None

    normalized_text = text_lower.replace("\u2019", "'")
    request_words = rules.get("otp_request_words", [])
    negation_words = rules.get("otp_negation_words", [])
    request_hits: list[Span] = []

    cursor = 0
    for sep in _OTP_CLAUSE_SPLIT_RE.finditer(normalized_text):
        c_start, c_end = cursor, sep.start()
        cursor = sep.end()
        clause = normalized_text[c_start:c_end]
        if not clause.strip():
            continue
        req_in_clause = _find_pattern_spans(
            clause, text_spans[c_start:c_end], request_words, _exact_word_pattern
        )
        if req_in_clause and not _matches_exact_any(clause, negation_words):
            request_hits.extend(req_in_clause)

    if cursor < len(normalized_text):
        clause = normalized_text[cursor:]
        if clause.strip():
            req_in_clause = _find_pattern_spans(
                clause, text_spans[cursor:], request_words, _exact_word_pattern
            )
            if req_in_clause and not _matches_exact_any(clause, negation_words):
                request_hits.extend(req_in_clause)

    if not request_hits:
        return None
    return otp_hits + request_hits


def _overlaps(span: tuple[int, int], used: list[tuple[int, int]]) -> bool:
    start, end = span
    return any(start < u_end and end > u_start for u_start, u_end in used)


def _strip_trailing_punct_len(token: str) -> str:
    return token.rstrip(_TRAILING_PUNCT)


def _extract_links(
    text: str,
    text_spans: list[Span],
    rules: dict,
) -> tuple[list[tuple[str, list[Span]]], list[tuple[str, list[Span]]], list[tuple[int, int]]]:
    """Extract UPI links, URLs (with spans), and spans of official URLs."""
    used: list[tuple[int, int]] = []
    upi_links: list[tuple[str, list[Span]]] = []
    urls: list[tuple[str, list[Span]]] = []
    official_url_spans: list[tuple[int, int]] = []

    official_domains = rules.get("official_domains", [])
    shorteners = {s.lower().rstrip(".") for s in rules.get("shorteners", [])}
    suspicious_tlds = {t.lower().lstrip(".") for t in rules.get("suspicious_tlds", [])}
    brands = [b.lower() for b in rules.get("brands", [])]

    for m in _UPI_LINK_RE.finditer(text):
        start, end = m.span()
        used.append((start, end))
        raw_link = _strip_trailing_punct_len(m.group(0))
        link_end = start + len(raw_link)
        upi_links.append((raw_link, text_spans[start:link_end]))

    for m in _HTTP_URL_RE.finditer(text):
        start, end = m.span()
        if _overlaps((start, end), used):
            continue
        raw_url = _strip_trailing_punct_len(m.group(0))
        url_end = start + len(raw_url)
        used.append((start, end))
        urls.append((raw_url, text_spans[start:url_end]))
        host = (urlsplit(raw_url).hostname or "").lower().rstrip(".")
        if host and is_official_domain(host, official_domains):
            official_url_spans.append((start, end))

    for m in _BARE_IP_URL_RE.finditer(text):
        start, end = m.span()
        if _overlaps((start, end), used):
            continue
        raw_url = _strip_trailing_punct_len(m.group(0))
        host = raw_url.split("/", 1)[0].split(":", 1)[0]
        try:
            ipaddress.ip_address(host)
        except ValueError:
            continue
        url_end = start + len(raw_url)
        used.append((start, end))
        urls.append((raw_url, text_spans[start:url_end]))

    for m in _BARE_DOMAIN_RE.finditer(text):
        start, end = m.span()
        if _overlaps((start, end), used):
            continue
        if start > 0 and text[start - 1] == "@":
            continue
        if end < len(text) and text[end] == "@":
            continue
        raw_url = _strip_trailing_punct_len(m.group(0))
        host = raw_url.split("/", 1)[0].lower().rstrip(".")
        tld = host.rsplit(".", 1)[-1]
        is_official = is_official_domain(host, official_domains)
        is_shortener = any(host == s or host.endswith("." + s) for s in shorteners)
        looks_like_url = (
            "/" in raw_url
            or host.startswith("www.")
            or is_official
            or is_shortener
            or tld in suspicious_tlds
            or any(b and b in host for b in brands)
        )
        if not looks_like_url:
            continue
        url_end = start + len(raw_url)
        used.append((start, end))
        urls.append((raw_url, text_spans[start:url_end]))
        if is_official:
            official_url_spans.append((start, end))

    return upi_links, urls, official_url_spans


def _mask_spans(text: str, spans: list[tuple[int, int]]) -> str:
    if not spans:
        return text
    chars = list(text)
    for start, end in spans:
        for i in range(start, min(end, len(chars))):
            chars[i] = " "
    return "".join(chars)


def inspect_text_with_matches(
    text: str,
    rules: dict,
    spans: list[Span] | None = None,
) -> dict[str, list[Span]]:
    """Return triggered text flag codes mapped to original-text highlight spans."""
    text_spans = identity_spans(text) if spans is None else spans
    flag_spans: dict[str, list[Span]] = {}

    def _merge(code: str, new_spans: list[Span]) -> None:
        flag_spans.setdefault(code, []).extend(new_spans)

    upi_links, urls, official_spans = _extract_links(text, text_spans, rules)
    masked = _mask_spans(text, official_spans)
    text_lower, lower_spans = lower_with_map(masked, text_spans)

    urgency_hits = _find_pattern_spans(
        text_lower, lower_spans, rules.get("urgency_words", []), _keyword_pattern
    )
    if urgency_hits:
        _merge("TEXT_URGENCY", urgency_hits)

    lure_hits = _find_pattern_spans(
        text_lower, lower_spans, rules.get("lure_words", []), _keyword_pattern
    )
    if lure_hits:
        _merge("SCAM_LURE_WORDS", lure_hits)

    otp_hits = _otp_pin_spans(text_lower, lower_spans, rules)
    if otp_hits is not None:
        _merge("TEXT_ASKS_OTP_PIN", otp_hits)

    fee_hits = _find_pattern_spans(
        text_lower, lower_spans, rules.get("fee_words", []), _keyword_pattern
    )
    if fee_hits:
        _merge("TEXT_ASKS_FEE", fee_hits)

    for link_text, link_spans in upi_links:
        for code, new_spans in inspect_upi_with_matches(link_text, rules, link_spans).items():
            _merge(code, new_spans)

    for url_text, url_spans in urls:
        for code, new_spans in inspect_url_with_matches(url_text, rules, url_spans).items():
            _merge(code, new_spans)

    return flag_spans


def inspect_text(text: str, rules: dict) -> list[str]:
    """Return triggered flag codes for normalized text plus embedded UPI/URLs."""
    return list(inspect_text_with_matches(text, rules).keys())
