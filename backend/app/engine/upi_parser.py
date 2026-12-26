"""UPI URI and VPA inspection."""

import math
import re
from urllib.parse import parse_qs, urlsplit

_VPA_RE = re.compile(r"^[A-Za-z0-9._\-]{2,256}@[A-Za-z][A-Za-z0-9.\-]{1,63}$")


def inspect_upi(uri: str, rules: dict) -> list[str]:
    """Return triggered UPI flag codes for a normalized UPI URI."""
    flags: list[str] = []
    parsed = urlsplit(uri)
    if parsed.scheme.lower() != "upi":
        return ["UPI_INVALID_VPA"]

    params = parse_qs(parsed.query, keep_blank_values=True)
    pa = (params.get("pa", [""])[0] or "").strip()
    pn = (params.get("pn", [""])[0] or "").strip()
    tn = (params.get("tn", [""])[0] or "").strip()
    am = (params.get("am", [""])[0] or "").strip()

    if not pa or not _VPA_RE.match(pa):
        flags.append("UPI_INVALID_VPA")

    pa_lower = pa.lower()
    pn_lower = pn.lower()
    tn_lower = tn.lower()

    official_vpas = {v.strip().lower() for v in rules.get("official_vpas", [])}
    brands = [b.lower() for b in rules.get("brands", [])]
    if pa and any(b in pn_lower for b in brands) and pa_lower not in official_vpas:
        flags.append("UPI_NAME_VPA_MISMATCH")

    if am:
        try:
            amount = float(am)
            if math.isfinite(amount) and amount > 0:
                flags.append("UPI_PREFILLED_AMOUNT")
        except ValueError:
            pass

    lure_words = [w.lower() for w in rules.get("lure_words", [])]
    combined = f"{pa_lower} {pn_lower} {tn_lower}"
    if any(w and w in combined for w in lure_words):
        flags.append("SCAM_LURE_WORDS")

    return flags
