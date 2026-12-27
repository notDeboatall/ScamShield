"""Input normalization, offset-preserving refanging, and PII redaction."""

import codecs
import re
import unicodedata

Span = tuple[int, int]

_ZERO_WIDTH_CHARS = frozenset({"\u200b", "\ufeff"})
_HXXP_RE = re.compile(r"hxxp(s?)://", re.IGNORECASE)
_HXXP_BARE_RE = re.compile(r"\bhxxp(s?)\b", re.IGNORECASE)
_DEFANG_DOT_RE = re.compile(r"\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\)", re.IGNORECASE)
_DEFANG_SCHEME_SEP_RE = re.compile(r"\[:\/\/\]")
_DEFANG_COLON_RE = re.compile(r"\[:\]")
_DEFANG_AT_RE = re.compile(r"\[@\]")
_PCT_BYTE_RE = re.compile(r"%([0-9a-fA-F]{2})")

# Redaction order: email, phone-based UPI, phone (+91 optional), account 9-18 digits, OTP 4-8 digits.
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")
_PHONE_UPI_RE = re.compile(
    r"(?<!\d)(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}@[A-Za-z0-9_\-]+(?:\.[A-Za-z0-9_\-]+)*"
)
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}(?!\d)")
_ACCOUNT_RE = re.compile(r"(?<!\d)\d{9,18}(?!\d)")
_OTP_RE = re.compile(r"(?<!\d)\d{4,8}(?!\d)")


def identity_spans(s: str) -> list[Span]:
    """Return 1-to-1 Unicode code-point spans for s."""
    return [(i, i + 1) for i in range(len(s))]


def span_for_slice(spans: list[Span], start: int, end: int) -> Span | None:
    """Map a half-open slice [start, end) through spans back to original indices."""
    if start >= end or start < 0 or end > len(spans):
        return None
    orig_start = spans[start][0]
    orig_end = spans[end - 1][1]
    return (orig_start, orig_end) if orig_start < orig_end else None


def _nfkc_and_strip_zw_with_map(s: str) -> tuple[str, list[Span]]:
    """Apply NFKC and strip zero-width characters while keeping original code-point spans."""
    kept: list[tuple[str, Span]] = [
        (ch, (i, i + 1)) for i, ch in enumerate(s) if ch not in _ZERO_WIDTH_CHARS
    ]
    if not kept:
        return "", []

    # Group each base code point with following combining marks so canonical
    # reordering preserves the cluster's exact [start, end) span.
    out_chars: list[str] = []
    out_spans: list[Span] = []
    idx = 0
    n = len(kept)
    while idx < n:
        ch, sp = kept[idx]
        cluster_chars = [ch]
        c_start, c_end = sp
        idx += 1
        while idx < n and unicodedata.combining(kept[idx][0]) != 0:
            n_ch, n_sp = kept[idx]
            cluster_chars.append(n_ch)
            c_end = n_sp[1]
            idx += 1
        norm = unicodedata.normalize("NFKC", "".join(cluster_chars))
        for nc in norm:
            out_chars.append(nc)
            out_spans.append((c_start, c_end))
    return "".join(out_chars), out_spans


def _sub_with_map(
    text: str,
    spans: list[Span],
    pattern: re.Pattern[str],
    repl_fn,
) -> tuple[str, list[Span]]:
    out_chars: list[str] = []
    out_spans: list[Span] = []
    cursor = 0
    for match in pattern.finditer(text):
        m_start, m_end = match.span()
        if m_start > cursor:
            out_chars.extend(text[cursor:m_start])
            out_spans.extend(spans[cursor:m_start])
        replacement = repl_fn(match)
        orig_span = (spans[m_start][0], spans[m_end - 1][1])
        for rc in replacement:
            out_chars.append(rc)
            out_spans.append(orig_span)
        cursor = m_end
    if cursor < len(text):
        out_chars.extend(text[cursor:])
        out_spans.extend(spans[cursor:])
    return "".join(out_chars), out_spans


