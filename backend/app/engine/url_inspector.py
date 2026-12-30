"""URL inspection without ever fetching or opening URLs, with highlight spans."""

import ipaddress
import re
import unicodedata
from urllib.parse import urlsplit

from .normalizer import Span, identity_spans, lower_with_map, span_for_slice, unquote_with_map

_SCHEME_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.\-]*://")
_MULTI_PART_PUBLIC_SUFFIXES = frozenset(
    {"co", "org", "gov", "ac", "net", "edu", "nic", "mil", "com"}
)
_SCRIPT_PREFIXES = frozenset(
    {
        "LATIN",
        "CYRILLIC",
        "GREEK",
        "DEVANAGARI",
        "ORIYA",
        "BENGALI",
        "GURMUKHI",
        "GUJARATI",
        "TAMIL",
        "TELUGU",
        "KANNADA",
        "MALAYALAM",
        "SINHALA",
        "ARABIC",
        "HEBREW",
        "ARMENIAN",
        "CHEROKEE",
        "GEORGIAN",
        "COPTIC",
        "THAI",
        "LAO",
        "MYANMAR",
        "KHMER",
        "TIBETAN",
        "ETHIOPIC",
        "HANGUL",
        "HIRAGANA",
        "KATAKANA",
        "CJK",
        "BOPOMOFO",
        "SYRIAC",
        "THAANA",
        "OL",
        "SANTALI",
        "MEETEI",
        "ASSAMESE",
    }
)
_CONFUSABLE_NAME_SUBSTRINGS = ("SMALL CAPITAL", "DOUBLE-STRUCK", "FRAKTUR")
_CONFUSABLE_NAME_PREFIXES = (
    "FULLWIDTH",
    "MATHEMATICAL",
    "MODIFIER LETTER",
    "SUPERSCRIPT",
    "SUBSCRIPT",
    "TURNED ",
    "REVERSED ",
    "INVERTED ",
)
_SKELETON_BASE = str.maketrans({"0": "o", "1": "l", "|": "l", "5": "s"})
_SKELETON_ALT_I = str.maketrans({"0": "o", "1": "i", "|": "l", "5": "s"})
_SKIP_FUZZY_TOKENS = frozenset({"www", "delivery"})


def is_official_domain(host: str, official_domains: list[str]) -> bool:
    """Return True only for exact match or proper subdomain of an official domain."""
    h = host.lower().rstrip(".")
    for domain in official_domains:
        d = domain.lower().rstrip(".")
        if d and (h == d or h.endswith("." + d)):
            return True
    return False


def _matches_domain_list(host: str, domains: list[str]) -> bool:
    return is_official_domain(host, domains)


def _char_script(ch: str) -> str | None:
    """Classify a Unicode letter's script using unicodedata.name."""
    if not unicodedata.category(ch).startswith("L"):
        return None
    name = unicodedata.name(ch, "")
    if not name:
        return None
    prefix = name.split(" ", 1)[0]
    return prefix if prefix in _SCRIPT_PREFIXES else None


def _is_allowed_accented_latin(cp: int) -> bool:
    """Return True for genuine accented Latin letters (e.g. é, ü, ä, ö, ñ, ç, ø, ß, ł)."""
    return (
        0x00C0 <= cp <= 0x00D6
        or 0x00D8 <= cp <= 0x00F6
        or 0x00F8 <= cp <= 0x017F
        or 0x1E00 <= cp <= 0x1EFF
    )


