"""Input normalization and PII redaction."""

import re
import unicodedata

_ZERO_WIDTH_RE = re.compile(r"[\u200b\ufeff]")
_HXXP_RE = re.compile(r"hxxp(s?)://", re.IGNORECASE)
_HXXP_BARE_RE = re.compile(r"\bhxxp(s?)\b", re.IGNORECASE)
_DEFANG_DOT_RE = re.compile(r"\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\)", re.IGNORECASE)
_DEFANG_SCHEME_SEP_RE = re.compile(r"\[:\/\/\]")
_DEFANG_COLON_RE = re.compile(r"\[:\]")
_DEFANG_AT_RE = re.compile(r"\[@\]")

# Redaction order: email, phone-based UPI, phone (+91 optional), account 9-18 digits, OTP 4-8 digits.
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")
_PHONE_UPI_RE = re.compile(
    r"(?<!\d)(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}@[A-Za-z0-9_\-]+(?:\.[A-Za-z0-9_\-]+)*"
)
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}(?!\d)")
_ACCOUNT_RE = re.compile(r"(?<!\d)\d{9,18}(?!\d)")
_OTP_RE = re.compile(r"(?<!\d)\d{4,8}(?!\d)")


def normalize(s: str) -> str:
    """Normalize unicode, refang common URL obfuscations (hxxp, [.]), and strip."""
    if not s:
        return ""
    out = unicodedata.normalize("NFKC", s)
    out = _ZERO_WIDTH_RE.sub("", out)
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