def lower_with_map(text: str, spans: list[Span]) -> tuple[str, list[Span]]:
    """Lowercase text while preserving original code-point spans (handles expanding lower())."""
    out_chars: list[str] = []
    out_spans: list[Span] = []
    for ch, sp in zip(text, spans):
        lowered = ch.lower()
        for lc in lowered:
            out_chars.append(lc)
            out_spans.append(sp)
    return "".join(out_chars), out_spans


def unquote_with_map(
    text: str,
    spans: list[Span],
    *,
    plus_as_space: bool = False,
) -> tuple[str, list[Span]]:
    """Percent-decode UTF-8 text while mapping decoded code points back to original spans."""
    out_chars: list[str] = []
    out_spans: list[Span] = []
    idx = 0
    n = len(text)
    while idx < n:
        if text[idx] == "%":
            decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")
            pending_start: int | None = None
            pending_end = 0
            while idx < n:
                match = _PCT_BYTE_RE.match(text, idx)
                if not match:
                    break
                b_start = spans[idx][0]
                b_end = spans[idx + 2][1]
                if pending_start is None:
                    pending_start = b_start
                pending_end = b_end
                byte_val = bytes([int(match.group(1), 16)])
                decoded = decoder.decode(byte_val, final=False)
                if decoded:
                    span = (pending_start, pending_end)
                    for dc in decoded:
                        out_chars.append(dc)
                        out_spans.append(span)
                    pending_start = None
                idx += 3
            tail = decoder.decode(b"", final=True)
            if tail and pending_start is not None:
                span = (pending_start, pending_end)
                for dc in tail:
                    out_chars.append(dc)
                    out_spans.append(span)
            continue

        ch = " " if plus_as_space and text[idx] == "+" else text[idx]
        out_chars.append(ch)
        out_spans.append(spans[idx])
        idx += 1
    return "".join(out_chars), out_spans


def normalize_with_map(s: str) -> tuple[str, list[Span]]:
    """Normalize unicode, refang common URL obfuscations, strip, and return origin spans."""
    if not s:
        return "", []
    text, spans = _nfkc_and_strip_zw_with_map(s)
    text, spans = _sub_with_map(text, spans, _DEFANG_SCHEME_SEP_RE, lambda _m: "://")
    text, spans = _sub_with_map(text, spans, _DEFANG_COLON_RE, lambda _m: ":")
    text, spans = _sub_with_map(text, spans, _DEFANG_AT_RE, lambda _m: "@")
    text, spans = _sub_with_map(text, spans, _DEFANG_DOT_RE, lambda _m: ".")
    text, spans = _sub_with_map(
        text, spans, _HXXP_RE, lambda m: f"http{m.group(1).lower()}://"
    )
    text, spans = _sub_with_map(
        text, spans, _HXXP_BARE_RE, lambda m: f"http{m.group(1).lower()}"
    )
    lead = len(text) - len(text.lstrip())
    stripped = text.strip()
    end = lead + len(stripped)
    return stripped, spans[lead:end]


def normalize(s: str) -> str:
    """Normalize unicode, refang common URL obfuscations (hxxp, [.]), and strip."""
    if not s:
        return ""
    out = unicodedata.normalize("NFKC", s)
    out = re.sub(r"[\u200b\ufeff]", "", out)
    out = _DEFANG_SCHEME_SEP_RE.sub("://", out)
    out = _DEFANG_COLON_RE.sub(":", out)
    out = _DEFANG_AT_RE.sub("@", out)
    out = _DEFANG_DOT_RE.sub(".", out)
    out = _HXXP_RE.sub(lambda m: f"http{m.group(1).lower()}://", out)
    out = _HXXP_BARE_RE.sub(lambda m: f"http{m.group(1).lower()}", out)
    return out.strip()


def redact(s: str) -> str:
    """Redact PII in order: email, phone-UPI, phone, 9-18 digit account, 4-8 digit OTP."""
    if not s:
        return ""
    out = _EMAIL_RE.sub("[EMAIL]", s)
    out = _PHONE_UPI_RE.sub("[UPI]", out)
    out = _PHONE_RE.sub("[PHONE]", out)
    out = _ACCOUNT_RE.sub("[ACCOUNT]", out)
    out = _OTP_RE.sub("[OTP]", out)
    return out
