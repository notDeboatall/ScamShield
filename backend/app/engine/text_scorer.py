"""Text scam heuristics and embedded UPI/URL extraction."""

import ipaddress
import re
from urllib.parse import urlsplit

from .upi_parser import inspect_upi
from .url_inspector import inspect_url, is_official_domain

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


def _matches_exact_any(text_lower: str, words: list[str]) -> bool:
    for word in words:
        w = word.lower().strip()
        if not w:
            continue
        if w.isascii():
            pattern = rf"(?<![a-z0-9]){re.escape(w)}(?![a-z0-9])"
        elif any("\u0900" <= ch <= "\u097F" for ch in w):
            pattern = rf"(?<![\u0900-\u0963\u0966-\u097F]){re.escape(w)}(?![\u0900-\u0963\u0966-\u097F])"
        elif any("\u0B00" <= ch <= "\u0B7F" for ch in w):
            pattern = rf"(?<![\u0B00-\u0B7F]){re.escape(w)}(?![\u0B00-\u0B7F])"
        else:
            pattern = re.escape(w)
        if re.search(pattern, text_lower):
            return True
    return False


def _asks_for_otp_pin(text_lower: str, rules: dict) -> bool:
    if not _matches_any(text_lower, rules.get("otp_pin_words", [])):
        return False
    normalized_text = text_lower.replace("\u2019", "'")
    request_words = rules.get("otp_request_words", [])
    negation_words = rules.get("otp_negation_words", [])
    for clause in _OTP_CLAUSE_SPLIT_RE.split(normalized_text):
        part = clause.strip()
        if not part:
            continue
        if _matches_exact_any(part, request_words) and not _matches_exact_any(part, negation_words):
            return True
    return False


def _matches_any(text_lower: str, words: list[str]) -> bool:
    for word in words:
        w = word.lower().strip()
        if not w:
            continue
        if not w.isascii():
            if w in text_lower:
                return True
        elif len(w) <= 4:
            if re.search(rf"(?<![a-z0-9]){re.escape(w)}(?![a-z0-9])", text_lower):
                return True
        else:
            if re.search(rf"(?<![a-z0-9]){re.escape(w)}", text_lower):
                return True
    return False


def _overlaps(span: tuple[int, int], used: list[tuple[int, int]]) -> bool:
    start, end = span
    return any(start < u_end and end > u_start for u_start, u_end in used)


def _strip_trailing_punct(token: str) -> str:
    return token.rstrip(_TRAILING_PUNCT)


def _extract_links(text: str, rules: dict) -> tuple[list[str], list[str], list[tuple[int, int]]]:
    """Extract UPI links, URLs, and spans of official URLs."""
    used: list[tuple[int, int]] = []
    upi_links: list[str] = []
    urls: list[str] = []
    official_url_spans: list[tuple[int, int]] = []

    official_domains = rules.get("official_domains", [])
    shorteners = {s.lower().rstrip(".") for s in rules.get("shorteners", [])}
    suspicious_tlds = {t.lower().lstrip(".") for t in rules.get("suspicious_tlds", [])}
    brands = [b.lower() for b in rules.get("brands", [])]

    for m in _UPI_LINK_RE.finditer(text):
        used.append(m.span())
        upi_links.append(_strip_trailing_punct(m.group(0)))

    for m in _HTTP_URL_RE.finditer(text):
        if _overlaps(m.span(), used):
            continue
        raw_url = _strip_trailing_punct(m.group(0))
        used.append(m.span())
        urls.append(raw_url)
        host = (urlsplit(raw_url).hostname or "").lower().rstrip(".")
        if host and is_official_domain(host, official_domains):
            official_url_spans.append(m.span())

    for m in _BARE_IP_URL_RE.finditer(text):
        if _overlaps(m.span(), used):
            continue
        raw_url = _strip_trailing_punct(m.group(0))
        host = raw_url.split("/", 1)[0].split(":", 1)[0]
        try:
            ipaddress.ip_address(host)
        except ValueError:
            continue
        used.append(m.span())
        urls.append(raw_url)

    for m in _BARE_DOMAIN_RE.finditer(text):
        start, end = m.span()
        if _overlaps((start, end), used):
            continue
        if start > 0 and text[start - 1] == "@":
            continue
        if end < len(text) and text[end] == "@":
            continue
        raw_url = _strip_trailing_punct(m.group(0))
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
        used.append((start, end))
        urls.append(raw_url)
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


def inspect_text(text: str, rules: dict) -> list[str]:
    """Return triggered flag codes for normalized text plus embedded UPI/URLs."""
    flags: list[str] = []
    upi_links, urls, official_spans = _extract_links(text, rules)

    text_for_keywords = _mask_spans(text, official_spans).lower()
    if _matches_any(text_for_keywords, rules.get("urgency_words", [])):
        flags.append("TEXT_URGENCY")
    if _matches_any(text_for_keywords, rules.get("lure_words", [])):
        flags.append("SCAM_LURE_WORDS")
    if _asks_for_otp_pin(text_for_keywords, rules):
        flags.append("TEXT_ASKS_OTP_PIN")
    if _matches_any(text_for_keywords, rules.get("fee_words", [])):
        flags.append("TEXT_ASKS_FEE")

    for link in upi_links:
        flags.extend(inspect_upi(link, rules))
    for url in urls:
        flags.extend(inspect_url(url, rules))

    return flags
