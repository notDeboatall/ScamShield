"use client";

import type { AnalyzeFlag, InputType, Language, Severity } from "@/lib/types";
import { buildHighlightSegments, formatUpiAmount, parseUpiDetails } from "@/lib/input";
import { MESSAGES } from "@/lib/i18n";
import { ArrowRightIcon } from "./Icons";

interface HighlightedInputProps {
  rawInput: string;
  inputType: InputType;
  flags: AnalyzeFlag[];
  language: Language;
}

function markClass(severity: Severity | null): string {
  if (severity === "HIGH") return "hl-mark";
  if (severity === "MEDIUM") return "hl-mark hl-mark-caution";
  return "hl-mark hl-mark-low";
}

function numClass(severity: Severity | null): string {
  if (severity === "HIGH") return "hl-num";
  if (severity === "MEDIUM") return "hl-num hl-num-caution";
  return "hl-num hl-num-low";
}

export function HighlightedInput({
  rawInput,
  inputType,
  flags,
  language,
}: HighlightedInputProps) {
  const t = MESSAGES[language];
  const segments = buildHighlightSegments(rawInput, flags);
  const upi = inputType === "upi_qr" ? parseUpiDetails(rawInput) : null;
  const formattedAmount = upi ? formatUpiAmount(upi.am, upi.cu) : "";

  return (
    <div className="space-y-4">
      {upi && upi.validScheme && (
        <div
          aria-label={t.upiFlowLabel}
          className="rounded-[8px] border border-[var(--line)] bg-[var(--card)] p-4 flex flex-wrap items-center gap-3 text-[16px]"
        >
          <span className="font-semibold text-[var(--navy)]">{t.upiYou}</span>
          <ArrowRightIcon width={18} height={18} className="text-[var(--muted)] shrink-0" />
          <span className="font-semibold text-[var(--navy)] tabular-nums">
            {formattedAmount || t.upiNoAmount}
          </span>
          <ArrowRightIcon width={18} height={18} className="text-[var(--muted)] shrink-0" />
          <div className="min-w-0">
            <div className="font-semibold text-[var(--navy)] break-words">
              {upi.pn || upi.pa || t.upiPayeeMissing}
            </div>
            {upi.pa && (
              <div className="secondary-text break-all">{upi.pa}</div>
            )}
            {upi.tn && (
              <div className="secondary-text break-words">
                {t.upiNoteLabel}: {upi.tn}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Always render raw user input strictly as plain text — never HTML or clickable links. */}
      <div className="checked-msg">
        {segments.map((seg, idx) =>
          seg.numbers.length === 0 ? (
            <span key={idx}>{seg.text}</span>
          ) : (
            <mark
              key={idx}
              className={`${markClass(seg.severity)} ${seg.text.length <= 24 ? "whitespace-nowrap" : "break-words"}`}
            >
              <span>{seg.text}</span>
              <span
                className={numClass(seg.severity)}
                aria-label={t.warningNumberAria(seg.numbers)}
              >
                {seg.numbers.join(",")}
              </span>
            </mark>
          ),
        )}
      </div>
    </div>
  );
}
