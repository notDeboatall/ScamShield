import type {
  AnalyzeFlag,
  HighlightSegment,
  InputType,
  Severity,
  UpiDetails,
  VerdictKey,
} from "./types";

const SINGLE_SCHEME_URL_RE = /^(?:https?|hxxps?):\/\/\S+$/i;
const SINGLE_BARE_URL_RE =
  /^(?:www\.)?(?:[\p{L}\p{N}\p{M}](?:[\p{L}\p{N}\p{M}-]{0,61}[\p{L}\p{N}\p{M}])?(?:\.|\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\)))+\p{L}[\p{L}\p{M}]{1,23}(?:\/\S*)?$/iu;
const SINGLE_IP_URL_RE = /^(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:\/\S*)?$/;
const PHONE_ONLY_RE = /^(?:\(\+?|\+)?\d[\d\s\-()]{6,18}[\d)]$/;

const SEVERITY_RANK: Record<Severity, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
};

export function isPhoneNumberOnly(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /[a-zA-Z@/]/.test(trimmed)) return false;
  if (!PHONE_ONLY_RE.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 13;
}

export function detectInputType(raw: string): InputType {
  const trimmed = raw.trim();
  if (!trimmed) return "text";
  if (/^upi:\/\//i.test(trimmed)) return "upi_qr";
  if (/\s/.test(trimmed)) return "text";
  if (
    SINGLE_SCHEME_URL_RE.test(trimmed) ||
    SINGLE_BARE_URL_RE.test(trimmed) ||
    SINGLE_IP_URL_RE.test(trimmed)
  ) {
    return "url";
  }
  return "text";
}

export function classifyVerdict(riskScore: number, verdict?: string): VerdictKey {
  const upper = (verdict ?? "").toUpperCase();
  if (riskScore >= 60 || upper.includes("HIGH")) return "high";
  if (riskScore >= 30 || upper.includes("CAUTION") || upper.includes("SUSPICIOUS")) {
    return "caution";
  }
  return "low";
}

export function parseUpiDetails(raw: string): UpiDetails {
  const trimmed = raw.trim();
  if (!/^upi:\/\//i.test(trimmed)) {
    return { pa: "", pn: "", am: "", cu: "INR", tn: "", validScheme: false };
  }
  const qIndex = trimmed.indexOf("?");
  if (qIndex === -1) {
    return { pa: "", pn: "", am: "", cu: "INR", tn: "", validScheme: true };
  }
  const hashIndex = trimmed.indexOf("#", qIndex + 1);
  const query = hashIndex === -1 ? trimmed.slice(qIndex + 1) : trimmed.slice(qIndex + 1, hashIndex);
  const params = new URLSearchParams(query);
  return {
    pa: (params.get("pa") ?? "").trim(),
    pn: (params.get("pn") ?? "").trim(),
    am: (params.get("am") ?? "").trim(),
    cu: (params.get("cu") ?? "INR").trim().toUpperCase() || "INR",
    tn: (params.get("tn") ?? "").trim(),
    validScheme: true,
  };
}

export function formatUpiAmount(amount: string, currency: string): string {
  const num = Number(amount);
  if (!amount || !Number.isFinite(num) || num <= 0) return "";
  if (currency === "INR") {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: Number.isInteger(num) ? 0 : 2,
    }).format(num);
  }
  return `${currency} ${amount}`;
}

export function sliceCodePoints(input: string, start: number, end: number): string {
  return Array.from(input).slice(start, end).join("");
}

export function buildHighlightSegments(
  rawInput: string,
  flags: AnalyzeFlag[],
): HighlightSegment[] {
  const codePoints = Array.from(rawInput);
  const total = codePoints.length;
  if (total === 0) return [];

  interface CoveredRange {
    start: number;
    end: number;
    number: number;
    severity: Severity;
  }

  const ranges: CoveredRange[] = [];
  flags.forEach((flag, idx) => {
    if (flag.code === "COMBO_HIGH_RISK") return;
    const num = idx + 1;
    const matches = flag.matches ?? [];
    for (const m of matches) {
      if (
        !Number.isInteger(m.start) ||
        !Number.isInteger(m.end) ||
        m.start < 0 ||
        m.end <= m.start ||
        m.end > total
      ) {
        continue;
      }
      ranges.push({
        start: m.start,
        end: m.end,
        number: num,
        severity: flag.severity,
      });
    }
  });

  if (ranges.length === 0) {
    return [{ text: rawInput, numbers: [], severity: null }];
  }

  // Sweep line across unique boundary points merges overlapping spans cleanly.
  const boundaries = Array.from(
    new Set([0, total, ...ranges.flatMap((r) => [r.start, r.end])]),
  ).sort((a, b) => a - b);

  const segments: HighlightSegment[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    if (start >= end) continue;

    const active = ranges.filter((r) => r.start <= start && r.end >= end);
    const numbers = Array.from(new Set(active.map((r) => r.number))).sort((a, b) => a - b);
    let severity: Severity | null = null;
    for (const r of active) {
      if (severity === null || SEVERITY_RANK[r.severity] > SEVERITY_RANK[severity]) {
        severity = r.severity;
      }
    }

    const text = codePoints.slice(start, end).join("");
    const prev = segments[segments.length - 1];
    if (
      prev &&
      prev.severity === severity &&
      prev.numbers.length === numbers.length &&
      prev.numbers.every((n, idx) => n === numbers[idx])
    ) {
      prev.text += text;
    } else {
      segments.push({ text, numbers, severity });
    }
  }

  return segments;
}

export function buildFlagNumberMap(flags: AnalyzeFlag[]): Map<string, number> {
  const map = new Map<string, number>();
  flags.forEach((f, idx) => map.set(f.code, idx + 1));
  return map;
}

export function isUnverifiedDomainFlag(code: string): boolean {
  return code === "URL_UNVERIFIED_DOMAIN";
}

export function hasUnverifiedDomain(flags: { code: string }[]): boolean {
  return flags.some((f) => isUnverifiedDomainFlag(f.code));
}

export function hasRealWarningFlags(flags: { code: string }[]): boolean {
  return flags.some((f) => !isUnverifiedDomainFlag(f.code));
}

export function hasHighlightMatches(flags: AnalyzeFlag[]): boolean {
  return flags.some(
    (flag) =>
      flag.code !== "COMBO_HIGH_RISK" &&
      (flag.matches ?? []).some(
        (m) =>
          Number.isInteger(m.start) &&
          Number.isInteger(m.end) &&
          m.start >= 0 &&
          m.end > m.start,
      ),
  );
}
