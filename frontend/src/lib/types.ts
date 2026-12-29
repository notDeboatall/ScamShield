export type InputType = "upi_qr" | "url" | "text";

export type Language = "en" | "hi" | "or";

export type Severity = "LOW" | "MEDIUM" | "HIGH";

export type VerdictKey = "low" | "caution" | "high";

export type ExplanationSource =
  | "template"
  | "template_fallback"
  | "gemini"
  | "gemini_cached";

export interface MatchSpan {
  start: number;
  end: number;
  text: string;
}

export interface Flag {
  code: string;
  severity: Severity;
  weight: number;
  title: string;
}

export interface AnalyzeFlag extends Flag {
  matches?: MatchSpan[];
}

export interface Explanation {
  source: ExplanationSource;
  language: Language;
  summary: string;
  do_not_do: string[];
  next_steps: string[];
}

export interface AnalyzeRequest {
  raw_input: string;
  input_type: InputType;
  language: Language;
  use_ai: boolean;
}

export interface AnalyzeResponse {
  scan_id: number;
  risk_score: number;
  verdict: string;
  flags: AnalyzeFlag[];
  explanation: Explanation;
  latency_ms: number;
}

export interface SampleItem {
  id: string;
  title: string;
  input_type: InputType;
  raw_input: string;
}

export interface HistoryItem {
  scan_id: number;
  input_type: InputType;
  risk_score: number;
  verdict: string;
  flags: Flag[];
  created_at: string;
}

export interface UpiDetails {
  pa: string;
  pn: string;
  am: string;
  cu: string;
  tn: string;
  validScheme: boolean;
}

export interface HighlightSegment {
  text: string;
  numbers: number[];
  severity: Severity | null;
}

export type AppErrorKind =
  | "offline"
  | "rate_limited"
  | "validation"
  | "server"
  | "phone_only";

export type OcrLanguage = "eng" | "hin" | "ori";

export interface OcrProgress {
  status: string;
  progress: number;
}

export type OcrResult =
  | {
      ok: true;
      text: string;
      confidence: number;
      elapsedMs: number;
      language: string;
    }
  | {
      ok: false;
      reason:
        | "empty"
        | "low_confidence"
        | "cancelled"
        | "invalid_file"
        | "too_large"
        | "failed";
      confidence?: number;
      elapsedMs: number;
    };