def _is_confusable_codepoint(ch: str) -> bool:
    """Return True if ch is an invisible format char or confusable/look-alike Unicode char."""
    cp = ord(ch)
    if (0x61 <= cp <= 0x7A) or (0x41 <= cp <= 0x5A) or (0x30 <= cp <= 0x39) or cp == 0x2D:
        return False
    if unicodedata.category(ch) == "Cf":
        return True
    if _is_allowed_accented_latin(cp):
        return False
    if (
        0x0250 <= cp <= 0x02AF  # IPA Extensions
        or 0x1D00 <= cp <= 0x1DBF  # Phonetic Extensions & Supplement
        or 0x2100 <= cp <= 0x214F  # Letterlike Symbols
        or 0x2460 <= cp <= 0x24FF  # Enclosed Alphanumerics
        or 0xA720 <= cp <= 0xA7FF  # Latin Extended-D
    ):
        return True
    name = unicodedata.name(ch, "")
    if not name:
        return False
    if any(sub in name for sub in _CONFUSABLE_NAME_SUBSTRINGS):
        return True
    if name.startswith(_CONFUSABLE_NAME_PREFIXES):
        return True
    return False


def _label_has_homograph(label: str) -> bool:
    """Return True if a single label mixes scripts or contains confusable/invisible chars."""
    label_scripts: set[str] = set()
    for ch in label:
        if _is_confusable_codepoint(ch):
            return True
        script = _char_script(ch)
        if script is not None:
            label_scripts.add(script)
    return len(label_scripts) > 1


def _has_mixed_scripts(host: str) -> bool:
    """Return True if any single hostname label mixes scripts or has confusable chars."""
    for label in host.split("."):
        if _label_has_homograph(label):
            return True
    return False


def _extract_official_slds(official_domains: list[str]) -> set[str]:
    """Extract registrable SLDs from official domains without parent non-public suffixes."""
    slds: set[str] = set()
    for raw_domain in official_domains:
        d = raw_domain.lower().rstrip(".")
        parts = d.split(".")
        if len(parts) == 2:
            if parts[0]:
                slds.add(parts[0])
        elif len(parts) >= 3 and parts[-2] in _MULTI_PART_PUBLIC_SUFFIXES:
            if parts[-3]:
                slds.add(parts[-3])
    return slds


def _non_tld_labels(host: str) -> list[str]:
    """Return hostname labels excluding the TLD and multi-part public suffix."""
    parts = host.split(".")
    if len(parts) <= 1:
        return parts
    if len(parts) >= 3 and len(parts[-1]) == 2 and parts[-2] in _MULTI_PART_PUBLIC_SUFFIXES:
        return parts[:-2]
    return parts[:-1]


def _visual_skeletons(token: str) -> list[str]:
    """Return visual skeleton variants (rn->m, vv->w, 0->o, 1->l/i, |->l, 5->s)."""
    base = token.translate(_SKELETON_BASE).replace("rn", "m").replace("vv", "w")
    out = [base]
    if "1" in token:
        alt = token.translate(_SKELETON_ALT_I).replace("rn", "m").replace("vv", "w")
        if alt != base:
            out.append(alt)
    return out


def _is_edit_distance_one(a: str, b: str) -> bool:
    """Return True iff optimal string alignment (Damerau-Levenshtein) distance is exactly 1."""
    if a == b:
        return False
    la, lb = len(a), len(b)
    if abs(la - lb) > 1:
        return False
    if la == lb:
        diffs = [i for i in range(la) if a[i] != b[i]]
        if len(diffs) == 1:
            return True
        if len(diffs) == 2:
            i, j = diffs
            return j == i + 1 and a[i] == b[j] and a[j] == b[i]
        return False

    short, long = (a, b) if la < lb else (b, a)
    i = j = 0
    edits = 0
    while i < len(short) and j < len(long):
        if short[i] == long[j]:
            i += 1
            j += 1
        else:
            edits += 1
            if edits > 1:
                return False
            j += 1
    return True


