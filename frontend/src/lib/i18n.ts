import type { Language, VerdictKey } from "./types";

export interface FlagCopy {
  title: string;
  detail: string;
}

export interface Messages {
  appName: string;
  navHistory: string;
  navBackToCheck: string;
  navAriaLabel: string;
  languageLabel: string;
  unreviewedNotice: string;
  checkH1: string;
  checkSubtitle: string;
  inputLabel: string;
  inputPlaceholder: string;
  otpHint: string;
  dropHint: string;
  uploadQr: string;
  scanCamera: string;
  checkNow: string;
  useAiLabel: string;
  examplesHeading: string;
  charCount: (n: number, max: number) => string;
  cameraTitle: string;
  cameraHint: string;
  cameraClose: string;
  cameraDeniedTitle: string;
  cameraDeniedBody: string;
  qrUnreadableTitle: string;
  qrUnreadableBody: string;
  qrDecodedNote: string;
  qrTooLongTitle: string;
  qrTooLongBody: string;
  ocrReadingTitle: string;
  ocrReadingHint: string;
  ocrProgressLabel: (percent: number) => string;
  ocrCancel: string;
  ocrStatusLoadingEngine: string;
  ocrStatusLoadingLang: string;
  ocrStatusRecognizing: string;
  ocrReviewNote: string;
  ocrUnreviewedNote: string;
  ocrEmptyTitle: string;
  ocrEmptyBody: string;
  ocrLowConfidenceTitle: string;
  ocrLowConfidenceBody: string;
  ocrCancelledNote: string;
  ocrFailedTitle: string;
  ocrFailedBody: string;
  ocrInvalidFileTitle: string;
  ocrInvalidFileBody: string;
  ocrTooLargeTitle: string;
  ocrTooLargeBody: string;
  ocrTooLongTitle: string;
  ocrTooLongBody: string;
  ocrConfidenceMeta: (confidence: number, seconds: string) => string;
  inputTooLongWarning: (count: number, max: number) => string;
  emptyInputTitle: string;
  emptyInputBody: string;
  phoneOnlyTitle: string;
  phoneOnlyBody: string;
  loadingTitle: string;
  loadingSteps: [string, string, string];
  statusLabel: Record<VerdictKey, string>;
  lowWithFlagsLabel: string;
  verdictHeadline: Record<VerdictKey, string>;
  lowWithFlagsHeadline: string;
  unverifiedLabel: string;
  unverifiedHeadline: string;
  unverifiedWithWeakLabel: string;
  unverifiedWithWeakHeadline: string;
  unverifiedSummary: string;
  unverifiedWithWeakSummary: string;
  lowWithFlagsSummary: string;
  unverifiedInfoHeading: string;
  unverifiedBadgeShort: string;
  verdictSentence: Record<VerdictKey, string>;
  summaryFlagPrefix: string;
  scoreAriaLabel: (score: number) => string;
  scoreOutOf: string;
  nextStepsHeading: string;
  readCheckedAction: string;
  nextStepsPrimary: Record<VerdictKey, string>;
  whatYouCheckedHeading: string;
  upiFlowLabel: string;
  upiYou: string;
  upiNoAmount: string;
  upiPayeeMissing: string;
  upiNoteLabel: string;
  whyRiskyHeading: string;
  warningNumberAria: (nums: number[]) => string;
  noFlagsNote: string;
  adviceHeading: string;
  doNotHeading: string;
  techDetailsToggle: string;
  techScanId: string;
  techInputType: string;
  techSource: string;
  techLatency: string;
  techFlagCode: string;
  techWeight: string;
  inputTypeLabel: Record<"upi_qr" | "url" | "text", string>;
  sourceLabel: Record<"template" | "template_fallback" | "gemini" | "gemini_cached", string>;
  checkAnother: string;
  retryCheck: string;
  errorOfflineTitle: string;
  errorOfflineBody: string;
  errorRateLimitTitle: string;
  errorRateLimitBody: string;
  errorValidationTitle: string;
  errorValidationBody: string;
  errorServerTitle: string;
  errorServerBody: string;
  generalSafetySteps: string[];
  historyH1: string;
  historySubtitle: string;
  historyEmptyTitle: string;
  historyEmptyBody: string;
  historyLoadMore: string;
  historyErrorTitle: string;
  historyErrorBody: string;
  historyFlagCount: (n: number) => string;
  historyUnverifiedOnly: string;
  helplineButton: string;
  helplineTitle: string;
  helplineBody: string;
  helplineCopy: string;
  helplineCopied: string;
  helplineCopyFailed: string;
  helplinePortalLabel: string;
  helplineChakshuLabel: string;
  helplineClose: string;
  helplineCallMobile: string;
  flagCopy: Record<string, FlagCopy>;
}

const EN_FLAGS: Record<string, FlagCopy> = {
  UPI_NAME_VPA_MISMATCH: {
    title: "Uses a brand name",
    detail: "This UPI ID is not verified as that brand.",
  },
  UPI_PREFILLED_AMOUNT: {
    title: "Amount already filled",
    detail: "Check you really want to pay this.",
  },
  UPI_INVALID_VPA: {
    title: "Broken UPI ID",
    detail: "Do not pay to it.",
  },
  SCAM_LURE_WORDS: {
    title: "Too-good or pressure words",
    detail: "Words like reward, refund or KYC are common bait.",
  },
  URL_BRAND_LOOKALIKE: {
    title: "Not the official website",
    detail: "It only copies the name.",
  },
  URL_IP_HOST: {
    title: "Address is only numbers",
    detail: "Real banks use their own name.",
  },
  URL_PUNYCODE: {
    title: "Look-alike letters",
    detail: "The address may imitate another.",
  },
  URL_AT_SIGN: {
    title: "Hidden real address",
    detail: "The link may go somewhere else.",
  },
  URL_SUSPICIOUS_TLD: {
    title: "Unusual web ending",
    detail: "Check the official address.",
  },
  URL_SHORTENER: {
    title: "Shortened link",
    detail: "You cannot see where it goes.",
  },
  URL_NO_HTTPS: {
    title: "Not protected",
    detail: "Do not type passwords there.",
  },
  TEXT_URGENCY: {
    title: "Creates panic",
    detail: "Scammers rush you.",
  },
  TEXT_ASKS_OTP_PIN: {
    title: "Asks for OTP or PIN",
    detail: "Never share it.",
  },
  TEXT_ASKS_FEE: {
    title: "Asks for a fee",
    detail: "Verify before paying anything.",
  },
  URL_HOMOGRAPH: {
    title: "Look-alike mixed letters",
    detail: "This web address mixes letters from different scripts to imitate a real site.",
  },
  URL_BRAND_TYPOSQUAT: {
    title: "Misspelled brand address",
    detail: "This address closely copies a known brand using swapped or mistyped letters.",
  },
  TEXT_DIGITAL_ARREST: {
    title: "Digital arrest threat",
    detail: "Police, CBI, and courts never arrest or question people over video calls.",
  },
  TEXT_SCREEN_SHARE: {
    title: "Asks for screen-sharing app",
    detail: "Do not install remote-access apps or share a screen code with strangers.",
  },
  UPI_COLLECT_RECEIVE_TRAP: {
    title: "PIN or QR trap to receive money",
    detail: "You never need to enter your UPI PIN or scan a QR code to receive money.",
  },
  TEXT_TASK_JOB_SCAM: {
    title: "Task-based job bait",
    detail: "Genuine employers do not ask for prepaid deposits or paid review tasks.",
  },
  TEXT_UTILITY_THREAT: {
    title: "Power disconnection threat",
    detail: "Check your bill only in the official electricity provider app or website.",
  },
  TEXT_PARCEL_CUSTOMS: {
    title: "Fake parcel or customs hold",
    detail: "Verify shipment status directly with the official courier website.",
  },
  TEXT_LOAN_SCAM: {
    title: "Instant loan fee trap",
    detail: "Be cautious of loan offers promising easy approval for an advance fee.",
  },
  COMBO_HIGH_RISK: {
    title: "Multiple warning signs combined",
    detail: "Several high-pressure tactics appear together, which is typical of scams.",
  },
  URL_UNVERIFIED_DOMAIN: {
    title: "Website not verified",
    detail: "This domain is not on our verified list of official sites. Check the address carefully before logging in or paying.",
  },
};

