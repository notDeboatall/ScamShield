"""Offline EN/HI/OR explanation templates for fraud triage warnings."""

from __future__ import annotations

SUPPORTED_LANGUAGES = ("en", "hi", "or")
_INFO_FLAG_CODES = frozenset({"URL_UNVERIFIED_DOMAIN"})

_COPY: dict[str, dict[str, dict[str, object]]] = {
    "en": {
        "low": {
            "summary": (
                "No known warning signs were found in this check. "
                "This does not guarantee it is genuine, so stay alert."
            ),
            "summary_unverified": (
                "This website is not on our verified official list. "
                "No other warning signs were found, but verify it yourself before paying or logging in."
            ),
            "summary_minor_one": (
                "A minor warning sign was found ({count}). Review it before proceeding."
            ),
            "summary_minor_many": (
                "Minor warning signs were found ({count}). Review them before proceeding."
            ),
            "summary_flags": " Warning signs: {titles}.",
            "summary_unverified_note": " This website is not on our verified official list.",
            "do_not_do": [
                "Do not share your UPI PIN, OTP, or bank password with anyone.",
                "Do not rush to approve a payment request you did not start.",
            ],
            "next_steps": [
                "Double-check the sender or merchant details through an official app or number.",
                "Proceed only if you personally expected this message, link, or payment.",
            ],
        },
        "medium": {
            "summary": (
                "This check found suspicious warning signs ({count}). "
                "Pause and verify before taking any action."
            ),
            "summary_flags": " Warning signs: {titles}.",
            "do_not_do": [
                "Do not click links, scan QR codes, or approve collect requests from unknown senders.",
                "Do not enter your UPI PIN, OTP, or card details.",
                "Do not trust urgent threats or promises of easy money or refunds.",
            ],
            "next_steps": [
                "Verify directly using the official app, website, or a trusted phone number.",
                "Ask a family member, friend, or your bank branch if you are unsure.",
                "Block and report the sender inside your messaging or payment app if it looks fake.",
            ],
        },
        "high": {
            "summary": (
                "Strong scam warning signs were found ({count}). "
                "Treat this as likely fraud and do not proceed."
            ),
            "summary_flags": " Warning signs: {titles}.",
            "do_not_do": [
                "Do not enter your UPI PIN, OTP, or bank details; a PIN is only for sending money, never receiving it.",
                "Do not click the link, install any app, or allow screen sharing.",
                "Do not call numbers from this message or pay any fee to claim refunds or prizes.",
            ],
            "next_steps": [
                "Stop immediately, block the sender, and do not reply.",
                "If you already paid or shared details, call your bank at once to lock your account or UPI.",
                "Report the fraud immediately by calling helpline 1930 or filing a complaint at cybercrime.gov.in.",
            ],
        },
    },
    "hi": {
        "low": {
            "summary": (
                "इस जाँच में कोई ज्ञात चेतावनी संकेत नहीं मिला। "
                "इसका अर्थ यह नहीं है कि यह पूरी तरह असली है, इसलिए हमेशा सतर्क रहें।"
            ),
            "summary_unverified": (
                "यह वेबसाइट हमारी सत्यापित आधिकारिक सूची में नहीं है। "
                "कोई अन्य चेतावनी संकेत नहीं मिला, लेकिन भुगतान या लॉग इन करने से पहले खुद जाँच कर लें।"
            ),
            "summary_minor_one": (
                "इस जाँच में एक मामूली चेतावनी संकेत ({count}) मिला है। आगे बढ़ने से पहले इसकी जाँच करें।"
            ),
            "summary_minor_many": (
                "इस जाँच में कुछ मामूली चेतावनी संकेत ({count}) मिले हैं। आगे बढ़ने से पहले इनकी जाँच करें।"
            ),
            "summary_flags": " संकेत: {titles}।",
            "summary_unverified_note": " यह वेबसाइट हमारी सत्यापित आधिकारिक सूची में नहीं है।",
            "do_not_do": [
                "अपना UPI PIN, OTP या बैंक पासवर्ड किसी के साथ साझा न करें।",
                "जिस भुगतान अनुरोध को आपने शुरू नहीं किया है, उसे जल्दी में स्वीकार न करें।",
            ],
            "next_steps": [
                "आधिकारिक ऐप या नंबर से भेजने वाले की पहचान की दोबारा जाँच करें।",
                "केवल तभी आगे बढ़ें जब आपको इस संदेश, लिंक या भुगतान की पहले से उम्मीद हो।",
            ],
        },
        "medium": {
            "summary": (
                "इस जाँच में कुछ संदिग्ध चेतावनी संकेत ({count}) मिले हैं। "
                "कोई भी कदम उठाने से पहले रुकें और जाँच करें।"
            ),
            "summary_flags": " संकेत: {titles}।",
            "do_not_do": [
                "अनजान भेजने वाले के लिंक पर क्लिक न करें, QR कोड स्कैन न करें और कलेक्ट रिक्वेस्ट स्वीकार न करें।",
                "अपना UPI PIN, OTP या कार्ड विवरण दर्ज न करें।",
                "जल्दबाजी वाली धमकियों या आसान पैसे व रिफंड के दावों पर भरोसा न करें।",
            ],
            "next_steps": [
                "सीधे आधिकारिक ऐप, वेबसाइट या विश्वसनीय नंबर से पुष्टि करें।",
                "शक होने पर परिवार के किसी सदस्य, दोस्त या अपनी बैंक शाखा से सलाह लें।",
                "यदि यह नकली लगे तो मैसेजिंग या पेमेंट ऐप में भेजने वाले को ब्लॉक और रिपोर्ट करें।",
            ],
        },
        "high": {
            "summary": (
                "इस जाँच में ठगी के गंभीर चेतावनी संकेत ({count}) मिले हैं। "
                "इसे संभावित धोखाधड़ी मानें और आगे न बढ़ें।"
            ),
            "summary_flags": " संकेत: {titles}।",
            "do_not_do": [
                "अपना UPI PIN, OTP या बैंक विवरण न डालें; PIN केवल पैसे भेजने के लिए होता है, पाने के लिए नहीं।",
                "लिंक पर क्लिक न करें, कोई ऐप इंस्टॉल न करें और स्क्रीन शेयर न करें।",
                "संदेश में दिए गए नंबर पर कॉल न करें और इनाम या रिफंड के लिए कोई शुल्क न दें।",
            ],
            "next_steps": [
                "तुरंत रुकें, भेजने वाले को ब्लॉक करें और कोई जवाब न दें।",
                "यदि आपने पैसे भेज दिए हैं या जानकारी साझा की है, तो तुरंत अपने बैंक को कॉल करके खाता या UPI लॉक कराएं।",
                "धोखाधड़ी की तुरंत शिकायत हेल्पलाइन 1930 पर कॉल करके या cybercrime.gov.in पर दर्ज करें।",
            ],
        },
    },
    "or": {
        "low": {
            "summary": (
                "ଏହି ଯାଞ୍ଚରେ କୌଣସି ଜଣାଶୁଣା ସତର୍କତା ଚିହ୍ନ ମିଳିନାହିଁ। "
                "ଏହାର ଅର୍ଥ ନୁହେଁ ଯେ ଏହା ସମ୍ପୂର୍ଣ୍ଣ ଅସଲି, ତେଣୁ ସର୍ବଦା ସତର୍କ ରୁହନ୍ତୁ।"
            ),
            "summary_unverified": (
                "ଏହି ୱେବସାଇଟ୍ ଆମର ଯାଞ୍ଚ ହୋଇଥିବା ଆଧିକାରିକ ତାଲିକାରେ ନାହିଁ। "
                "ଅନ୍ୟ କୌଣସି ସତର୍କତା ଚିହ୍ନ ମିଳିନାହିଁ, କିନ୍ତୁ ପେମେଣ୍ଟ କିମ୍ବା ଲଗ୍ ଇନ୍ କରିବା ପୂର୍ବରୁ ନିଜେ ଯାଞ୍ଚ କରିନିଅନ୍ତୁ।"
            ),
            "summary_minor_one": (
                "ଏହି ଯାଞ୍ଚରେ ଏକ ସାମାନ୍ୟ ସତର୍କତା ଚିହ୍ନ ({count}) ମିଳିଛି। ଆଗକୁ ବଢିବା ପୂର୍ବରୁ ଏହାକୁ ଯାଞ୍ଚ କରନ୍ତୁ।"
            ),
            "summary_minor_many": (
                "ଏହି ଯାଞ୍ଚରେ କିଛି ସାମାନ୍ୟ ସତର୍କତା ଚିହ୍ନ ({count}) ମିଳିଛି। ଆଗକୁ ବଢିବା ପୂର୍ବରୁ ଏଗୁଡ଼ିକୁ ଯାଞ୍ଚ କରନ୍ତୁ।"
            ),
            "summary_flags": " ଚିହ୍ନ: {titles}।",
            "summary_unverified_note": " ଏହି ୱେବସାଇଟ୍ ଆମର ଯାଞ୍ଚ ହୋଇଥିବା ଆଧିକାରିକ ତାଲିକାରେ ନାହିଁ।",
            "do_not_do": [
                "ଆପଣଙ୍କ UPI PIN, OTP କିମ୍ବା ବ୍ୟାଙ୍କ ପାସୱାର୍ଡ କାହା ସହିତ ବାଣ୍ଟନ୍ତୁ ନାହିଁ।",
                "ଆପଣ ଆରମ୍ଭ କରିନଥିବା କୌଣସି ପେମେଣ୍ଟ ଅନୁରୋଧକୁ ତରବରିଆ ଭାବେ ଗ୍ରହଣ କରନ୍ତୁ ନାହିଁ।",
            ],
            "next_steps": [
                "ଆଧିକାରିକ ଆପ୍ କିମ୍ବା ନମ୍ବର ମାଧ୍ୟମରେ ପଠାଇଥିବା ବ୍ୟକ୍ତିଙ୍କ ପରିଚୟ ପୁନଃ ଯାଞ୍ଚ କରନ୍ତୁ।",
                "କେବଳ ସେତେବେଳେ ଆଗକୁ ବଢନ୍ତୁ ଯେତେବେଳେ ଆପଣ ଏହି ବାର୍ତ୍ତା, ଲିଙ୍କ୍ କିମ୍ବା ପେମେଣ୍ଟ ଆଶା କରୁଥିଲେ।",
            ],
        },
        "medium": {
            "summary": (
                "ଏହି ଯାଞ୍ଚରେ କିଛି ସନ୍ଦେହଜନକ ସତର୍କତା ଚିହ୍ନ ({count}) ମିଳିଛି। "
                "କୌଣସି ପଦକ୍ଷେପ ନେବା ପୂର୍ବରୁ ଅଟକନ୍ତୁ ଏବଂ ଯାଞ୍ଚ କରନ୍ତୁ।"
            ),
            "summary_flags": " ଚିହ୍ନ: {titles}।",
            "do_not_do": [
                "ଅଜଣା ପ୍ରେରକଙ୍କ ଲିଙ୍କରେ କ୍ଲିକ୍ କରନ୍ତୁ ନାହିଁ, QR କୋଡ୍ ସ୍କାନ୍ କରନ୍ତୁ ନାହିଁ ଏବଂ କଲେକ୍ଟ ଅନୁରୋଧ ଗ୍ରହଣ କରନ୍ତୁ ନାହିଁ।",
                "ଆପଣଙ୍କ UPI PIN, OTP କିମ୍ବା କାର୍ଡ ବିବରଣୀ ଦିଅନ୍ତୁ ନାହିଁ।",
                "ଜରୁରୀ ଧମକ କିମ୍ବା ସହଜ ଟଙ୍କା ଓ ରିଫଣ୍ଡ ଦାବି ଉପରେ ବିଶ୍ୱାସ କରନ୍ତୁ ନାହିଁ।",
            ],
            "next_steps": [
                "ସିଧାସଳଖ ଆଧିକାରିକ ଆପ୍, ୱେବସାଇଟ୍ କିମ୍ବା ବିଶ୍ୱସ୍ତ ନମ୍ବରରୁ ନିଶ୍ଚିତ କରନ୍ତୁ।",
                "ସନ୍ଦେହ ହେଲେ ପରିବାର ସଦସ୍ୟ, ବନ୍ଧୁ କିମ୍ବା ବ୍ୟାଙ୍କ ଶାଖାର ସହାୟତା ନିଅନ୍ତୁ।",
                "ଯଦି ଏହା ନକଲି ଲାଗେ ତେବେ ମେସେଜିଂ କିମ୍ବା ପେମେଣ୍ଟ ଆପରେ ପ୍ରେରକଙ୍କୁ ବ୍ଲକ୍ ଓ ରିପୋର୍ଟ କରନ୍ତୁ।",
            ],
        },
        "high": {
            "summary": (
                "ଏହି ଯାଞ୍ଚରେ ଠକେଇର ଗମ୍ଭୀର ସତର୍କତା ଚିହ୍ନ ({count}) ମିଳିଛି। "
                "ଏହାକୁ ସମ୍ଭାବ୍ୟ ଠକେଇ ବୋଲି ଧରନ୍ତୁ ଏବଂ ଆଗକୁ ବଢନ୍ତୁ ନାହିଁ।"
            ),
            "summary_flags": " ଚିହ୍ନ: {titles}।",
            "do_not_do": [
                "ଆପଣଙ୍କ UPI PIN, OTP କିମ୍ବା ବ୍ୟାଙ୍କ ବିବରଣୀ ଦିଅନ୍ତୁ ନାହିଁ; PIN କେବଳ ଟଙ୍କା ପଠାଇବା ପାଇଁ, ପାଇବା ପାଇଁ ନୁହେଁ।",
                "ଲିଙ୍କରେ କ୍ଲିକ୍ କରନ୍ତୁ ନାହିଁ, କୌଣସି ଆପ୍ ଇନଷ୍ଟଲ୍ କରନ୍ତୁ ନାହିଁ ଏବଂ ସ୍କ୍ରିନ୍ ସେୟାର୍ କରନ୍ତୁ ନାହିଁ।",
                "ବାର୍ତ୍ତାରେ ଥିବା ନମ୍ବରକୁ କଲ୍ କରନ୍ତୁ ନାହିଁ କିମ୍ବା ପୁରସ୍କାର ଓ ରିଫଣ୍ଡ ପାଇଁ କୌଣସି ଶୁଳ୍କ ଦିଅନ୍ତୁ ନାହିଁ।",
            ],
            "next_steps": [
                "ତୁରନ୍ତ ଅଟକନ୍ତୁ, ପ୍ରେରକଙ୍କୁ ବ୍ଲକ୍ କରନ୍ତୁ ଏବଂ କୌଣସି ଉତ୍ତର ଦିଅନ୍ତୁ ନାହିଁ।",
                "ଯଦି ଆପଣ ଟଙ୍କା ପଠାଇ ସାରିଛନ୍ତି କିମ୍ବା ତଥ୍ୟ ଦେଇଛନ୍ତି, ତେବେ ତୁରନ୍ତ ବ୍ୟାଙ୍କକୁ କଲ୍ କରି ଖାତା କିମ୍ବା UPI ଲକ୍ କରନ୍ତୁ।",
                "ଠକେଇ ବିଷୟରେ ତୁରନ୍ତ ହେଲ୍ପଲାଇନ୍ 1930 କୁ କଲ୍ କରି କିମ୍ବା cybercrime.gov.in ରେ ଅଭିଯୋଗ କରନ୍ତୁ।",
            ],
        },
    },
}


