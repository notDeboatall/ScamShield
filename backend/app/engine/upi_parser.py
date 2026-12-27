"""UPI URI and VPA inspection with original-text highlight spans."""

import math
import re
from urllib.parse import urlsplit

from .normalizer import Span, identity_spans, lower_with_map, span_for_slice, unquote_with_map

_VPA_RE = re.compile(r"^[A-Za-z0-9._\-]{2,256}@[A-Za-z][A-Za-z0-9.\-]{1,63}$")
_CLAUSE_SPLIT_RE = re.compile(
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


def _matches_exact_any(text_lower: str, words: list[str]) -> bool:
    for word in words:
        w = word.lower().strip()
        if not w:
            continue
        if re.search(_exact_word_pattern(w), text_lower):
            return True
    return False


def _is_clause_negated(
    clause: str,
    urgency_negations: list[str],
    warning_negations: list[str],
    negation_words: list[str],
    exclude_span: tuple[int, int] | None = None,
) -> bool:
    masked = clause
    if exclude_span is not None:
        e_start, e_end = exclude_span
        chars = list(masked)
        for i in range(max(0, e_start), min(len(chars), e_end)):
            chars[i] = " "
        masked = "".join(chars)
    for phrase in urgency_negations:
        p = phrase.lower().strip()
        if not p:
            continue
        chars = list(masked)
        changed = False
        for match in re.finditer(_exact_word_pattern(p), masked):
            for i in range(match.start(), match.end()):
                chars[i] = " "
            changed = True
        if changed:
            masked = "".join(chars)
    if _matches_exact_any(masked, warning_negations):
        return True
    return _matches_exact_any(masked, negation_words)


def _find_brand_spans(
    text_lower: str,
    text_spans: list[Span],
    brands: list[str],
) -> list[Span]:
    """Match brands with token boundaries for short names (len <= 4) to avoid false hits."""
    out: list[Span] = []
    for raw_brand in brands:
        brand = raw_brand.lower().strip()
        if not brand:
            continue
        if len(brand) <= 4 and brand.isascii():
            pat = rf"(?<![a-z0-9]){re.escape(brand)}(?![a-z0-9])"
            for match in re.finditer(pat, text_lower):
                sp = span_for_slice(text_spans, match.start(), match.end())
                if sp is not None:
                    out.append(sp)
        else:
            start = 0
            while True:
                idx = text_lower.find(brand, start)
                if idx == -1:
                    break
                sp = span_for_slice(text_spans, idx, idx + len(brand))
                if sp is not None:
                    out.append(sp)
                start = idx + max(1, len(brand))
    return out


def _find_unnegated_phrase_spans(
    text_lower: str,
    text_spans: list[Span],
    phrases: list[str],
    rules: dict,
) -> list[Span]:
    normalized = text_lower.replace("\u2019", "'")
    urgency_negations = rules.get("urgency_negation_phrases", [])
    warning_negations = rules.get("warning_negation_phrases", [])
    negation_words = rules.get("otp_negation_words", [])
    hits: list[Span] = []

    cursor = 0
    clauses: list[tuple[int, int, str]] = []
    for sep in _CLAUSE_SPLIT_RE.finditer(normalized):
        c_start, c_end = cursor, sep.start()
        cursor = sep.end()
        clause = normalized[c_start:c_end]
        if clause.strip():
            clauses.append((c_start, c_end, clause))
    if cursor < len(normalized):
        clause = normalized[cursor:]
        if clause.strip():
            clauses.append((cursor, len(normalized), clause))

    for c_start, c_end, clause in clauses:
        clause_spans = text_spans[c_start:c_end]
        for phrase in phrases:
            p = phrase.lower().strip()
            if not p:
                continue
            for match in re.finditer(_keyword_pattern(p), clause):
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


def _parse_query_with_spans(
    uri: str,
    uri_spans: list[Span],
    query: str,
) -> dict[str, tuple[str, list[Span]]]:
    """Extract first value per query key along with original code-point spans."""
    if not query:
        return {}
    # Find the exact query slice inside uri (between '?' and optional '#').
    q_marker = uri.find("?")
    if q_marker == -1:
        return {}
    q_start = q_marker + 1
    q_end = q_start + len(query)
    if uri[q_start:q_end] != query:
        return {}

    params: dict[str, tuple[str, list[Span]]] = {}
    pos = q_start
    while pos <= q_end:
        amp = uri.find("&", pos, q_end)
        part_end = q_end if amp == -1 else amp
        part = uri[pos:part_end]
        if part:
            eq = part.find("=")
            if eq == -1:
                raw_key, raw_val_start, raw_val_end = part, part_end, part_end
            else:
                raw_key = part[:eq]
                raw_val_start = pos + eq + 1
                raw_val_end = part_end
            key_text, _ = unquote_with_map(
                raw_key, uri_spans[pos : pos + len(raw_key)], plus_as_space=True
            )
            if key_text not in params:
                val_text, val_spans = unquote_with_map(
                    uri[raw_val_start:raw_val_end],
                    uri_spans[raw_val_start:raw_val_end],
                    plus_as_space=True,
                )
                params[key_text] = (val_text, val_spans)
        if amp == -1:
            break
        pos = amp + 1
    return params


def _strip_with_spans(text: str, spans: list[Span]) -> tuple[str, list[Span]]:
    lead = len(text) - len(text.lstrip())
    stripped = text.strip()
    return stripped, spans[lead : lead + len(stripped)]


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


def inspect_upi_with_matches(
    uri: str,
    rules: dict,
    spans: list[Span] | None = None,
) -> dict[str, list[Span]]:
    """Return triggered UPI flag codes mapped to original-text highlight spans."""
    uri_spans = identity_spans(uri) if spans is None else spans
    flag_spans: dict[str, list[Span]] = {}

    def _add(code: str, new_spans: list[Span]) -> None:
        flag_spans.setdefault(code, []).extend(new_spans)

    parsed = urlsplit(uri)
    if parsed.scheme.lower() != "upi":
        return {"UPI_INVALID_VPA": []}

    params = _parse_query_with_spans(uri, uri_spans, parsed.query)
    pa_raw, pa_raw_spans = params.get("pa", ("", []))
    pn_raw, pn_raw_spans = params.get("pn", ("", []))
    tn_raw, tn_raw_spans = params.get("tn", ("", []))
    am_raw, am_raw_spans = params.get("am", ("", []))

    pa, pa_spans = _strip_with_spans(pa_raw, pa_raw_spans)
    pn, pn_spans = _strip_with_spans(pn_raw, pn_raw_spans)
    tn, tn_spans = _strip_with_spans(tn_raw, tn_raw_spans)
    am, am_spans = _strip_with_spans(am_raw, am_raw_spans)

    if not pa:
        _add("UPI_INVALID_VPA", [])
    elif not _VPA_RE.match(pa):
        sp = span_for_slice(pa_spans, 0, len(pa))
        _add("UPI_INVALID_VPA", [sp] if sp is not None else [])

    pa_lower, pa_lower_spans = lower_with_map(pa, pa_spans)
    pn_lower, pn_lower_spans = lower_with_map(pn, pn_spans)
    tn_lower, tn_lower_spans = lower_with_map(tn, tn_spans)

    official_vpas = {v.strip().lower() for v in rules.get("official_vpas", [])}
    brands = [b.lower() for b in rules.get("brands", [])]
    if pa and pa_lower not in official_vpas:
        brand_hits = _find_brand_spans(pn_lower, pn_lower_spans, brands)
        if brand_hits:
            _add("UPI_NAME_VPA_MISMATCH", brand_hits)

    if am:
        try:
            amount = float(am)
            if math.isfinite(amount) and amount > 0:
                sp = span_for_slice(am_spans, 0, len(am))
                _add("UPI_PREFILLED_AMOUNT", [sp] if sp is not None else [])
        except ValueError:
            pass

    lure_words = [w.lower() for w in rules.get("lure_words", [])]
    lure_hits: list[Span] = []
    lure_hits.extend(_find_substring_spans(pa_lower, pa_lower_spans, lure_words))
    lure_hits.extend(_find_substring_spans(pn_lower, pn_lower_spans, lure_words))
    lure_hits.extend(_find_substring_spans(tn_lower, tn_lower_spans, lure_words))
    if lure_hits:
        _add("SCAM_LURE_WORDS", lure_hits)

    pin_receive_phrases = rules.get("pin_receive_phrases", [])
    receive_trap_hits: list[Span] = []
    receive_trap_hits.extend(
        _find_unnegated_phrase_spans(pn_lower, pn_lower_spans, pin_receive_phrases, rules)
    )
    receive_trap_hits.extend(
        _find_unnegated_phrase_spans(tn_lower, tn_lower_spans, pin_receive_phrases, rules)
    )
    if parsed.netloc.lower() == "collect" and (lure_hits or receive_trap_hits):
        scheme_sep = uri.find("://")
        if scheme_sep != -1:
            c_start = scheme_sep + 3
            c_end = c_start + len(parsed.netloc)
            sp = span_for_slice(uri_spans, c_start, c_end)
            if sp is not None:
                receive_trap_hits.append(sp)
        receive_trap_hits.extend(lure_hits)
    if receive_trap_hits:
        _add("UPI_COLLECT_RECEIVE_TRAP", receive_trap_hits)

    return flag_spans


def inspect_upi(uri: str, rules: dict) -> list[str]:
    """Return triggered UPI flag codes for a normalized UPI URI."""
    return list(inspect_upi_with_matches(uri, rules).keys())