const HI_FLAGS: Record<string, FlagCopy> = {
  UPI_NAME_VPA_MISMATCH: {
    title: "ब्रांड का नाम लिखा है",
    detail: "यह UPI ID उस ब्रांड से सत्यापित नहीं है।",
  },
  UPI_PREFILLED_AMOUNT: {
    title: "रकम पहले से भरी है",
    detail: "पक्का करें कि आप वाकई इतनी रकम देना चाहते हैं।",
  },
  UPI_INVALID_VPA: {
    title: "गलत या टूटी हुई UPI ID",
    detail: "इस पर भुगतान न करें।",
  },
  SCAM_LURE_WORDS: {
    title: "लालच या दबाव वाले शब्द",
    detail: "इनाम, रिफंड या केवाईसी जैसे शब्द अक्सर ठगी का जाल होते हैं।",
  },
  URL_BRAND_LOOKALIKE: {
    title: "यह आधिकारिक वेबसाइट नहीं है",
    detail: "यह केवल नाम की नकल करती है।",
  },
  URL_IP_HOST: {
    title: "पते में केवल नंबर हैं",
    detail: "असली बैंक अपने नाम का उपयोग करते हैं।",
  },
  URL_PUNYCODE: {
    title: "मिलते-जुलते अक्षर",
    detail: "यह पता किसी और वेबसाइट की नकल कर सकता है।",
  },
  URL_AT_SIGN: {
    title: "असली पता छिपाया गया है",
    detail: "यह लिंक कहीं और ले जा सकता है।",
  },
  URL_SUSPICIOUS_TLD: {
    title: "असामान्य वेब अंत",
    detail: "आधिकारिक पते की जाँच करें।",
  },
  URL_SHORTENER: {
    title: "छोटा किया हुआ लिंक",
    detail: "यह नहीं दिखता कि यह लिंक कहाँ जाता है।",
  },
  URL_NO_HTTPS: {
    title: "सुरक्षा परत नहीं है",
    detail: "वहाँ पासवर्ड या जानकारी न डालें।",
  },
  TEXT_URGENCY: {
    title: "घबराहट पैदा करता है",
    detail: "ठग आपको जल्दबाजी करने पर मजबूर करते हैं।",
  },
  TEXT_ASKS_OTP_PIN: {
    title: "OTP या PIN माँग रहा है",
    detail: "इसे कभी किसी के साथ साझा न करें।",
  },
  TEXT_ASKS_FEE: {
    title: "शुल्क माँग रहा है",
    detail: "कुछ भी देने से पहले पूरी जाँच करें।",
  },
  URL_HOMOGRAPH: {
    title: "नकल करने वाले मिले-जुले अक्षर",
    detail: "यह वेब पता असली साइट की नकल करने के लिए अलग-अलग लिपियों के अक्षर मिलाता है।",
  },
  URL_BRAND_TYPOSQUAT: {
    title: "ब्रांड नाम की गलत वर्तनी",
    detail: "यह पता बदले हुए या गलत अक्षरों से किसी जाने-माने ब्रांड की नकल करता है।",
  },
  TEXT_DIGITAL_ARREST: {
    title: "डिजिटल अरेस्ट की धमकी",
    detail: "पुलिस, CBI या अदालत कभी वीडियो कॉल पर गिरफ्तारी या पूछताछ नहीं करती।",
  },
  TEXT_SCREEN_SHARE: {
    title: "स्क्रीन-शेयरिंग ऐप की माँग",
    detail: "अनजान लोगों के कहने पर रिमोट-एक्सेस ऐप इंस्टॉल न करें और कोड साझा न करें।",
  },
  UPI_COLLECT_RECEIVE_TRAP: {
    title: "पैसे पाने के लिए PIN या QR जाल",
    detail: "पैसे पाने के लिए कभी भी UPI PIN डालने या QR कोड स्कैन करने की ज़रूरत नहीं होती।",
  },
  TEXT_TASK_JOB_SCAM: {
    title: "टास्क वाली नौकरी का झांसा",
    detail: "असली कंपनियाँ काम देने के लिए पहले पैसे या प्रीपेड टास्क नहीं माँगतीं।",
  },
  TEXT_UTILITY_THREAT: {
    title: "बिजली काटने की धमकी",
    detail: "अपना बिल केवल आधिकारिक बिजली विभाग के ऐप या वेबसाइट पर जाँचें।",
  },
  TEXT_PARCEL_CUSTOMS: {
    title: "नकली पार्सल या कस्टम रोक",
    detail: "पार्सल की स्थिति सीधे आधिकारिक कूरियर वेबसाइट पर जाँचें।",
  },
  TEXT_LOAN_SCAM: {
    title: "तुरंत लोन शुल्क का जाल",
    detail: "पहले शुल्क लेकर तुरंत लोन देने के वादों से सावधान रहें।",
  },
  COMBO_HIGH_RISK: {
    title: "एक साथ कई ख़तरनाक संकेत",
    detail: "यहाँ दबाव बनाने की कई चालें एक साथ हैं, जो अक्सर ठगी में दिखती हैं।",
  },
  // UNREVIEWED:
  URL_UNVERIFIED_DOMAIN: {
    title: "वेबसाइट सत्यापित नहीं है",
    detail: "यह डोमेन हमारी आधिकारिक वेबसाइटों की सत्यापित सूची में नहीं है। लॉग इन करने या भुगतान करने से पहले पते की ध्यान से जाँच करें।",
  },
};

const OR_FLAGS: Record<string, FlagCopy> = {
  UPI_NAME_VPA_MISMATCH: {
    title: "ବ୍ରାଣ୍ଡ ନାମ ବ୍ୟବହାର ହୋଇଛି",
    detail: "ଏହି UPI ID ସେହି ବ୍ରାଣ୍ଡ ଦ୍ୱାରା ଯାଞ୍ଚ ହୋଇନାହିଁ।",
  },
  UPI_PREFILLED_AMOUNT: {
    title: "ଟଙ୍କା ପରିମାଣ ପୂର୍ବରୁ ଲେଖାଅଛି",
    detail: "ଆପଣ ସତରେ ଏହା ଦେବାକୁ ଚାହୁଁଛନ୍ତି କି ଯାଞ୍ଚ କରନ୍ତୁ।",
  },
  UPI_INVALID_VPA: {
    title: "ଭୁଲ୍ UPI ID",
    detail: "ଏଥିରେ ଟଙ୍କା ପଠାନ୍ତୁ ନାହିଁ।",
  },
  SCAM_LURE_WORDS: {
    title: "ଲୋଭ ବା ଚାପ ଦେବା ଶବ୍ଦ",
    detail: "ପୁରସ୍କାର, ରିଫଣ୍ଡ ବା KYC ଭଳି ଶବ୍ଦ ପ୍ରାୟତଃ ଠକେଇର ଚିହ୍ନ।",
  },
  URL_BRAND_LOOKALIKE: {
    title: "ଆଧିକାରିକ ୱେବସାଇଟ୍ ନୁହେଁ",
    detail: "ଏହା କେବଳ ନାମର ନକଲ କରୁଛି।",
  },
  URL_IP_HOST: {
    title: "ଠିକଣାରେ କେବଳ ସଂଖ୍ୟା ଅଛି",
    detail: "ଅସଲି ବ୍ୟାଙ୍କ ନିଜ ନାମ ବ୍ୟବହାର କରେ।",
  },
  URL_PUNYCODE: {
    title: "ନକଲ ପରି ଦେଖାଯାଉଥିବା ଅକ୍ଷର",
    detail: "ଏହି ଠିକଣା ଅନ୍ୟ ୱେବସାଇଟ୍ର ନକଲ ହୋଇପାରେ।",
  },
  URL_AT_SIGN: {
    title: "ଅସଲି ଠିକଣା ଲୁଚାଯାଇଛି",
    detail: "ଲିଙ୍କ୍ ଅନ୍ୟ ସ୍ଥାନକୁ ନେଇଯାଇପାରେ।",
  },
  URL_SUSPICIOUS_TLD: {
    title: "ଅସାଧାରଣ ୱେବ୍ ଶେଷ ଅଂଶ",
    detail: "ଆଧିକାରିକ ଠିକଣା ଯାଞ୍ଚ କରନ୍ତୁ।",
  },
  URL_SHORTENER: {
    title: "ଛୋଟ କରାଯାଇଥିବା ଲିଙ୍କ୍",
    detail: "ଏହା କେଉଁଠାକୁ ଯାଉଛି ଦେଖାଯାଏ ନାହିଁ।",
  },
  URL_NO_HTTPS: {
    title: "ସୁରକ୍ଷା ନାହିଁ",
    detail: "ସେଠାରେ ପାସୱାର୍ଡ ଲେଖନ୍ତୁ ନାହିଁ।",
  },
  TEXT_URGENCY: {
    title: "ଭୟ ଓ ତରବରିଆ ସୃଷ୍ଟି କରେ",
    detail: "ଠକମାନେ ଆପଣଙ୍କୁ ତରବରିଆ କରାନ୍ତି।",
  },
  TEXT_ASKS_OTP_PIN: {
    title: "OTP ବା PIN ମାଗୁଛି",
    detail: "ଏହାକୁ କେବେ କାହା ସହିତ ବାଣ୍ଟନ୍ତୁ ନାହିଁ।",
  },
  TEXT_ASKS_FEE: {
    title: "ଶୁଳ୍କ ବା ଫି ମାଗୁଛି",
    detail: "କିଛି ଦେବା ପୂର୍ବରୁ ଯାଞ୍ଚ କରନ୍ତୁ।",
  },
  URL_HOMOGRAPH: {
    title: "ନକଲ କରୁଥିବା ମିଶ୍ରିତ ଅକ୍ଷର",
    detail: "ଏହି ଠିକଣା ଅସଲି ସାଇଟ୍ର ନକଲ ପାଇଁ ଭିନ୍ନ ଲିପିର ଅକ୍ଷର ମିଶାଉଛି।",
  },
  URL_BRAND_TYPOSQUAT: {
    title: "ବ୍ରାଣ୍ଡ ନାମର ଭୁଲ୍ ବନାନ",
    detail: "ଏହି ଠିକଣା ଅକ୍ଷର ବଦଳାଇ ପରିଚିତ ବ୍ରାଣ୍ଡର ନକଲ କରୁଛି।",
  },
  TEXT_DIGITAL_ARREST: {
    title: "ଡିଜିଟାଲ ଆରେଷ୍ଟ ଧମକ",
    detail: "ପୋଲିସ୍, CBI ବା ଅଦାଲତ କେବେ ଭିଡିଓ କଲ୍‌ରେ ଗିରଫ ବା ପଚରାଉଚରା କରେ ନାହିଁ।",
  },
  TEXT_SCREEN_SHARE: {
    title: "ସ୍କ୍ରିନ୍-ସେୟାରିଂ ଆପ୍ ମାଗୁଛି",
    detail: "ଅଜଣା ଲୋକଙ୍କ କଥାରେ ରିମୋଟ୍-ଆକ୍ସେସ୍ ଆପ୍ ଇନଷ୍ଟଲ୍ କରନ୍ତୁ ନାହିଁ କି କୋଡ୍ ଦିଅନ୍ତୁ ନାହିଁ।",
  },
  UPI_COLLECT_RECEIVE_TRAP: {
    title: "ଟଙ୍କା ପାଇବା ପାଇଁ PIN ବା QR ଜାଲ",
    detail: "ଟଙ୍କା ପାଇବା ପାଇଁ କେବେ UPI PIN ଦେବାକୁ ବା QR କୋଡ୍ ସ୍କାନ୍ କରିବାକୁ ପଡ଼େ ନାହିଁ।",
  },
  TEXT_TASK_JOB_SCAM: {
    title: "ଟାସ୍କ ଚାକିରିର ପ୍ରଲୋଭନ",
    detail: "ଅସଲି କମ୍ପାନୀ ଚାକିରି ପାଇଁ ଆଗୁଆ ଟଙ୍କା ବା ପ୍ରିପେଡ୍ ଟାସ୍କ ମାଗେ ନାହିଁ।",
  },
  TEXT_UTILITY_THREAT: {
    title: "ବିଦ୍ୟୁତ କାଟିବା ଧମକ",
    detail: "କେବଳ ଆଧିକାରିକ ବିଦ୍ୟୁତ ବିଭାଗ ଆପ୍ ବା ୱେବସାଇଟ୍‌ରେ ବିଲ୍ ଯାଞ୍ଚ କରନ୍ତୁ।",
  },
  TEXT_PARCEL_CUSTOMS: {
    title: "ନକଲି ପାର୍ସଲ ବା କଷ୍ଟମ୍ସ ଅଟକ",
    detail: "ସିଧାସଳଖ ଆଧିକାରିକ କୁରିଅର୍ ୱେବସାଇଟ୍‌ରେ ପାର୍ସଲ ସ୍ଥିତି ଯାଞ୍ଚ କରନ୍ତୁ।",
  },
  TEXT_LOAN_SCAM: {
    title: "ତୁରନ୍ତ ଲୋନ୍ ଫି ଜାଲ",
    detail: "ଆଗୁଆ ଫି ନେଇ ତୁରନ୍ତ ଲୋନ୍ ଦେବାର ପ୍ରତିଶ୍ରୁତିରୁ ସତର୍କ ରୁହନ୍ତୁ।",
  },
  COMBO_HIGH_RISK: {
    title: "ଏକସଙ୍ଗେ ଅନେକ ବିପଜ୍ଜନକ ଚିହ୍ନ",
    detail: "ଏଠାରେ ଚାପ ଦେବାର ଅନେକ କୌଶଳ ଏକାଠି ଅଛି, ଯାହା ସାଧାରଣତଃ ଠକେଇରେ ଦେଖାଯାଏ।",
  },
  // UNREVIEWED:
  URL_UNVERIFIED_DOMAIN: {
    title: "ୱେବସାଇଟ୍ ଯାଞ୍ଚ ହୋଇନାହିଁ",
    detail: "ଏହି ଡୋମେନ୍ ଆମର ଯାଞ୍ଚ ହୋଇଥିବା ଆଧିକାରିକ ସାଇଟ୍ ତାଲିକାରେ ନାହିଁ। ଲଗ୍ ଇନ୍ କରିବା କିମ୍ବା ଟଙ୍କା ଦେବା ପୂର୍ବରୁ ଠିକଣାକୁ ଭଲ ଭାବେ ଯାଞ୍ଚ କରନ୍ତୁ।",
  },
};

