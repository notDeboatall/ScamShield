"""Text scam heuristics, embedded UPI/URL extraction, and highlight spans."""

import ipaddress
import re
from urllib.parse import urlsplit

from .normalizer import Span, identity_spans, lower_with_map, span_for_slice
from .upi_parser import inspect_upi_with_matches
from .url_inspector import inspect_url_with_matches, is_official_domain

_DOMAIN_CHAR = (
    r"a-zA-Z0-9"
    r"\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F"
    r"\u0250-\u02AF"
    r"\u0370-\u052F"
    r"\u0900-\u0963\u0966-\u097F"
    r"\u0B00-\u0B7F"
    r"\u1D00-\u1DBF"
    r"\u1E00-\u1EFF"
    r"\uA720-\uA7FF"
    r"\uFF00-\uFFEF"
    r"\u200B-\u200F\u202A-\u202E\uFEFF"
)
_UPI_LINK_RE = re.compile(r"upi://[^\s<>\"'\]\)]+", re.IGNORECASE)
_HTTP_URL_RE = re.compile(r"https?://[^\s<>\"'\]\)]+", re.IGNORECASE)
_BARE_DOMAIN_RE = re.compile(
    rf"(?<![@/\w.])(?:[{_DOMAIN_CHAR}](?:[{_DOMAIN_CHAR}\-]{{0,61}}[{_DOMAIN_CHAR}])?\.)+[a-zA-Z]{{2,24}}(?:/[^\s<>\"'\]\)]*)?"
)
_BARE_IP_URL_RE = re.compile(
    r"(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:/[^\s<>\"'\]\)]+)"
)
_TRAILING_PUNCT = ".,;!?।॥"
_CLAUSE_SPLIT_RE = re.compile(
    r"[.,;!?:\r\n।॥]+|(?<![a-z0-9])(?:but|lekin)(?![a-z0-9])|(?<![\u0900-\u0963\u0966-\u097F])लेकिन(?![\u0900-\u0963\u0966-\u097F])|(?<![\u0B00-\u0B7F])କିନ୍ତୁ(?![\u0B00-\u0B7F])",
    re.IGNORECASE,
)
_LIST_OR_RE = re.compile(
    r"(?<![a-z0-9])(?:or|nor|ya)(?![a-z0-9])|(?<![\u0900-\u0963\u0966-\u097F])या(?![\u0900-\u0963\u0966-\u097F])|(?<![\u0B00-\u0B7F])(?:କିମ୍ବା|ବା)(?![\u0B00-\u0B7F])",
    re.IGNORECASE,
)
_STARTS_WITH_OR_RE = re.compile(
    r"^\s*(?:(?:or|nor|ya)(?![a-z0-9])|या(?![\u0900-\u0963\u0966-\u097F])|(?:କିମ୍ବା|ବା)(?![\u0B00-\u0B7F]))",
    re.IGNORECASE,
)
_PAYMENT_NEG_MARKERS = ("pay", "transfer", "पैसे", "ଟଙ୍କା")
_FEE_LURE_MARKERS = ("fee", "शुल्क", "ଶୁଳ୍କ")
_PHRASE_FLAG_RULES = (
    ("TEXT_DIGITAL_ARREST", "digital_arrest_phrases"),
    ("TEXT_UTILITY_THREAT", "utility_threat_phrases"),
    ("TEXT_PARCEL_CUSTOMS", "parcel_customs_phrases"),
    ("TEXT_TASK_JOB_SCAM", "task_job_phrases"),
    ("TEXT_LOAN_SCAM", "loan_scam_phrases"),
    ("TEXT_SCREEN_SHARE", "screen_share_phrases"),
    ("UPI_COLLECT_RECEIVE_TRAP", "pin_receive_phrases"),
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


def _split_clauses(normalized_text: str) -> list[tuple[int, int, str, bool]]:
    """Split text into (start, end, slice, comma_cont) clauses preserving exact offsets.

    comma_cont is True when the clause immediately follows a comma separator (not a
    sentence break or contrast conjunction like but/lekin/लेकिन/କିନ୍ତୁ).
    """
    clauses: list[tuple[int, int, str, bool]] = []
    cursor = 0
    prev_sep = ""
    for sep in _CLAUSE_SPLIT_RE.finditer(normalized_text):
        c_start, c_end = cursor, sep.start()
        cursor = sep.end()
        clause = normalized_text[c_start:c_end]
        if clause.strip():
            clauses.append((c_start, c_end, clause, prev_sep == ","))
        prev_sep = sep.group(0).strip()
    if cursor < len(normalized_text):
        clause = normalized_text[cursor:]
        if clause.strip():
            clauses.append((cursor, len(normalized_text), clause, prev_sep == ","))
    return clauses


def _mark_inherited_negations(
    clauses: list[tuple[int, int, str, bool]],
    urgency_negations: list[str],
    warning_negations: list[str],
    negation_words: list[str],
    request_words: list[str],
    fee_words: list[str],
) -> list[bool]:
    """Track comma/or-list negation inheritance within the same sentence."""
    inherited: list[bool] = []
    prev_warn_neg = False
    for _, _, clause, comma_cont in clauses:
        masked = _mask_exact_phrases(clause, urgency_negations)
        has_warn_neg = _matches_exact_any(masked, warning_negations)
        starts_with_or = bool(_STARTS_WITH_OR_RE.match(masked))
        lead_part = _LIST_OR_RE.split(masked, maxsplit=1)[0]
        has_request = _matches_exact_any(lead_part, request_words)
        has_fee = _matches_exact_any(lead_part, fee_words)
        is_inherited = comma_cont and prev_warn_neg and (
            starts_with_or or (not has_request and not has_fee)
        )
        inherited.append(is_inherited)
        prev_warn_neg = has_warn_neg or is_inherited
    return inherited


def _mask_exact_phrases(text: str, phrases: list[str]) -> str:
    """Replace matched phrases with spaces (same length) so they do not trigger negation."""
    if not phrases:
        return text
    chars: list[str] | None = None
    for phrase in phrases:
        p = phrase.lower().strip()
        if not p:
            continue
        for match in re.finditer(_exact_word_pattern(p), text):
            if chars is None:
                chars = list(text)
            for i in range(match.start(), match.end()):
                chars[i] = " "
    return "".join(chars) if chars is not None else text


def _is_clause_negated(
    clause: str,
    urgency_negations: list[str],
    warning_negations: list[str],
    negation_words: list[str],
    exclude_span: tuple[int, int] | None = None,
) -> bool:
    """Return True if clause contains a safety/negation cue outside urgency-pressure phrases."""
    masked = clause
    if exclude_span is not None:
        e_start, e_end = exclude_span
        chars = list(masked)
        for i in range(max(0, e_start), min(len(chars), e_end)):
            chars[i] = " "
        masked = "".join(chars)
    masked = _mask_exact_phrases(masked, urgency_negations)
    if _matches_exact_any(masked, warning_negations):
        return True
    return _matches_exact_any(masked, negation_words)


def _payment_negation_phrases(warning_negations: list[str]) -> list[str]:
    return [
        p
        for p in warning_negations
        if any(marker in p.lower() for marker in _PAYMENT_NEG_MARKERS)
    ]


def _is_fee_lure_word(word: str) -> bool:
    wl = word.lower()
    return any(marker in wl for marker in _FEE_LURE_MARKERS)


def _otp_pin_spans(
    clauses: list[tuple[int, int, str, bool]],
    inherited_neg: list[bool],
    text_spans: list[Span],
    rules: dict,
) -> list[Span] | None:
    """Return highlight spans if TEXT_ASKS_OTP_PIN triggers in any unnegated clause, else None."""
    otp_words = rules.get("otp_pin_words", [])
    request_words = rules.get("otp_request_words", [])
    negation_words = rules.get("otp_negation_words", [])
    warning_negations = rules.get("warning_negation_phrases", [])
    urgency_negations = rules.get("urgency_negation_phrases", [])

    otp_hits: list[Span] = []
    request_hits: list[Span] = []
    for (c_start, c_end, clause, _), is_inh in zip(clauses, inherited_neg):
        clause_spans = text_spans[c_start:c_end]
        otp_in_clause = _find_pattern_spans(clause, clause_spans, otp_words, _keyword_pattern)
        otp_hits.extend(otp_in_clause)
        if is_inh:
            continue
        req_in_clause = _find_pattern_spans(clause, clause_spans, request_words, _exact_word_pattern)
        if req_in_clause and not _is_clause_negated(
            clause, urgency_negations, warning_negations, negation_words
        ):
            request_hits.extend(req_in_clause)

    if not otp_hits or not request_hits:
        return None
    return otp_hits + request_hits


def _find_unnegated_phrase_spans(
    clauses: list[tuple[int, int, str, bool]],
    inherited_neg: list[bool],
    text_spans: list[Span],
    phrases: list[str],
    urgency_negations: list[str],
    warning_negations: list[str],
    negation_words: list[str],
) -> list[Span]:
    """Find phrase matches across clauses, skipping matches inside negated clauses."""
    hits: list[Span] = []
    for (c_start, c_end, clause, _), is_inh in zip(clauses, inherited_neg):
        if is_inh:
            continue
        clause_spans = text_spans[c_start:c_end]
        for phrase in phrases:
            p = phrase.lower().strip()
            if not p:
                continue
            pat = _keyword_pattern(p)
            for match in re.finditer(pat, clause):
                if _is_clause_negated(
                    clause,
                    urgency_negations,
                    warning_negations,
                    negation_words,
                    exclude_span=(match.start(), match.end()),
                ):
                    continue
                sp = span_for_slice(clause_spans, match.start(), match.end())
                if sp is not None:
                    hits.append(sp)
    return hits


def _overlaps(span: tuple[int, int], used: list[tuple[int, int]]) -> bool:
    start, end = span
    return any(start < u_end and end > u_start for u_start, u_end in used)


def _strip_trailing_punct_len(token: str) -> str:
    return token.rstrip(_TRAILING_PUNCT)


def _extract_links(
    text: str,
    text_spans: list[Span],
    rules: dict,
    raw_text: str | None = None,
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
        has_non_ascii_host = not host.isascii()
        if not has_non_ascii_host and raw_text is not None:
            host_part_len = len(raw_url.split("/", 1)[0])
            h_sp = span_for_slice(text_spans, start, start + host_part_len)
            if h_sp is not None and 0 <= h_sp[0] < h_sp[1] <= len(raw_text):
                has_non_ascii_host = not raw_text[h_sp[0] : h_sp[1]].isascii()
        looks_like_url = (
            "/" in raw_url
            or host.startswith("www.")
            or is_official
            or is_shortener
            or has_non_ascii_host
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
    raw_text: str | None = None,
) -> dict[str, list[Span]]:
    """Return triggered text flag codes mapped to original-text highlight spans."""
    text_spans = identity_spans(text) if spans is None else spans
    flag_spans: dict[str, list[Span]] = {}

    def _merge(code: str, new_spans: list[Span]) -> None:
        flag_spans.setdefault(code, []).extend(new_spans)

    upi_links, urls, official_spans = _extract_links(
        text, text_spans, rules, raw_text=raw_text
    )
    masked = _mask_spans(text, official_spans)
    text_lower, lower_spans = lower_with_map(masked, text_spans)
    normalized_text = text_lower.replace("\u2019", "'")
    clauses = _split_clauses(normalized_text)

    urgency_negations = rules.get("urgency_negation_phrases", [])
    warning_negations = rules.get("warning_negation_phrases", [])
    negation_words = rules.get("otp_negation_words", [])
    phrase_negation_words = [w for w in negation_words if w.lower().strip() != "without"]
    request_words = rules.get("otp_request_words", [])
    fee_words = rules.get("fee_words", [])
    fee_credit_exclusions = rules.get("fee_credit_exclusions", [])
    fee_safe_channels = rules.get("fee_safe_channel_phrases", [])

    inherited_neg = _mark_inherited_negations(
        clauses,
        urgency_negations,
        warning_negations,
        phrase_negation_words,
        request_words,
        fee_words,
    )

    has_safe_fee_context = _matches_exact_any(
        normalized_text, _payment_negation_phrases(warning_negations)
    ) or _matches_exact_any(normalized_text, fee_safe_channels)

    urgency_hits = _find_pattern_spans(
        normalized_text, lower_spans, rules.get("urgency_words", []), _keyword_pattern
    )
    if urgency_hits:
        _merge("TEXT_URGENCY", urgency_hits)

    lure_words = rules.get("lure_words", [])
    if has_safe_fee_context:
        lure_words = [w for w in lure_words if not _is_fee_lure_word(w)]
    lure_hits = _find_unnegated_phrase_spans(
        clauses,
        inherited_neg,
        lower_spans,
        lure_words,
        urgency_negations,
        warning_negations,
        phrase_negation_words,
    )
    if lure_hits:
        _merge("SCAM_LURE_WORDS", lure_hits)

    otp_hits = _otp_pin_spans(clauses, inherited_neg, lower_spans, rules)
    if otp_hits is not None:
        _merge("TEXT_ASKS_OTP_PIN", otp_hits)

    if not has_safe_fee_context:
        fee_pairs = [
            (c, is_inh)
            for c, is_inh in zip(clauses, inherited_neg)
            if not _matches_exact_any(c[2], fee_credit_exclusions)
        ]
        fee_clauses = [c for c, _ in fee_pairs]
        fee_inherited = [is_inh for _, is_inh in fee_pairs]
        fee_hits = _find_unnegated_phrase_spans(
            fee_clauses,
            fee_inherited,
            lower_spans,
            fee_words,
            urgency_negations,
            warning_negations,
            phrase_negation_words,
        )
        if fee_hits:
            _merge("TEXT_ASKS_FEE", fee_hits)

    for code, rule_key in _PHRASE_FLAG_RULES:
        phrase_hits = _find_unnegated_phrase_spans(
            clauses,
            inherited_neg,
            lower_spans,
            rules.get(rule_key, []),
            urgency_negations,
            warning_negations,
            phrase_negation_words,
        )
        if phrase_hits:
            _merge(code, phrase_hits)

    for link_text, link_spans in upi_links:
        for code, new_spans in inspect_upi_with_matches(link_text, rules, link_spans).items():
            _merge(code, new_spans)

    for url_text, url_spans in urls:
        for code, new_spans in inspect_url_with_matches(
            url_text, rules, url_spans, raw_text=raw_text
        ).items():
            _merge(code, new_spans)

    return flag_spans


def inspect_text(text: str, rules: dict) -> list[str]:
    """Return triggered flag codes for normalized text plus embedded UPI/URLs."""
    return list(inspect_text_with_matches(text, rules).keys())