def normalize_language(language: str | None) -> str:
    """Return a supported language code, falling back to English."""
    lang = (language or "en").strip().lower()
    return lang if lang in SUPPORTED_LANGUAGES else "en"


def _classify_verdict(verdict: str | None) -> str:
    text = (verdict or "").strip().upper()
    if any(token in text for token in ("HIGH", "DANGER", "SCAM", "CRITICAL")):
        return "high"
    if any(token in text for token in ("MEDIUM", "SUSPICIOUS", "CAUTION", "WARN", "MODERATE")):
        return "medium"
    return "low"


def _extract_titles(flags: list[dict] | None) -> str:
    titles: list[str] = []
    if not isinstance(flags, list):
        return ""
    for flag in flags:
        if not isinstance(flag, dict):
            continue
        raw = flag.get("title") or flag.get("code")
        if not isinstance(raw, str):
            continue
        cleaned = " ".join(raw.split())[:80]
        if cleaned and cleaned not in titles:
            titles.append(cleaned)
        if len(titles) >= 3:
            break
    return "; ".join(titles)


def explain(flags: list[dict], verdict: str, language: str) -> dict:
    """Return Explanation dict with source, language, summary, do_not_do, next_steps."""
    lang = normalize_language(language)
    level = _classify_verdict(verdict)
    copy = _COPY[lang][level]

    valid_flags = [f for f in flags if isinstance(f, dict)] if isinstance(flags, list) else []
    warning_flags = [
        f for f in valid_flags if str(f.get("code", "")).strip() not in _INFO_FLAG_CODES
    ]
    has_unverified = any(
        str(f.get("code", "")).strip() == "URL_UNVERIFIED_DOMAIN" for f in valid_flags
    )
    count = len(warning_flags)

    if level == "low":
        if warning_flags:
            key = "summary_minor_one" if count == 1 else "summary_minor_many"
            summary = str(copy[key]).format(count=count)
            titles = _extract_titles(warning_flags)
            if titles:
                summary += str(copy["summary_flags"]).format(titles=titles)
            if has_unverified:
                summary += str(copy["summary_unverified_note"])
        elif has_unverified:
            summary = str(copy["summary_unverified"])
        else:
            summary = str(copy["summary"]).format(count=count)
    else:
        summary = str(copy["summary"]).format(count=count)
        titles = _extract_titles(warning_flags)
        if titles:
            summary += str(copy["summary_flags"]).format(titles=titles)

    return {
        "source": "template",
        "language": lang,
        "summary": summary,
        "do_not_do": list(copy["do_not_do"]),  # type: ignore[arg-type]
        "next_steps": list(copy["next_steps"]),  # type: ignore[arg-type]
    }