export const MESSAGES: Record<Language, Messages> = {
  en: {
    appName: "ScamShield",
    navHistory: "History",
    navBackToCheck: "Check",
    navAriaLabel: "Primary",
    languageLabel: "Language",
    unreviewedNotice: "",
    checkH1: "Is this a scam?",
    checkSubtitle: "Paste a message, link, or UPI payment code to check for common warning signs.",
    inputLabel: "Message, link, or UPI code",
    inputPlaceholder: "Paste an SMS, WhatsApp message, link, or upi:// code...",
    otpHint: "Never enter your OTP or PIN here.",
    dropHint: "Drop a QR image or screenshot here to read it on your device.",
    uploadQr: "Upload QR or screenshot",
    scanCamera: "Scan with camera",
    checkNow: "Check now",
    useAiLabel: "Use AI summary (optional, Hindi/Odia only)",
    examplesHeading: "Try an example:",
    charCount: (n, max) => `${n} / ${max}`,
    cameraTitle: "Scan a UPI QR code",
    cameraHint: "Point your camera at the QR code. The image stays on your device and is never uploaded.",
    cameraClose: "Close camera",
    cameraDeniedTitle: "Camera could not be opened",
    cameraDeniedBody: "Allow camera permission in your browser settings, or choose Upload QR to pick a screenshot or photo instead.",
    qrUnreadableTitle: "Could not read a QR code from that image",
    qrUnreadableBody: "Do not pay yet. Try a sharper, closer image with good light, or paste the link or message text directly.",
    qrDecodedNote: "QR code read on your device. Review it and select Check now.",
    qrTooLongTitle: "QR code is too long to check completely",
    qrTooLongBody: "This QR code has more than 2,000 characters, so it was not truncated. Do not pay yet — inspect the code carefully.",
    ocrReadingTitle: "Reading text from screenshot",
    ocrReadingHint: "Reads English, Hindi, and Odia on your device. Your image is never uploaded.",
    ocrProgressLabel: (percent) => `${percent}%`,
    ocrCancel: "Cancel",
    ocrStatusLoadingEngine: "Starting text reader...",
    ocrStatusLoadingLang: "Loading language data...",
    ocrStatusRecognizing: "Reading text...",
    ocrReviewNote: "Check the text, especially links and UPI IDs, then press Check now.",
    ocrUnreviewedNote: "",
    ocrEmptyTitle: "No text found in this image",
    ocrEmptyBody: "It was not checked, so do not assume this message or payment request is risk-free. English, Hindi, and Odia are read automatically — if it is blurry or in another language, upload a clearer screenshot or type/paste the text directly.",
    ocrLowConfidenceTitle: "Text in this screenshot is too unclear",
    ocrLowConfidenceBody: "It was not checked, so do not assume there is no risk. English, Hindi, and Odia are read automatically — if it is blurry or in another language, upload a sharper screenshot or type/paste the text directly.",
    ocrCancelledNote: "Reading was cancelled. Nothing was checked.",
    ocrFailedTitle: "Could not read this screenshot",
    ocrFailedBody: "Screenshot reading failed, so it was not checked. Do not pay or click links yet. Type or paste the text manually, or try another image.",
    ocrInvalidFileTitle: "This file type is not supported",
    ocrInvalidFileBody: "Please choose a PNG, JPG, WebP, GIF, or BMP image. Nothing was checked.",
    ocrTooLargeTitle: "This image is too large",
    ocrTooLargeBody: "Please choose an image smaller than 10 MB, or type or paste the text directly. Nothing was checked.",
    ocrTooLongTitle: "Screenshot text is too long to check completely",
    ocrTooLongBody: "The text is over 2,000 characters, so it was not cut. Please trim it to 2,000 characters or fewer (keep any links, UPI IDs, and key lines) before pressing Check now.",
    ocrConfidenceMeta: (confidence, seconds) => `Read on device in ${seconds}s (clarity ${Math.round(confidence)}%).`,
    inputTooLongWarning: (count, max) => `This box has ${count} characters (limit is ${max}). Nothing was cut. Please trim it before pressing Check now.`,
    emptyInputTitle: "Nothing to check yet",
    emptyInputBody: "Paste a message, link, or UPI code above, or upload a QR image.",
    phoneOnlyTitle: "Phone numbers alone cannot be checked",
    phoneOnlyBody: "This checker does not look up phone numbers yet, so we cannot rule out risk. Paste the message or link they sent you, or report suspicious calls on Chakshu at sancharsaathi.gov.in.",
    loadingTitle: "Checking your input",
    loadingSteps: [
      "Reading input text",
      "Checking links, UPI details, and rules",
      "Preparing plain-language guidance",
    ],
    statusLabel: {
      low: "No warning signs found",
      caution: "Suspicious",
      high: "High-risk scam",
    },
    lowWithFlagsLabel: "Low risk — minor signs",
    verdictHeadline: {
      low: "No warning signs found, not a guarantee",
      caution: "Pause and verify before acting",
      high: "Stop — strong scam warning signs",
    },
    lowWithFlagsHeadline: "Low risk — minor warning signs found, not a guarantee",
    unverifiedLabel: "Website not verified",
    unverifiedHeadline: "Website not verified",
    unverifiedWithWeakLabel: "Website not verified — minor warning",
    unverifiedWithWeakHeadline: "Website not verified — minor warning found",
    unverifiedSummary: "This domain is not on our verified official list. No other warning signs were found, but verify it yourself before logging in or paying.",
    unverifiedWithWeakSummary: "This domain is not on our verified official list, and a minor warning was found. Check it carefully before continuing.",
    lowWithFlagsSummary: "A minor warning sign was found. Review it carefully before continuing.",
    unverifiedInfoHeading: "Website status",
    unverifiedBadgeShort: "Website not verified",
    verdictSentence: {
      low: "Our offline rules did not spot known tricks here. New scams still exist, so verify the sender yourself.",
      caution: "This shows signs commonly seen in fraud messages or payment requests. Verify through an official app or number.",
      high: "Multiple strong fraud signals were detected. Do not pay, click, or share any code.",
    },
    summaryFlagPrefix: "Warning signs:",
    scoreAriaLabel: (score) => `Risk score ${score} out of 100`,
    scoreOutOf: "/ 100",
    nextStepsHeading: "What to do next",
    readCheckedAction: "Review highlighted details",
    nextStepsPrimary: {
      low: "Check another",
      caution: "Check another",
      high: "Do not pay — call 1930 if money left your account",
    },
    whatYouCheckedHeading: "What you checked",
    upiFlowLabel: "Payment request details",
    upiYou: "You",
    upiNoAmount: "No amount set",
    upiPayeeMissing: "Missing UPI ID",
    upiNoteLabel: "Note",
    whyRiskyHeading: "Why this is risky",
    warningNumberAria: (nums) => `Warning ${nums.join(", ")}`,
    noFlagsNote: "No known warning rules matched this input.",
    adviceHeading: "Next steps",
    doNotHeading: "Do not",
    techDetailsToggle: "Technical details",
    techScanId: "Scan ID",
    techInputType: "Detected type",
    techSource: "Explanation source",
    techLatency: "Check time",
    techFlagCode: "Rule code",
    techWeight: "Weight",
    inputTypeLabel: {
      upi_qr: "UPI QR / payment link",
      url: "Web link",
      text: "Message text",
    },
    sourceLabel: {
      template: "Offline guide",
      template_fallback: "Offline guide (AI unavailable)",
      gemini: "AI explanation",
      gemini_cached: "Cached AI explanation",
    },
    checkAnother: "Check another",
    retryCheck: "Try again",
    errorOfflineTitle: "Could not check right now",
    errorOfflineBody: "The ScamShield service could not be reached. Do not treat this message or QR as clear — follow the safety steps below and try again once connected.",
    errorRateLimitTitle: "Too many checks in one minute",
    errorRateLimitBody: "Wait about 60 seconds and try again. Until then, do not pay or share any OTP or PIN.",
    errorValidationTitle: "That input could not be checked",
    errorValidationBody: "Make sure the text is between 1 and 2,000 characters and contains readable text, then check again.",
    errorServerTitle: "Something went wrong while checking",
    errorServerBody: "The check did not finish, so treat this input cautiously and try again shortly.",
    generalSafetySteps: [
      "Do not enter your UPI PIN, OTP, or bank password — a PIN is only for sending money, never receiving it.",
      "Do not click unexpected links or approve payment requests you did not start.",
      "Verify directly using an official bank app or trusted phone number.",
    ],
    historyH1: "Recent checks",
    historySubtitle: "Past checks show only the score, verdict, and warning rules — never your original text or private details.",
    historyEmptyTitle: "No checks yet",
    historyEmptyBody: "Run your first check on a message, link, or QR code to see it here.",
    historyLoadMore: "Load more",
    historyErrorTitle: "Could not load history",
    historyErrorBody: "The backend service could not be reached. Make sure it is running and try again.",
    historyFlagCount: (n) => (n === 1 ? "1 warning" : `${n} warnings`),
    historyUnverifiedOnly: "Not verified",
    helplineButton: "Call 1930",
    helplineTitle: "India cybercrime helpline",
    helplineBody: "If you already paid money or shared your OTP/PIN, contact your bank immediately and report the fraud to 1930.",
    helplineCopy: "Copy 1930",
    helplineCopied: "Copied",
    helplineCopyFailed: "Copy failed",
    helplinePortalLabel: "Report on cybercrime.gov.in",
    helplineChakshuLabel: "Report calls/SMS on Chakshu (sancharsaathi.gov.in)",
    helplineClose: "Close",
    helplineCallMobile: "Call 1930",
    flagCopy: EN_FLAGS,
  },
  hi: {
    appName: "ScamShield",
    navHistory: "इतिहास",
    navBackToCheck: "जाँच",
    navAriaLabel: "मुख्य नेविगेशन",
    languageLabel: "भाषा",
    unreviewedNotice: "असमीक्षित अनुवाद — मूल भाषा समीक्षक द्वारा जाँचा जाना बाकी है।",
    checkH1: "क्या यह ठगी है?",
    checkSubtitle: "चेतावनी के संकेतों की जाँच के लिए कोई संदेश, लिंक या UPI भुगतान कोड पेस्ट करें।",
    inputLabel: "संदेश, लिंक या UPI कोड",
    inputPlaceholder: "SMS, WhatsApp संदेश, लिंक या upi:// कोड पेस्ट करें...",
    otpHint: "यहाँ कभी भी अपना OTP या PIN दर्ज न करें।",
    dropHint: "QR इमेज या स्क्रीनशॉट को अपने डिवाइस पर पढ़ने के लिए यहाँ छोड़ें।",
    uploadQr: "QR या स्क्रीनशॉट अपलोड करें",
    scanCamera: "कैमरे से स्कैन करें",
    checkNow: "अभी जाँचें",
    useAiLabel: "AI सारांश का उपयोग करें (वैकल्पिक)",
    examplesHeading: "उदाहरण देखें:",
    charCount: (n, max) => `${n} / ${max}`,
    cameraTitle: "UPI QR कोड स्कैन करें",
    cameraHint: "कैमरे को QR कोड की ओर रखें। यह छवि आपके डिवाइस पर ही रहती है और कभी अपलोड नहीं होती।",
    cameraClose: "कैमरा बंद करें",
    cameraDeniedTitle: "कैमरा नहीं खुल सका",
    cameraDeniedBody: "ब्राउज़र सेटिंग्स में कैमरे की अनुमति दें, या स्क्रीनशॉट चुनने के लिए 'QR अपलोड करें' का उपयोग करें।",
    qrUnreadableTitle: "उस छवि से QR कोड नहीं पढ़ा जा सका",
    qrUnreadableBody: "अभी भुगतान न करें। अच्छी रोशनी वाली साफ़ छवि आज़माएँ, या लिंक अथवा संदेश का टेक्स्ट पेस्ट करें।",
    qrDecodedNote: "QR कोड आपके डिवाइस पर पढ़ लिया गया है। इसे देखकर 'अभी जाँचें' दबाएँ।",
    qrTooLongTitle: "QR कोड पूरा जाँचने के लिए बहुत लंबा है",
    qrTooLongBody: "यह QR कोड 2,000 अक्षरों से अधिक लंबा है, इसलिए इसे काटा नहीं गया है। अभी भुगतान न करें — इसे ध्यान से जाँचें।",
    ocrReadingTitle: "स्क्रीनशॉट से टेक्स्ट पढ़ा जा रहा है",
    ocrReadingHint: "यह आपके डिवाइस पर अंग्रेज़ी, हिंदी और उड़िया पढ़ता है। आपकी छवि कहीं अपलोड नहीं होती।",
    ocrProgressLabel: (percent) => `${percent}%`,
    ocrCancel: "रद्द करें",
    ocrStatusLoadingEngine: "टेक्स्ट रीडर शुरू हो रहा है...",
    ocrStatusLoadingLang: "भाषा डेटा लोड हो रहा है...",
    ocrStatusRecognizing: "टेक्स्ट पढ़ा जा रहा है...",
    ocrReviewNote: "टेक्स्ट को ध्यान से देख लें, खासकर लिंक और UPI ID, फिर 'अभी जाँचें' दबाएँ।",
    ocrUnreviewedNote: "नया OCR हिंदी संदेश असमीक्षित है।",
    ocrEmptyTitle: "इस छवि में कोई टेक्स्ट नहीं मिला",
    ocrEmptyBody: "इसकी जाँच नहीं हुई है, इसलिए इसे जोखिम-मुक्त न मानें। अंग्रेज़ी, हिंदी और उड़िया अपने-आप पढ़ी जाती हैं — अगर यह धुंधला है या किसी अन्य भाषा में है, तो साफ़ स्क्रीनशॉट अपलोड करें या टेक्स्ट टाइप/पेस्ट करें।",
    ocrLowConfidenceTitle: "स्क्रीनशॉट का टेक्स्ट स्पष्ट नहीं है",
    ocrLowConfidenceBody: "इसकी जाँच नहीं हुई है, इसलिए इसे जोखिम-मुक्त न मानें। अंग्रेज़ी, हिंदी और उड़िया अपने-आप पढ़ी जाती हैं — अगर यह धुंधला है या किसी अन्य भाषा में है, तो ज़्यादा साफ़ स्क्रीनशॉट अपलोड करें या टेक्स्ट टाइप/पेस्ट करें।",
    ocrCancelledNote: "टेक्स्ट पढ़ना रद्द कर दिया गया। कुछ भी जाँचा नहीं गया।",
    ocrFailedTitle: "इस स्क्रीनशॉट को पढ़ा नहीं जा सका",
    ocrFailedBody: "स्क्रीनशॉट पढ़ने में समस्या आई, इसलिए कुछ भी जाँचा नहीं गया। अभी भुगतान न करें और लिंक न खोलें। टेक्स्ट हाथ से टाइप या पेस्ट करें, या दूसरी छवि आज़माएँ।",
    ocrInvalidFileTitle: "यह फ़ाइल प्रकार समर्थित नहीं है",
    ocrInvalidFileBody: "कृपया केवल PNG, JPG, WebP, GIF या BMP छवि चुनें। कुछ भी जाँचा नहीं गया।",
    ocrTooLargeTitle: "यह छवि बहुत बड़ी है",
    ocrTooLargeBody: "कृपया 10 MB से छोटी छवि चुनें, या टेक्स्ट सीधे टाइप या पेस्ट करें। कुछ भी जाँचा नहीं गया।",
    ocrTooLongTitle: "स्क्रीनशॉट का टेक्स्ट पूरा जाँचने के लिए बहुत लंबा है",
    ocrTooLongBody: "यह टेक्स्ट 2,000 अक्षरों से ज़्यादा है, इसलिए इसे काटा नहीं गया है। 'अभी जाँचें' दबाने से पहले इसे 2,000 अक्षरों या उससे कम करें (लिंक, UPI ID और ज़रूरी लाइनें रखें)।",
    ocrConfidenceMeta: (confidence, seconds) => `डिवाइस पर ${seconds} सेकंड में पढ़ा गया (स्पष्टता ${Math.round(confidence)}%)।`,
    inputTooLongWarning: (count, max) => `इस बॉक्स में ${count} अक्षर हैं (सीमा ${max} है)। कुछ भी काटा नहीं गया है। जाँचने से पहले कृपया इसे थोड़ा छोटा करें।`,
    emptyInputTitle: "जाँचने के लिए अभी कुछ नहीं है",
    emptyInputBody: "ऊपर कोई संदेश, लिंक या UPI कोड पेस्ट करें, या QR छवि अपलोड करें।",
    phoneOnlyTitle: "केवल फ़ोन नंबर की जाँच नहीं हो सकती",
    phoneOnlyBody: "यह टूल अभी केवल फ़ोन नंबर नहीं जाँचता, इसलिए इसे जोखिम-मुक्त न मानें। उस नंबर से आया संदेश या लिंक पेस्ट करें, या संदिग्ध कॉल की रिपोर्ट चक्षु (sancharsaathi.gov.in) पर करें।",
    loadingTitle: "आपकी प्रविष्टि की जाँच हो रही है",
    loadingSteps: [
      "संदेश पढ़ा जा रहा है",
      "लिंक, UPI विवरण और नियम जाँचे जा रहे हैं",
      "सरल सलाह तैयार की जा रही है",
    ],
    statusLabel: {
      low: "कोई चेतावनी संकेत नहीं मिला",
      caution: "संदिग्ध",
      high: "उच्च जोखिम ठगी",
    },
    lowWithFlagsLabel: "कम जोखिम — छोटे संकेत",
    verdictHeadline: {
      low: "कोई चेतावनी संकेत नहीं मिला, यह गारंटी नहीं है",
      caution: "आगे बढ़ने से पहले रुकें और पुष्टि करें",
      high: "रुकें — ठगी के गंभीर संकेत मिले",
    },
    lowWithFlagsHeadline: "कम जोखिम — कुछ छोटे संकेत मिले, यह गारंटी नहीं है",
    // UNREVIEWED:
    unverifiedLabel: "वेबसाइट सत्यापित नहीं है",
    unverifiedHeadline: "वेबसाइट सत्यापित नहीं है",
    unverifiedWithWeakLabel: "वेबसाइट सत्यापित नहीं है — हल्की चेतावनी",
    unverifiedWithWeakHeadline: "वेबसाइट सत्यापित नहीं है — हल्की चेतावनी मिली",
    unverifiedSummary: "यह डोमेन हमारी सत्यापित आधिकारिक सूची में नहीं है। कोई अन्य चेतावनी संकेत नहीं मिला, लेकिन लॉग इन करने या भुगतान करने से पहले इसकी खुद जाँच करें।",
    unverifiedWithWeakSummary: "यह डोमेन हमारी सत्यापित आधिकारिक सूची में नहीं है, और एक हल्की चेतावनी मिली है। आगे बढ़ने से पहले इसकी ध्यान से जाँच करें।",
    lowWithFlagsSummary: "एक हल्का चेतावनी संकेत मिला है। आगे बढ़ने से पहले इसे ध्यान से देखें।",
    unverifiedInfoHeading: "वेबसाइट की स्थिति",
    unverifiedBadgeShort: "वेबसाइट सत्यापित नहीं है",
    verdictSentence: {
      low: "हमारे ऑफ़लाइन नियमों में कोई ज्ञात चाल नहीं मिली। नई ठगी हो सकती है, इसलिए भेजने वाले की खुद जाँच करें।",
      caution: "इसमें धोखाधड़ी वाले संदेशों या भुगतान अनुरोधों जैसे संकेत दिखते हैं। आधिकारिक ऐप या नंबर से पुष्टि करें।",
      high: "धोखाधड़ी के कई गंभीर संकेत मिले हैं। पैसे न भेजें, लिंक न खोलें और कोई कोड साझा न करें।",
    },
    summaryFlagPrefix: "संकेत:",
    scoreAriaLabel: (score) => `जोखिम स्कोर 100 में से ${score}`,
    scoreOutOf: "/ 100",
    nextStepsHeading: "अब क्या करें",
    readCheckedAction: "जाँचा गया विवरण देखें",
    nextStepsPrimary: {
      low: "दूसरा जाँचें",
      caution: "दूसरा जाँचें",
      high: "भुगतान न करें — पैसे कट गए हों तो 1930 पर कॉल करें",
    },
    whatYouCheckedHeading: "आपने क्या जाँचा",
    upiFlowLabel: "भुगतान अनुरोध विवरण",
    upiYou: "आप",
    upiNoAmount: "रकम तय नहीं",
    upiPayeeMissing: "UPI ID मौजूद नहीं",
    upiNoteLabel: "विवरण",
    whyRiskyHeading: "यह जोखिम भरा क्यों है",
    warningNumberAria: (nums) => `चेतावनी ${nums.join(", ")}`,
    noFlagsNote: "इस प्रविष्टि से कोई ज्ञात चेतावनी नियम मेल नहीं खाया।",
    adviceHeading: "अगले कदम",
    doNotHeading: "यह न करें",
    techDetailsToggle: "तकनीकी विवरण",
    techScanId: "स्कैन ID",
    techInputType: "पहचाना गया प्रकार",
    techSource: "व्याख्या का स्रोत",
    techLatency: "जाँच समय",
    techFlagCode: "नियम कोड",
    techWeight: "अंक",
    inputTypeLabel: {
      upi_qr: "UPI QR / भुगतान लिंक",
      url: "वेब लिंक",
      text: "संदेश टेक्स्ट",
    },
    sourceLabel: {
      template: "ऑफ़लाइन मार्गदर्शिका",
      template_fallback: "ऑफ़लाइन मार्गदर्शिका (AI उपलब्ध नहीं)",
      gemini: "AI व्याख्या",
      gemini_cached: "सहेजी गई AI व्याख्या",
    },
    checkAnother: "दूसरा जाँचें",
    retryCheck: "फिर कोशिश करें",
    errorOfflineTitle: "अभी जाँच नहीं हो सकी",
    errorOfflineBody: "ScamShield सेवा से संपर्क नहीं हो सका। इसे सही न मानें — नीचे दिए सुरक्षा कदम अपनाएँ और दोबारा कोशिश करें।",
    errorRateLimitTitle: "एक मिनट में बहुत अधिक जाँच",
    errorRateLimitBody: "लगभग 60 सेकंड रुककर फिर कोशिश करें। तब तक भुगतान न करें और OTP या PIN साझा न करें।",
    errorValidationTitle: "यह इनपुट जाँचा नहीं जा सका",
    errorValidationBody: "कृपया 1 से 2,000 अक्षरों के बीच पठनीय टेक्स्ट दर्ज करें और दोबारा जाँचें।",
    errorServerTitle: "जाँच के दौरान कुछ गलत हो गया",
    errorServerBody: "जाँच पूरी नहीं हो सकी, इसलिए सतर्क रहें और थोड़ी देर बाद दोबारा कोशिश करें।",
    generalSafetySteps: [
      "अपना UPI PIN, OTP या बैंक पासवर्ड न डालें — PIN केवल पैसे भेजने के लिए होता है, पाने के लिए नहीं।",
      "अनजान लिंक पर क्लिक न करें और बिना शुरू किए भुगतान अनुरोध स्वीकार न करें।",
      "सीधे आधिकारिक बैंक ऐप या विश्वसनीय नंबर से पुष्टि करें।",
    ],
    historyH1: "हाल की जाँचें",
    historySubtitle: "यहाँ केवल स्कोर, परिणाम और नियम दिखते हैं — आपका मूल संदेश या निजी जानकारी कभी सहेजी नहीं जाती।",
    historyEmptyTitle: "अभी कोई जाँच नहीं",
    historyEmptyBody: "यहाँ देखने के लिए किसी संदेश, लिंक या QR कोड की पहली जाँच करें।",
    historyLoadMore: "और देखें",
    historyErrorTitle: "इतिहास लोड नहीं हो सका",
    historyErrorBody: "बैकएंड सेवा से संपर्क नहीं हो सका। सेवा चालू करके फिर कोशिश करें।",
    historyFlagCount: (n) => `${n} चेतावनी`,
    // UNREVIEWED:
    historyUnverifiedOnly: "सत्यापित नहीं",
    helplineButton: "1930 पर कॉल करें",
    helplineTitle: "भारत साइबर अपराध हेल्पलाइन",
    helplineBody: "यदि पैसे जा चुके हैं या OTP/PIN साझा हो गया है, तो तुरंत अपने बैंक को सूचना दें और 1930 पर शिकायत करें।",
    helplineCopy: "1930 कॉपी करें",
    helplineCopied: "कॉपी हो गया",
    helplineCopyFailed: "कॉपी नहीं हो सका",
    helplinePortalLabel: "cybercrime.gov.in पर रिपोर्ट करें",
    helplineChakshuLabel: "चक्षु (sancharsaathi.gov.in) पर कॉल/SMS की रिपोर्ट करें",
    helplineClose: "बंद करें",
    helplineCallMobile: "1930 पर कॉल करें",
    flagCopy: HI_FLAGS,
  },
  or: {
    appName: "ScamShield",
    navHistory: "ଇତିହାସ",
    navBackToCheck: "ଯାଞ୍ଚ",
    navAriaLabel: "ମୁଖ୍ୟ ନେଭିଗେସନ୍",
    languageLabel: "ଭାଷା",
    unreviewedNotice: "ଅସମୀକ୍ଷିତ ଅନୁବାଦ — ମୂଳ ଭାଷା ସମୀକ୍ଷକଙ୍କ ଦ୍ୱାରା ଯାଞ୍ଚ ବାକି ଅଛି।",
    checkH1: "ଏହା ଠକେଇ କି?",
    checkSubtitle: "ସତର୍କତା ଚିହ୍ନ ଯାଞ୍ଚ କରିବାକୁ ବାର୍ତ୍ତା, ଲିଙ୍କ୍ କିମ୍ବା UPI ପେମେଣ୍ଟ କୋଡ୍ ପେଷ୍ଟ କରନ୍ତୁ।",
    inputLabel: "ବାର୍ତ୍ତା, ଲିଙ୍କ୍ କିମ୍ବା UPI କୋଡ୍",
    inputPlaceholder: "SMS, WhatsApp ବାର୍ତ୍ତା, ଲିଙ୍କ୍ କିମ୍ବା upi:// କୋଡ୍ ପେଷ୍ଟ କରନ୍ତୁ...",
    otpHint: "ଏଠାରେ କେବେବି ଆପଣଙ୍କ OTP କିମ୍ବା PIN ଦିଅନ୍ତୁ ନାହିଁ।",
    dropHint: "ଆପଣଙ୍କ ଡିଭାଇସ୍‌ରେ ପଢ଼ିବା ପାଇଁ QR ଛବି ବା ସ୍କ୍ରିନସଟ୍ ଏଠାରେ ଛାଡ଼ନ୍ତୁ।",
    uploadQr: "QR ବା ସ୍କ୍ରିନସଟ୍ ଅପଲୋଡ୍ କରନ୍ତୁ",
    scanCamera: "କ୍ୟାମେରାରେ ସ୍କାନ୍ କରନ୍ତୁ",
    checkNow: "ଏବେ ଯାଞ୍ଚ କରନ୍ତୁ",
    useAiLabel: "AI ବ୍ୟାଖ୍ୟା ବ୍ୟବହାର କରନ୍ତୁ (ଇଚ୍ଛାଧୀନ)",
    examplesHeading: "ଉଦାହରଣ ଦେଖନ୍ତୁ:",
    charCount: (n, max) => `${n} / ${max}`,
    cameraTitle: "UPI QR କୋଡ୍ ସ୍କାନ୍ କରନ୍ତୁ",
    cameraHint: "କ୍ୟାମେରାକୁ QR କୋଡ୍ ଆଡ଼କୁ ରଖନ୍ତୁ। ଛବି ଆପଣଙ୍କ ଡିଭାଇସ୍‌ରେ ରୁହେ ଏବଂ କେବେ ଅପଲୋଡ୍ ହୁଏ ନାହିଁ।",
    cameraClose: "କ୍ୟାମେରା ବନ୍ଦ କରନ୍ତୁ",
    cameraDeniedTitle: "କ୍ୟାମେରା ଖୋଲିପାରିଲା ନାହିଁ",
    cameraDeniedBody: "ବ୍ରାଉଜର୍ ସେଟିଂସରେ କ୍ୟାମେରା ଅନୁମତି ଦିଅନ୍ତୁ, କିମ୍ବା ସ୍କ୍ରିନସଟ୍ ବାଛିବା ପାଇଁ 'QR ଅପଲୋଡ୍ କରନ୍ତୁ' ବ୍ୟବହାର କରନ୍ତୁ।",
    qrUnreadableTitle: "ସେହି ଛବିରୁ QR କୋଡ୍ ପଢ଼ାଯାଇପାରିଲା ନାହିଁ",
    qrUnreadableBody: "ଏବେ ଟଙ୍କା ପଠାନ୍ତୁ ନାହିଁ। ଭଲ ଆଲୋକରେ ସ୍ପଷ୍ଟ ଛବି ଚେଷ୍ଟା କରନ୍ତୁ, କିମ୍ବା ଲିଙ୍କ୍/ବାର୍ତ୍ତା ପେଷ୍ଟ କରନ୍ତୁ।",
    qrDecodedNote: "QR କୋଡ୍ ଆପଣଙ୍କ ଡିଭାଇସ୍‌ରେ ପଢ଼ାଯାଇଛି। ଏହାକୁ ଦେଖି 'ଏବେ ଯାଞ୍ଚ କରନ୍ତୁ' ଦବାନ୍ତୁ।",
    qrTooLongTitle: "QR କୋଡ୍ ସମ୍ପୂର୍ଣ୍ଣ ଯାଞ୍ଚ ପାଇଁ ଅତ୍ୟଧିକ ଲମ୍ବା",
    qrTooLongBody: "ଏହି QR କୋଡ୍ 2,000 ଅକ୍ଷରରୁ ଅଧିକ ଲମ୍ବା, ତେଣୁ ଏହାକୁ କଟାଯାଇନାହିଁ। ଏବେ ଟଙ୍କା ପଠାନ୍ତୁ ନାହିଁ — ଏହାକୁ ସାବଧାନରେ ଦେଖନ୍ତୁ।",
    ocrReadingTitle: "ସ୍କ୍ରିନସଟ୍‌ରୁ ପାଠ୍ୟ ପଢ଼ାଯାଉଛି",
    ocrReadingHint: "ଏହା ଆପଣଙ୍କ ଡିଭାଇସ୍‌ରେ ଇଂରାଜୀ, ହିନ୍ଦୀ ଓ ଓଡ଼ିଆ ପଢ଼େ। ଆପଣଙ୍କ ଛବି କୌଣସିଠାକୁ ଅପଲୋଡ୍ ହୁଏ ନାହିଁ।",
    ocrProgressLabel: (percent) => `${percent}%`,
    ocrCancel: "ବାତିଲ କରନ୍ତୁ",
    ocrStatusLoadingEngine: "ପାଠ୍ୟ ପଠନ ଆରମ୍ଭ ହେଉଛି...",
    ocrStatusLoadingLang: "ଭାଷା ତଥ୍ୟ ଲୋଡ୍ ହେଉଛି...",
    ocrStatusRecognizing: "ପାଠ୍ୟ ପଢ଼ାଯାଉଛି...",
    ocrReviewNote: "ପାଠ୍ୟକୁ ଭଲ ଭାବେ ଦେଖନ୍ତୁ, ବିଶେଷକରି ଲିଙ୍କ୍ ଏବଂ UPI ID, ତାପରେ 'ଏବେ ଯାଞ୍ଚ କରନ୍ତୁ' ଦବାନ୍ତୁ।",
    ocrUnreviewedNote: "ନୂଆ OCR ଓଡ଼ିଆ ସନ୍ଦେଶ ଅସମୀକ୍ଷିତ ଅଟେ।",
    ocrEmptyTitle: "ଏହି ଛବିରେ କୌଣସି ପାଠ୍ୟ ମିଳିଲା ନାହିଁ",
    ocrEmptyBody: "ଏହା ଯାଞ୍ଚ ହୋଇନାହିଁ, ତେଣୁ ବିପଦ ନାହିଁ ବୋଲି ଧରନ୍ତୁ ନାହିଁ। ଇଂରାଜୀ, ହିନ୍ଦୀ ଓ ଓଡ଼ିଆ ଆପେ ପଢ଼ାଯାଏ — ଯଦି ଏହା ଅସ୍ପଷ୍ଟ ବା ଅନ୍ୟ ଭାଷାରେ ଅଛି, ତେବେ ଅଧିକ ସ୍ପଷ୍ଟ ସ୍କ୍ରିନସଟ୍ ଅପଲୋଡ୍ କରନ୍ତୁ କିମ୍ବା ପାଠ୍ୟ ଟାଇପ୍/ପେଷ୍ଟ କରନ୍ତୁ।",
    ocrLowConfidenceTitle: "ଏହି ସ୍କ୍ରିନସଟ୍‌ର ପାଠ୍ୟ ସ୍ପଷ୍ଟ ନୁହେଁ",
    ocrLowConfidenceBody: "ଏହା ଯାଞ୍ଚ ହୋଇନାହିଁ, ତେଣୁ ବିପଦ ନାହିଁ ବୋଲି ଧରନ୍ତୁ ନାହିଁ। ଇଂରାଜୀ, ହିନ୍ଦୀ ଓ ଓଡ଼ିଆ ଆପେ ପଢ଼ାଯାଏ — ଯଦି ଏହା ଅସ୍ପଷ୍ଟ ବା ଅନ୍ୟ ଭାଷାରେ ଅଛି, ତେବେ ଅଧିକ ସ୍ପଷ୍ଟ ସ୍କ୍ରିନସଟ୍ ଅପଲୋଡ୍ କରନ୍ତୁ କିମ୍ବା ପାଠ୍ୟ ଟାଇପ୍/ପେଷ୍ଟ କରନ୍ତୁ।",
    ocrCancelledNote: "ପାଠ୍ୟ ପଢ଼ା ବାତିଲ କରାଗଲା। କିଛି ବି ଯାଞ୍ଚ ହୋଇନାହିଁ।",
    ocrFailedTitle: "ଏହି ସ୍କ୍ରିନସଟ୍ ପଢ଼ାଯାଇପାରିଲା ନାହିଁ",
    ocrFailedBody: "ସ୍କ୍ରିନସଟ୍ ପଢ଼ିବା ବିଫଳ ହେଲା, ତେଣୁ କିଛି ବି ଯାଞ୍ଚ ହୋଇନାହିଁ। ଏବେ ଟଙ୍କା ପଠାନ୍ତୁ ନାହିଁ କି ଲିଙ୍କ୍ ଖୋଲନ୍ତୁ ନାହିଁ। ପାଠ୍ୟ ନିଜେ ଟାଇପ୍ ବା ପେଷ୍ଟ କରନ୍ତୁ, କିମ୍ବା ଅନ୍ୟ ଛବି ଚେଷ୍ଟା କରନ୍ତୁ।",
    ocrInvalidFileTitle: "ଏହି ଫାଇଲ୍ ପ୍ରକାର ସମର୍ଥିତ ନୁହେଁ",
    ocrInvalidFileBody: "ଦୟାକରି କେବଳ PNG, JPG, WebP, GIF କିମ୍ବା BMP ଛବି ବାଛନ୍ତୁ। କିଛି ବି ଯାଞ୍ଚ ହୋଇନାହିଁ।",
    ocrTooLargeTitle: "ଏହି ଛବି ଅତ୍ୟଧିକ ବଡ଼",
    ocrTooLargeBody: "ଦୟାକରି 10 MB ରୁ ଛୋଟ ଛବି ବାଛନ୍ତୁ, କିମ୍ବା ପାଠ୍ୟ ସିଧାସଳଖ ଟାଇପ୍ ବା ପେଷ୍ଟ କରନ୍ତୁ। କିଛି ବି ଯାଞ୍ଚ ହୋଇନାହିଁ।",
    ocrTooLongTitle: "ସ୍କ୍ରିନସଟ୍ ପାଠ୍ୟ ସମ୍ପୂର୍ଣ୍ଣ ଯାଞ୍ଚ ପାଇଁ ଅତ୍ୟଧିକ ଲମ୍ବା",
    ocrTooLongBody: "ଏହି ପାଠ୍ୟ 2,000 ଅକ୍ଷରରୁ ଅଧିକ ଅଟେ, ତେଣୁ ଏହାକୁ କଟାଯାଇନାହିଁ। 'ଏବେ ଯାଞ୍ଚ କରନ୍ତୁ' ଦବାଇବା ପୂର୍ବରୁ ଏହାକୁ 2,000 ଅକ୍ଷର ବା ତାଠାରୁ କମ୍ କରନ୍ତୁ (ଲିଙ୍କ୍, UPI ID ଓ ମୁଖ୍ୟ ଧାଡ଼ି ରଖନ୍ତୁ)।",
    ocrConfidenceMeta: (confidence, seconds) => `ଡିଭାଇସ୍‌ରେ ${seconds} ସେକେଣ୍ଡରେ ପଢ଼ାଗଲା (ସ୍ପଷ୍ଟତା ${Math.round(confidence)}%)।`,
    inputTooLongWarning: (count, max) => `ଏହି ବକ୍ସରେ ${count} ଅକ୍ଷର ଅଛି (ସୀମା ${max} ଅଟେ)। କିଛି ବି କଟାଯାଇନାହିଁ। ଯାଞ୍ଚ ପୂର୍ବରୁ ଦୟାକରି ଏହାକୁ ଛୋଟ କରନ୍ତୁ।`,
    emptyInputTitle: "ଯାଞ୍ଚ କରିବାକୁ ଏପର୍ଯ୍ୟନ୍ତ କିଛି ନାହିଁ",
    emptyInputBody: "ଉପରେ କୌଣସି ବାର୍ତ୍ତା, ଲିଙ୍କ୍ କିମ୍ବା UPI କୋଡ୍ ପେଷ୍ଟ କରନ୍ତୁ, କିମ୍ବା QR ଛବି ଅପଲୋଡ୍ କରନ୍ତୁ।",
    phoneOnlyTitle: "କେବଳ ଫୋନ୍ ନମ୍ବର ଯାଞ୍ଚ ହୋଇପାରିବ ନାହିଁ",
    phoneOnlyBody: "ଏହି ଯାଞ୍ଚକ କେବଳ ଫୋନ୍ ନମ୍ବର ଯାଞ୍ଚ କରେ ନାହିଁ, ତେଣୁ ବିପଦ ନାହିଁ ବୋଲି ଧରନ୍ତୁ ନାହିଁ। ସେଠାରୁ ଆସିଥିବା ବାର୍ତ୍ତା ବା ଲିଙ୍କ୍ ପେଷ୍ଟ କରନ୍ତୁ, କିମ୍ବା ଚକ୍ଷୁ (sancharsaathi.gov.in) ରେ ଅଭିଯୋଗ କରନ୍ତୁ।",
    loadingTitle: "ଆପଣଙ୍କ ତଥ୍ୟ ଯାଞ୍ଚ ହେଉଛି",
    loadingSteps: [
      "ବାର୍ତ୍ତା ପଢ଼ାଯାଉଛି",
      "ଲିଙ୍କ୍, UPI ବିବରଣୀ ଓ ନିୟମ ଯାଞ୍ଚ ହେଉଛି",
      "ସରଳ ପରାମର୍ଶ ପ୍ରସ୍ତୁତ ହେଉଛି",
    ],
    statusLabel: {
      low: "କୌଣସି ସତର୍କତା ଚିହ୍ନ ମିଳିନାହିଁ",
      caution: "ସନ୍ଦେହଜନକ",
      high: "ଉଚ୍ଚ ବିପଦ ଠକେଇ",
    },
    lowWithFlagsLabel: "କମ୍ ବିପଦ — ସାମାନ୍ୟ ଚିହ୍ନ",
    verdictHeadline: {
      low: "କୌଣସି ସତର୍କତା ଚିହ୍ନ ମିଳିନାହିଁ, ଏହା ଗ୍ୟାରେଣ୍ଟି ନୁହେଁ",
      caution: "ଆଗକୁ ବଢ଼ିବା ପୂର୍ବରୁ ଅଟକନ୍ତୁ ଓ ଯାଞ୍ଚ କରନ୍ତୁ",
      high: "ଅଟକନ୍ତୁ — ଠକେଇର ଗମ୍ଭୀର ଚିହ୍ନ ମିଳିଛି",
    },
    lowWithFlagsHeadline: "କମ୍ ବିପଦ — କିଛି ସାମାନ୍ୟ ଚିହ୍ନ ମିଳିଛି, ଏହା ଗ୍ୟାରେଣ୍ଟି ନୁହେଁ",
    // UNREVIEWED:
    unverifiedLabel: "ୱେବସାଇଟ୍ ଯାଞ୍ଚ ହୋଇନାହିଁ",
    unverifiedHeadline: "ୱେବସାଇଟ୍ ଯାଞ୍ଚ ହୋଇନାହିଁ",
    unverifiedWithWeakLabel: "ୱେବସାଇଟ୍ ଯାଞ୍ଚ ହୋଇନାହିଁ — ସାମାନ୍ୟ ସତର୍କତା",
    unverifiedWithWeakHeadline: "ୱେବସାଇଟ୍ ଯାଞ୍ଚ ହୋଇନାହିଁ — ସାମାନ୍ୟ ସତର୍କତା ମିଳିଛି",
    unverifiedSummary: "ଏହି ଡୋମେନ୍ ଆମର ଯାଞ୍ଚ ହୋଇଥିବା ଆଧିକାରିକ ତାଲିକାରେ ନାହିଁ। ଅନ୍ୟ କୌଣସି ସତର୍କତା ଚିହ୍ନ ମିଳିନାହିଁ, ତଥାପି ଲଗ୍ ଇନ୍ କରିବା ବା ଟଙ୍କା ଦେବା ପୂର୍ବରୁ ନିଜେ ଯାଞ୍ଚ କରନ୍ତୁ।",
    unverifiedWithWeakSummary: "ଏହି ଡୋମେନ୍ ଆମର ଯାଞ୍ଚ ହୋଇଥିବା ଆଧିକାରିକ ତାଲିକାରେ ନାହିଁ, ଏବଂ ଏକ ସାମାନ୍ୟ ସତର୍କତା ମିଳିଛି। ଆଗକୁ ବଢ଼ିବା ପୂର୍ବରୁ ସାବଧାନରେ ଯାଞ୍ଚ କରନ୍ତୁ।",
    lowWithFlagsSummary: "ଏକ ସାମାନ୍ୟ ସତର୍କତା ଚିହ୍ନ ମିଳିଛି। ଆଗକୁ ବଢ଼ିବା ପୂର୍ବରୁ ଭଲ ଭାବେ ଦେଖନ୍ତୁ।",
    unverifiedInfoHeading: "ୱେବସାଇଟ୍ ସ୍ଥିତି",
    unverifiedBadgeShort: "ୱେବସାଇଟ୍ ଯାଞ୍ଚ ହୋଇନାହିଁ",
    verdictSentence: {
      low: "ଆମର ଅଫଲାଇନ୍ ନିୟମରେ କୌଣସି ଜଣାଶୁଣା ଠକେଇ ମିଳିନାହିଁ। ନୂଆ ଠକେଇ ଥାଇପାରେ, ତେଣୁ ପ୍ରେରକଙ୍କୁ ନିଜେ ଯାଞ୍ଚ କରନ୍ତୁ।",
      caution: "ଏଥିରେ ଠକେଇ ବାର୍ତ୍ତା କିମ୍ବା ପେମେଣ୍ଟ ଅନୁରୋଧ ପରି ଚିହ୍ନ ଅଛି। ଆଧିକାରିକ ଆପ୍ କିମ୍ବା ନମ୍ବରରୁ ଯାଞ୍ଚ କରନ୍ତୁ।",
      high: "ଏକାଧିକ ଗମ୍ଭୀର ଠକେଇ ଚିହ୍ନ ମିଳିଛି। ଟଙ୍କା ପଠାନ୍ତୁ ନାହିଁ, ଲିଙ୍କ୍ ଖୋଲନ୍ତୁ ନାହିଁ ଏବଂ କୌଣସି କୋଡ୍ ଦିଅନ୍ତୁ ନାହିଁ।",
    },
    summaryFlagPrefix: "ଚିହ୍ନ:",
    scoreAriaLabel: (score) => `ବିପଦ ସ୍କୋର୍ 100 ରୁ ${score}`,
    scoreOutOf: "/ 100",
    nextStepsHeading: "ଏବେ କଣ କରିବେ",
    readCheckedAction: "ଯାଞ୍ଚ ବିବରଣୀ ଦେଖନ୍ତୁ",
    nextStepsPrimary: {
      low: "ଅନ୍ୟଟି ଯାଞ୍ଚ କରନ୍ତୁ",
      caution: "ଅନ୍ୟଟି ଯାଞ୍ଚ କରନ୍ତୁ",
      high: "ଟଙ୍କା ପଠାନ୍ତୁ ନାହିଁ — ଟଙ୍କା କଟିଥିଲେ 1930 କୁ କଲ୍ କରନ୍ତୁ",
    },
    whatYouCheckedHeading: "ଆପଣ ଯାହା ଯାଞ୍ଚ କଲେ",
    upiFlowLabel: "ପେମେଣ୍ଟ ଅନୁରୋଧ ବିବରଣୀ",
    upiYou: "ଆପଣ",
    upiNoAmount: "ଟଙ୍କା ପରିମାଣ ନାହିଁ",
    upiPayeeMissing: "UPI ID ନାହିଁ",
    upiNoteLabel: "ଟିପ୍ପଣୀ",
    whyRiskyHeading: "ଏହା ବିପଜ୍ଜନକ କାହିଁକି",
    warningNumberAria: (nums) => `ସତର୍କତା ${nums.join(", ")}`,
    noFlagsNote: "ଏହି ତଥ୍ୟ ସହ କୌଣସି ଜଣାଶୁଣା ନିୟମ ମିଳିନାହିଁ।",
    adviceHeading: "ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପ",
    doNotHeading: "ଏହା କରନ୍ତୁ ନାହିଁ",
    techDetailsToggle: "ଯାନ୍ତ୍ରିକ ବିବରଣୀ",
    techScanId: "ସ୍କାନ୍ ID",
    techInputType: "ଚିହ୍ନଟ ପ୍ରକାର",
    techSource: "ବ୍ୟାଖ୍ୟା ସ୍ରୋତ",
    techLatency: "ଯାଞ୍ଚ ସମୟ",
    techFlagCode: "ନିୟମ କୋଡ୍",
    techWeight: "ଓଜନ",
    inputTypeLabel: {
      upi_qr: "UPI QR / ପେମେଣ୍ଟ ଲିଙ୍କ୍",
      url: "ୱେବ୍ ଲିଙ୍କ୍",
      text: "ବାର୍ତ୍ତା ପାଠ୍ୟ",
    },
    sourceLabel: {
      template: "ଅଫଲାଇନ୍ ପରାମର୍ଶ",
      template_fallback: "ଅଫଲାଇନ୍ ପରାମର୍ଶ (AI ଉପଲବ୍ଧ ନାହିଁ)",
      gemini: "AI ବ୍ୟାଖ୍ୟା",
      gemini_cached: "ସଂରକ୍ଷିତ AI ବ୍ୟାଖ୍ୟା",
    },
    checkAnother: "ଅନ୍ୟଟି ଯାଞ୍ଚ କରନ୍ତୁ",
    retryCheck: "ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ",
    errorOfflineTitle: "ଏବେ ଯାଞ୍ଚ ହୋଇପାରିଲା ନାହିଁ",
    errorOfflineBody: "ScamShield ସେବା ସହ ସଂଯୋଗ ହୋଇପାରିଲା ନାହିଁ। ଏହାକୁ ଠିକ୍ ବୋଲି ଧରନ୍ତୁ ନାହିଁ — ତଳ ପଦକ୍ଷେପ ମାନନ୍ତୁ ଏବଂ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।",
    errorRateLimitTitle: "ଏକ ମିନିଟରେ ବହୁତ ଯାଞ୍ଚ ହୋଇଛି",
    errorRateLimitBody: "ପ୍ରାୟ 60 ସେକେଣ୍ଡ ଅପେକ୍ଷା କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ। ସେପର୍ଯ୍ୟନ୍ତ ଟଙ୍କା ଦିଅନ୍ତୁ ନାହିଁ କିମ୍ବା OTP/PIN ବାଣ୍ଟନ୍ତୁ ନାହିଁ।",
    errorValidationTitle: "ଏହି ତଥ୍ୟ ଯାଞ୍ଚ ହୋଇପାରିଲା ନାହିଁ",
    errorValidationBody: "1 ରୁ 2,000 ଅକ୍ଷର ମଧ୍ୟରେ ପଢ଼ିବା ଯୋଗ୍ୟ ପାଠ୍ୟ ଦେଇ ପୁଣି ଯାଞ୍ଚ କରନ୍ତୁ।",
    errorServerTitle: "ଯାଞ୍ଚ ସମୟରେ କିଛି ତ୍ରୁଟି ହେଲା",
    errorServerBody: "ଯାଞ୍ଚ ସମ୍ପୂର୍ଣ୍ଣ ହେଲାନାହିଁ, ତେଣୁ ସତର୍କ ରୁହନ୍ତୁ ଏବଂ କିଛି ସମୟ ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।",
    generalSafetySteps: [
      "ଆପଣଙ୍କ UPI PIN, OTP କିମ୍ବା ପାସୱାର୍ଡ ଦିଅନ୍ତୁ ନାହିଁ — PIN କେବଳ ଟଙ୍କା ପଠାଇବା ପାଇଁ, ପାଇବା ପାଇଁ ନୁହେଁ।",
      "ଅଜଣା ଲିଙ୍କରେ କ୍ଲିକ୍ କରନ୍ତୁ ନାହିଁ ଏବଂ ଆପଣ ଆରମ୍ଭ କରିନଥିବା ପେମେଣ୍ଟ ଗ୍ରହଣ କରନ୍ତୁ ନାହିଁ।",
      "ଆଧିକାରିକ ବ୍ୟାଙ୍କ ଆପ୍ କିମ୍ବା ବିଶ୍ୱସ୍ତ ନମ୍ବରରୁ ନିଶ୍ଚିତ କରନ୍ତୁ।",
    ],
    historyH1: "ସାମ୍ପ୍ରତିକ ଯାଞ୍ଚ",
    historySubtitle: "ଏଠାରେ କେବଳ ସ୍କୋର୍, ଫଳାଫଳ ଓ ନିୟମ ଦେଖାଯାଏ — ଆପଣଙ୍କ ମୂଳ ବାର୍ତ୍ତା କିମ୍ବା ବ୍ୟକ୍ତିଗତ ତଥ୍ୟ କେବେ ରୁହେ ନାହିଁ।",
    historyEmptyTitle: "ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ଯାଞ୍ଚ ନାହିଁ",
    historyEmptyBody: "ଏଠାରେ ଦେଖିବା ପାଇଁ କୌଣସି ବାର୍ତ୍ତା, ଲିଙ୍କ୍ କିମ୍ବା QR କୋଡ୍ ଯାଞ୍ଚ କରନ୍ତୁ।",
    historyLoadMore: "ଆହୁରି ଦେଖନ୍ତୁ",
    historyErrorTitle: "ଇତିହାସ ଲୋଡ୍ ହୋଇପାରିଲା ନାହିଁ",
    historyErrorBody: "ବ୍ୟାକଏଣ୍ଡ ସେବା ସହ ସଂଯୋଗ ହେଲାନାହିଁ। ସେବା ଚାଲୁ କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।",
    historyFlagCount: (n) => `${n} ସତର୍କତା`,
    // UNREVIEWED:
    historyUnverifiedOnly: "ଯାଞ୍ଚ ହୋଇନାହିଁ",
    helplineButton: "1930 କୁ କଲ୍ କରନ୍ତୁ",
    helplineTitle: "ଭାରତ ସାଇବର ଅପରାଧ ହେଲ୍ପଲାଇନ୍",
    helplineBody: "ଯଦି ଟଙ୍କା ଚାଲିଯାଇଛି କିମ୍ବା OTP/PIN ଦେଇଦେଇଛନ୍ତି, ତେବେ ତୁରନ୍ତ ବ୍ୟାଙ୍କକୁ ଜଣାନ୍ତୁ ଏବଂ 1930 ରେ ଅଭିଯୋଗ କରନ୍ତୁ।",
    helplineCopy: "1930 କପି କରନ୍ତୁ",
    helplineCopied: "କପି ହେଲା",
    helplineCopyFailed: "କପି ହୋଇପାରିଲା ନାହିଁ",
    helplinePortalLabel: "cybercrime.gov.in ରେ ଅଭିଯୋଗ କରନ୍ତୁ",
    helplineChakshuLabel: "ଚକ୍ଷୁ (sancharsaathi.gov.in) ରେ କଲ୍/SMS ଅଭିଯୋଗ କରନ୍ତୁ",
    helplineClose: "ବନ୍ଦ କରନ୍ତୁ",
    helplineCallMobile: "1930 କୁ କଲ୍ କରନ୍ତୁ",
    flagCopy: OR_FLAGS,
  },
};

export function getFlagCopy(language: Language, code: string, fallbackTitle: string): FlagCopy {
  const dict = MESSAGES[language].flagCopy;
  return dict[code] ?? EN_FLAGS[code] ?? { title: fallbackTitle, detail: fallbackTitle };
}
