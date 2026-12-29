"use client";

import { MESSAGES, type Messages } from "@/lib/i18n";
import type { Language, OcrProgress } from "@/lib/types";

interface OcrStatusProps {
  progress: OcrProgress | null;
  language: Language;
  onCancel: () => void;
}

function getStatusLabel(status: string | undefined, t: Messages): string {
  const normalized = (status ?? "").toLowerCase();
  if (normalized.includes("recogniz")) {
    return t.ocrStatusRecognizing;
  }
  if (
    normalized.includes("lang") ||
    normalized.includes("traineddata") ||
    normalized.includes("api")
  ) {
    return t.ocrStatusLoadingLang;
  }
  return t.ocrStatusLoadingEngine;
}

export function OcrStatus({ progress, language, onCancel }: OcrStatusProps) {
  const t = MESSAGES[language];
  const rawProgress = progress?.progress ?? 0;
  const clamped = Number.isFinite(rawProgress)
    ? Math.max(0, Math.min(1, rawProgress))
    : 0;
  const pct = Math.round(clamped * 100);
  const statusLabel = getStatusLabel(progress?.status, t);

  return (
    <section
      aria-labelledby="ocr-status-title"
      className="surface-card !p-4 space-y-3 border-[#c9cbe0] bg-[#f3f2fd]"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="ocr-status-title" className="h3-title !text-[var(--navy)]">
              {t.ocrReadingTitle}
            </h2>
            <span className="text-[14px] font-semibold text-[var(--navy)] tabular-nums">
              {t.ocrProgressLabel(pct)}
            </span>
          </div>
          <p
            aria-live="polite"
            className="text-[15px] font-medium text-[var(--ink)] m-0"
          >
            {statusLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="btn-base btn-secondary !min-h-[48px] !px-4 !text-[15px] w-full sm:w-auto shrink-0"
        >
          {t.ocrCancel}
        </button>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={t.ocrProgressLabel(pct)}
        className="w-full h-2 rounded-[4px] bg-[#dcdff2] overflow-hidden"
      >
        <div
          className="h-full bg-[var(--blue)] transition-[width] duration-150 motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>

      <p className="secondary-text m-0">{t.ocrReadingHint}</p>
    </section>
  );
}
