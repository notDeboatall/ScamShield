"""Offline deterministic fraud risk scoring orchestrator."""

import json
from pathlib import Path

from .normalizer import normalize
from .text_scorer import inspect_text
from .upi_parser import inspect_upi
from .url_inspector import inspect_url

VALID_INPUT_TYPES = frozenset({"upi_qr", "url", "text"})

_RULES_PATH = Path(__file__).with_name("rules.json")
with _RULES_PATH.open("r", encoding="utf-8") as _f:
    RULES: dict = json.load(_f)

FLAG_TITLES: dict[str, str] = {
    "UPI_NAME_VPA_MISMATCH": "Payee name mentions a brand but UPI ID is unverified",
    "UPI_PREFILLED_AMOUNT": "UPI request includes a prefilled amount",
    "SCAM_LURE_WORDS": "Contains common scam lure keywords",
    "UPI_INVALID_VPA": "Missing or invalid UPI ID format",
    "URL_BRAND_LOOKALIKE": "Website address resembles a known brand",
    "URL_IP_HOST": "Website uses a raw IP address instead of a domain",
    "URL_PUNYCODE": "Website uses punycode characters that may spoof a domain",
    "URL_AT_SIGN": "Website address contains an '@' redirect trick",
    "URL_SUSPICIOUS_TLD": "Website uses a high-risk domain extension",
    "URL_SHORTENER": "Website uses a shortened link that hides the destination",
    "URL_NO_HTTPS": "Website does not use encrypted HTTPS",
    "TEXT_URGENCY": "Message uses urgent or threatening language",
    "TEXT_ASKS_OTP_PIN": "Message asks for an OTP, PIN, or security code",
    "TEXT_ASKS_FEE": "Message asks for a fee or advance deposit",
}


def _severity_for(weight: int) -> str:
    if weight >= 30:
        return "HIGH"
    if weight >= 20:
        return "MEDIUM"
    return "LOW"


def _verdict_for(score: int) -> str:
    if score >= 60:
        return "HIGH_RISK"
    if score >= 30:
        return "CAUTION"
    return "LOW_RISK"


def analyze(raw: str, input_type: str) -> dict:
    """Analyze raw input offline and return risk_score, verdict, and unique flags."""
    if input_type not in VALID_INPUT_TYPES:
        raise ValueError(f"Invalid input_type: {input_type!r}. Must be one of {sorted(VALID_INPUT_TYPES)}")
    if not isinstance(raw, str):
        raise ValueError("raw must be a string")

    cleaned = normalize(raw)
    if input_type == "upi_qr":
        codes = inspect_upi(cleaned, RULES)
    elif input_type == "url":
        codes = inspect_url(cleaned, RULES)
    else:
        codes = inspect_text(cleaned, RULES)

    weights = RULES["weights"]
    unique_codes = {code for code in codes if code in weights}
    flags = [
        {
            "code": code,
            "severity": _severity_for(weights[code]),
            "weight": weights[code],
            "title": FLAG_TITLES[code],
        }
        for code in sorted(unique_codes, key=lambda c: (-weights[c], c))
    ]

    risk_score = min(100, sum(flag["weight"] for flag in flags))
    return {
        "risk_score": risk_score,
        "verdict": _verdict_for(risk_score),
        "flags": flags,
    }