def _is_brand_typosquat(
    host_lower: str,
    brands: list[str],
    official_slds: set[str],
) -> bool:
    """Detect visual-skeleton and edit-distance-1 typosquats on non-TLD domain labels."""
    exact_targets = {b for b in brands if b} | official_slds
    fuzzy_targets = {t for t in exact_targets if len(t) >= 5}
    if not exact_targets:
        return False

    candidates: list[str] = []
    for label in _non_tld_labels(host_lower):
        if not label or label == "www":
            continue
        candidates.append(label)
        if "-" in label:
            for part in label.split("-"):
                if part and part != "www":
                    candidates.append(part)

    for token in candidates:
        if not token.isascii() or token.isdigit():
            continue
        if token in exact_targets:
            continue
        for skel in _visual_skeletons(token):
            if skel != token and skel in exact_targets:
                return True
            if skel in _SKIP_FUZZY_TOKENS or token in _SKIP_FUZZY_TOKENS:
                continue
            for target in fuzzy_targets:
                if _is_edit_distance_one(skel, target):
                    return True
    return False


def _is_brand_lookalike(
    host_lower: str,
    brands: list[str],
    official_domains: list[str],
    official_slds: set[str],
) -> bool:
    """Detect brand names in non-official hostnames with boundary checks for short brands."""
    for brand in brands:
        if not brand:
            continue
        if len(brand) <= 4:
            if re.search(rf"(?<![a-z]){re.escape(brand)}(?![a-z])", host_lower):
                return True
        elif brand in host_lower:
            return True

    for raw_domain in official_domains:
        d = raw_domain.lower().rstrip(".")
        if d and d in host_lower:
            return True

    for sld in official_slds:
        if len(sld) >= 5 and sld in host_lower:
            return True

    return False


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


def _expand_raw_host_span(raw_text: str, host_span: Span) -> Span:
    """Expand host_span over immediately adjacent invisible format (Cf) characters."""
    start, end = host_span
    n = len(raw_text)
    while start > 0 and unicodedata.category(raw_text[start - 1]) == "Cf":
        start -= 1
    while end < n and unicodedata.category(raw_text[end]) == "Cf":
        end += 1
    return (start, end)


def inspect_url_with_matches(
    url: str,
    rules: dict,
    spans: list[Span] | None = None,
    raw_text: str | None = None,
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
    punycode_homograph = False
    label_pos = 0
    for label in host_lower.split("."):
        if label.startswith("xn--"):
            sp = span_for_slice(host_lower_spans, label_pos, label_pos + len(label))
            if sp is not None:
                punycode_spans.append(sp)
            try:
                decoded_label = label.encode("ascii").decode("idna")
            except (UnicodeError, ValueError):
                decoded_label = ""
            if decoded_label and _label_has_homograph(decoded_label):
                punycode_homograph = True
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

    raw_host_homograph = False
    homograph_span = host_full_span
    if not is_ip and host_full_span is not None and raw_text is not None:
        raw_span = _expand_raw_host_span(raw_text, host_full_span)
        if 0 <= raw_span[0] < raw_span[1] <= len(raw_text):
            orig_host = raw_text[raw_span[0] : raw_span[1]]
            if _has_mixed_scripts(orig_host):
                raw_host_homograph = True
                homograph_span = raw_span

    if not is_ip and (
        raw_host_homograph
        or punycode_homograph
        or _has_mixed_scripts(host_text)
        or _has_mixed_scripts(host_lower)
    ):
        _add("URL_HOMOGRAPH", [homograph_span] if homograph_span is not None else [])

    is_official = is_official_domain(host, rules.get("official_domains", []))
    if raw_host_homograph or not is_official:
        if not is_ip:
            _add(
                "URL_UNVERIFIED_DOMAIN",
                [homograph_span if raw_host_homograph else host_full_span]
                if (homograph_span if raw_host_homograph else host_full_span) is not None
                else [],
            )
    if not is_official:
        brands = [b.lower() for b in rules.get("brands", [])]
        official_domains = rules.get("official_domains", [])
        official_slds = _extract_official_slds(official_domains)

        if not is_ip and _is_brand_typosquat(host_lower, brands, official_slds):
            _add("URL_BRAND_TYPOSQUAT", [host_full_span] if host_full_span is not None else [])

        if _is_brand_lookalike(host_lower, brands, official_domains, official_slds):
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
