"""Offline deterministic fraud risk scoring orchestrator."""

import json
from pathlib import Path

from .normalizer import Span, normalize_with_map
from .text_scorer import inspect_text_with_matches
from .upi_parser import inspect_upi_with_matches
from .url_inspector import inspect_url_with_matches

VALID_INPUT_TYPES = frozenset({"upi_qr", "url", "text"})

_RULES_PATH = Path(__file__).with_name("rules.json")
with _RULES_PATH.open("r", encoding="utf-8") as _f:
    RULES: dict = json.load(_f)

FLAG_TITLES: dict[str, str] = {
    "UPI_NAME_VPA_MISMATCH": "Payee name mentions a brand but UPI ID is unverified",
    "UPI_PREFILLED_AMOUNT": "UPI request includes a prefilled amount",
    "UPI_INVALID_VPA": "Missing or invalid UPI ID format",
    "UPI_COLLECT_RECEIVE_TRAP": "Claims you must enter a PIN or scan QR to receive money",
    "SCAM_LURE_WORDS": "Contains common scam lure keywords",
    "URL_HOMOGRAPH": "Website uses mixed scripts or look-alike letters",
    "URL_BRAND_TYPOSQUAT": "Website spelling closely imitates a known brand",
    "URL_BRAND_LOOKALIKE": "Website address resembles a known brand",
    "URL_IP_HOST": "Website uses a raw IP address instead of a domain",
    "URL_PUNYCODE": "Website uses punycode characters that may spoof a domain",
    "URL_AT_SIGN": "Website address contains an '@' redirect trick",
    "URL_SUSPICIOUS_TLD": "Website uses a high-risk domain extension",
    "URL_SHORTENER": "Website uses a shortened link that hides the destination",
    "URL_NO_HTTPS": "Website does not use encrypted HTTPS",
    "URL_UNVERIFIED_DOMAIN": "Website domain is not on our verified official list",
    "TEXT_URGENCY": "Message uses urgent or threatening language",
    "TEXT_ASKS_OTP_PIN": "Message asks for an OTP, PIN, or security code",
    "TEXT_ASKS_FEE": "Message asks for a fee or advance deposit",
    "TEXT_DIGITAL_ARREST": "Message threatens digital arrest or fake police video call",
    "TEXT_SCREEN_SHARE": "Message asks you to install a screen-sharing app",
    "TEXT_TASK_JOB_SCAM": "Message promotes a task-based job or prepaid income scam",
    "TEXT_UTILITY_THREAT": "Message threatens electricity disconnection for an unpaid bill",
    "TEXT_PARCEL_CUSTOMS": "Message claims a parcel is held for customs clearance or duty",
    "TEXT_LOAN_SCAM": "Message advertises an instant loan or advance-fee trap",
    "COMBO_HIGH_RISK": "Combines multiple dangerous scam signals together",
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


def _build_matches(raw: str, spans: list[Span]) -> list[dict]:
    """Deduplicate, drop nested overlaps, sort, and materialize match objects."""
    raw_len = len(raw)
    valid = sorted(
        {(s, e) for s, e in spans if 0 <= s < e <= raw_len},
        key=lambda sp: (sp[0], -sp[1]),
    )
    kept: list[Span] = []
    for s, e in valid:
        if kept and s < kept[-1][1]:
            if e <= kept[-1][1]:
                continue
            prev_s, prev_e = kept[-1]
            kept[-1] = (prev_s, e)
            continue
        kept.append((s, e))
    return [{"start": s, "end": e, "text": raw[s:e]} for s, e in kept]


def _spans_disjoint_choice(
    groups: list[list[str]],
    flag_spans: dict[str, list[Span]],
) -> bool:
    """Return True if one flag can be picked per group using non-identical non-overlapping spans."""
    active_by_group = [
        [code for code in group if code in flag_spans]
        for group in groups
    ]
    if any(not codes for codes in active_by_group):
        return False

    def _span_set(code: str) -> set[Span]:
        return set(flag_spans.get(code, []))

    def _overlaps_any(candidate: set[Span], used: list[Span]) -> bool:
        if not candidate:
            return False
        for cs, ce in candidate:
            for us, ue in used:
                if cs < ue and ce > us:
                    return True
        return False

    def _dfs(idx: int, used_codes: set[str], used_spans: list[Span]) -> bool:
        if idx == len(active_by_group):
            return True
        for code in active_by_group[idx]:
            if code in used_codes:
                continue
            spans = _span_set(code)
            if spans and _overlaps_any(spans, used_spans):
                # Allow overlap only if this code has at least one disjoint span.
                disjoint = [sp for sp in spans if not _overlaps_any({sp}, used_spans)]
                if not disjoint:
                    continue
                chosen = disjoint
            else:
                chosen = list(spans)
            if _dfs(idx + 1, used_codes | {code}, used_spans + chosen):
                return True
        return False

    return _dfs(0, set(), [])


def _combo_applies(flag_spans: dict[str, list[Span]], rules: dict) -> bool:
    """Apply COMBO_HIGH_RISK at most once for disjoint active risk signals."""
    if "COMBO_HIGH_RISK" not in rules.get("weights", {}):
        return False
    for combo in rules.get("combo_rules", []):
        groups = combo.get("require_groups", [])
        if len(groups) >= 2 and _spans_disjoint_choice(groups, flag_spans):
            return True
    return False


def _score(raw: str, input_type: str, include_matches: bool) -> dict:
    if input_type not in VALID_INPUT_TYPES:
        raise ValueError(
            f"Invalid input_type: {input_type!r}. Must be one of {sorted(VALID_INPUT_TYPES)}"
        )
    if not isinstance(raw, str):
        raise ValueError("raw must be a string")

    cleaned, cleaned_spans = normalize_with_map(raw)
    if input_type == "upi_qr":
        flag_spans = inspect_upi_with_matches(cleaned, RULES, cleaned_spans)
    elif input_type == "url":
        flag_spans = inspect_url_with_matches(cleaned, RULES, cleaned_spans, raw_text=raw)
    else:
        flag_spans = inspect_text_with_matches(cleaned, RULES, cleaned_spans, raw_text=raw)

    weights = RULES["weights"]
    unique_codes = {code for code in flag_spans if code in weights}
    if _combo_applies(
        {c: flag_spans[c] for c in unique_codes if weights[c] > 0}, RULES
    ):
        unique_codes.add("COMBO_HIGH_RISK")
        flag_spans["COMBO_HIGH_RISK"] = []

    flags = []
    for code in sorted(unique_codes, key=lambda c: (-weights[c], c)):
        flag = {
            "code": code,
            "severity": _severity_for(weights[code]),
            "weight": weights[code],
            "title": FLAG_TITLES[code],
        }
        if include_matches:
            flag["matches"] = _build_matches(raw, flag_spans[code])
        flags.append(flag)

    risk_score = min(100, sum(flag["weight"] for flag in flags))
    return {
        "risk_score": risk_score,
        "verdict": _verdict_for(risk_score),
        "flags": flags,
    }


def analyze(raw: str, input_type: str) -> dict:
    """Analyze raw input offline and return risk_score, verdict, and unique flags."""
    return _score(raw, input_type, include_matches=False)


def analyze_with_matches(raw: str, input_type: str) -> dict:
    """Analyze raw input offline and include original-input highlight matches per flag."""
    return _score(raw, input_type, include_matches=True)
