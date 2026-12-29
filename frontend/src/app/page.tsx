"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { analyzeInput, ApiError, fetchSamples } from "@/lib/api";
import { MESSAGES } from "@/lib/i18n";
import { detectInputType, isPhoneNumberOnly } from "@/lib/input";
import { extractTextFromImage, validateImageFile } from "@/lib/ocr";
import { decodeQrFromBlob } from "@/lib/qr";
import type {
  AnalyzeResponse,
  AppErrorKind,
  InputType,
  Language,
  OcrProgress,
  SampleItem,
} from "@/lib/types";
import { CameraModal } from "@/components/CameraModal";
import { Header } from "@/components/Header";
import { Helpline } from "@/components/Helpline";
import { HistoryView } from "@/components/HistoryView";
import {
  AlertOctagonIcon,
  AlertTriangleIcon,
  CameraIcon,
  CheckCircleIcon,
  InfoIcon,
  UploadIcon,
} from "@/components/Icons";
import { LoadingView } from "@/components/LoadingView";
import { OcrStatus } from "@/components/OcrStatus";
import { ResultView } from "@/components/ResultView";

const MAX_INPUT_CHARS = 2000;

type NoticeState =
  | { kind: "empty" }
  | { kind: "qr_unreadable" }
  | { kind: "qr_decoded" }
  | { kind: "qr_too_long" }
  | { kind: "ocr_review"; confidence: number; elapsedMs: number }
  | { kind: "ocr_too_long" }
  | { kind: "ocr_empty" }
  | { kind: "ocr_low_confidence" }
  | { kind: "ocr_cancelled" }
  | { kind: "ocr_failed" }
  | { kind: "ocr_invalid_file" }
  | { kind: "ocr_too_large" }
  | { kind: "error"; errorKind: AppErrorKind };

export default function HomePage() {
  const [language, setLanguage] = useState<Language>("en");
  const [view, setView] = useState<"check" | "history">("check");
  const [rawInput, setRawInput] = useState("");
  const [useAi, setUseAi] = useState(false);
  const [phase, setPhase] = useState<"idle" | "loading" | "result">("idle");
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [checkedInput, setCheckedInput] = useState("");
  const [checkedType, setCheckedType] = useState<InputType>("text");
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [dragging, setDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [samples, setSamples] = useState<SampleItem[]>([]);
  const [ocrReading, setOcrReading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrProgress | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const requestIdRef = useRef(0);
  const ocrAbortRef = useRef<AbortController | null>(null);
  const ocrJobIdRef = useRef(0);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t = MESSAGES[language];
  const isTooLong = rawInput.length > MAX_INPUT_CHARS;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    return () => {
      ocrJobIdRef.current += 1;
      ocrAbortRef.current?.abort();
      ocrAbortRef.current = null;
      if (focusTimerRef.current !== null) {
        clearTimeout(focusTimerRef.current);
      }
    };
  }, []);

  const cancelActiveOcr = useCallback(() => {
    ocrJobIdRef.current += 1;
    if (ocrAbortRef.current) {
      ocrAbortRef.current.abort();
      ocrAbortRef.current = null;
    }
    setOcrReading(false);
    setOcrProgress(null);
  }, []);

  const focusTextareaSoon = useCallback(() => {
    if (focusTimerRef.current !== null) {
      clearTimeout(focusTimerRef.current);
    }
    focusTimerRef.current = setTimeout(() => {
      focusTimerRef.current = null;
      textareaRef.current?.focus();
    }, 0);
  }, []);

  useEffect(() => {
    let active = true;
    fetchSamples()
      .then((data) => {
        if (active) setSamples(data.slice(0, 6));
      })
      .catch(() => {
        // Examples are optional; keep the check screen calm and usable offline.
      });
    return () => {
      active = false;
    };
  }, []);

  const runCheck = useCallback(
    async (textToCheck: string, langOverride?: Language) => {
      cancelActiveOcr();
      const trimmed = textToCheck.trim();
      if (!trimmed) {
        setNotice({ kind: "empty" });
        textareaRef.current?.focus();
        return;
      }
      if (isPhoneNumberOnly(trimmed)) {
        setNotice({ kind: "error", errorKind: "phone_only" });
        return;
      }
      if (textToCheck.length > MAX_INPUT_CHARS) {
        setNotice({ kind: "error", errorKind: "validation" });
        return;
      }

      const targetLang = langOverride ?? language;
      const reqId = ++requestIdRef.current;
      const detectedType = detectInputType(trimmed);
      setNotice(null);
      setPhase("loading");
      setCheckedInput(textToCheck);
      setCheckedType(detectedType);

      try {
        const res = await analyzeInput({
          raw_input: textToCheck,
          input_type: detectedType,
          language: targetLang,
          use_ai: targetLang !== "en" && useAi,
        });
        if (reqId !== requestIdRef.current) return;
        setResult(res);
        setPhase("result");
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        const kind: AppErrorKind = err instanceof ApiError ? err.kind : "offline";
        setResult(null);
        setPhase("idle");
        setNotice({ kind: "error", errorKind: kind });
      }
    },
    [cancelActiveOcr, language, useAi],
  );

  const handleLanguageChange = useCallback(
    (nextLang: Language) => {
      if (nextLang === language) return;
      setLanguage(nextLang);
      if (view === "check" && (phase === "result" || phase === "loading") && checkedInput.trim()) {
        void runCheck(checkedInput, nextLang);
      }
    },
    [language, view, phase, checkedInput, runCheck],
  );

  const handleImageBlob = useCallback(
    async (blob: Blob | File) => {
      cancelActiveOcr();
      const jobId = ocrJobIdRef.current;
      requestIdRef.current += 1;

      setResult(null);
      setCheckedInput("");
      setNotice(null);
      setPhase("idle");
      setOcrProgress(null);

      const validation = validateImageFile(blob);
      if (!validation.ok) {
        setNotice({
          kind:
            validation.reason === "too_large"
              ? "ocr_too_large"
              : "ocr_invalid_file",
        });
        return;
      }

      const decoded = await decodeQrFromBlob(blob);
      if (jobId !== ocrJobIdRef.current) return;

      if (decoded) {
        setRawInput(decoded);
        setNotice({
          kind: decoded.length > MAX_INPUT_CHARS ? "qr_too_long" : "qr_decoded",
        });
        focusTextareaSoon();
        return;
      }

      const controller = new AbortController();
      ocrAbortRef.current = controller;
      setOcrReading(true);
      setOcrProgress({ status: "loading engine", progress: 0 });

      try {
        const res = await extractTextFromImage(blob, {
          language,
          signal: controller.signal,
          onProgress: (p) => {
            if (jobId !== ocrJobIdRef.current || controller.signal.aborted) {
              return;
            }
            setOcrProgress(p);
          },
        });

        if (jobId !== ocrJobIdRef.current || controller.signal.aborted) {
          return;
        }
        if (ocrAbortRef.current === controller) {
          ocrAbortRef.current = null;
        }
        setOcrReading(false);
        setOcrProgress(null);

        if (res.ok) {
          setRawInput(res.text);
          if (res.text.length > MAX_INPUT_CHARS) {
            setNotice({ kind: "ocr_too_long" });
          } else {
            setNotice({
              kind: "ocr_review",
              confidence: res.confidence,
              elapsedMs: res.elapsedMs,
            });
          }
          focusTextareaSoon();
          return;
        }

        switch (res.reason) {
          case "cancelled":
            setNotice({ kind: "ocr_cancelled" });
            break;
          case "empty":
            setNotice({ kind: "ocr_empty" });
            break;
          case "low_confidence":
            setNotice({ kind: "ocr_low_confidence" });
            break;
          case "invalid_file":
            setNotice({ kind: "ocr_invalid_file" });
            break;
          case "too_large":
            setNotice({ kind: "ocr_too_large" });
            break;
          case "failed":
          default:
            setNotice({ kind: "ocr_failed" });
            break;
        }
      } catch {
        if (jobId !== ocrJobIdRef.current || controller.signal.aborted) {
          return;
        }
        if (ocrAbortRef.current === controller) {
          ocrAbortRef.current = null;
        }
        setOcrReading(false);
        setOcrProgress(null);
        setNotice({ kind: "ocr_failed" });
      }
    },
    [cancelActiveOcr, focusTextareaSoon, language],
  );

  const handleCancelOcr = useCallback(() => {
    cancelActiveOcr();
    setNotice({ kind: "ocr_cancelled" });
    focusTextareaSoon();
  }, [cancelActiveOcr, focusTextareaSoon]);

  const handleCameraDecoded = useCallback(
    (decoded: string) => {
      cancelActiveOcr();
      requestIdRef.current += 1;
      setCameraOpen(false);
      setResult(null);
      setCheckedInput("");
      setPhase("idle");
      setRawInput(decoded);
      setNotice({
        kind: decoded.length > MAX_INPUT_CHARS ? "qr_too_long" : "qr_decoded",
      });
      focusTextareaSoon();
    },
    [cancelActiveOcr, focusTextareaSoon],
  );

  const handleCameraClose = useCallback(() => {
    setCameraOpen(false);
  }, []);

  const handleCameraUploadInstead = useCallback(() => {
    setCameraOpen(false);
    fileInputRef.current?.click();
  }, []);

  function handleReset() {
    cancelActiveOcr();
    requestIdRef.current += 1;
    setPhase("idle");
    setResult(null);
    setRawInput("");
    setNotice(null);
    focusTextareaSoon();
  }

  function handleNavigate(next: "check" | "history") {
    cancelActiveOcr();
    requestIdRef.current += 1;
    setView(next);
    if (phase === "loading") {
      setPhase("idle");
    }
  }

  function handleExampleClick(sample: SampleItem) {
    cancelActiveOcr();
    setRawInput(sample.raw_input);
    setNotice(null);
    setView("check");
    void runCheck(sample.raw_input);
  }

  function renderNotice() {
    if (!notice) return null;

    if (notice.kind === "qr_decoded") {
      return (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 p-3 rounded-[6px] border border-[#c9cbe0] bg-[#f3f2fd] text-[15px] text-[var(--navy)]"
        >
          <CheckCircleIcon width={18} height={18} className="text-[var(--blue)] shrink-0 mt-0.5" />
          <span>{t.qrDecodedNote}</span>
        </div>
      );
    }

    if (notice.kind === "ocr_review") {
      const seconds = (notice.elapsedMs / 1000).toFixed(1);
      return (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 p-3 rounded-[6px] border border-[#c9cbe0] bg-[#f3f2fd] text-[15px] text-[var(--navy)]"
        >
          <CheckCircleIcon width={18} height={18} className="text-[var(--blue)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="m-0">{t.ocrReviewNote}</p>
            <p className="m-0 text-[14px] text-[var(--muted)] tabular-nums">
              {t.ocrConfidenceMeta(notice.confidence, seconds)}
            </p>
            {t.ocrUnreviewedNote && (
              <p className="m-0 text-[14px] text-[var(--muted)]">{t.ocrUnreviewedNote}</p>
            )}
          </div>
        </div>
      );
    }

    if (notice.kind === "ocr_cancelled") {
      return (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 p-3 rounded-[6px] border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--ink)]"
        >
          <InfoIcon width={18} height={18} className="text-[var(--navy)] shrink-0 mt-0.5" />
          <span>{t.ocrCancelledNote}</span>
        </div>
      );
    }

    if (notice.kind === "empty") {
      return (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-[6px] border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--ink)]"
        >
          <InfoIcon width={18} height={18} className="text-[var(--navy)] shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold text-[var(--navy)]">{t.emptyInputTitle}. </strong>
            <span>{t.emptyInputBody}</span>
          </div>
        </div>
      );
    }

    if (
      notice.kind === "qr_unreadable" ||
      notice.kind === "qr_too_long" ||
      notice.kind === "ocr_too_long" ||
      notice.kind === "ocr_empty" ||
      notice.kind === "ocr_low_confidence"
    ) {
      const warnCopy: Record<
        "qr_unreadable" | "qr_too_long" | "ocr_too_long" | "ocr_empty" | "ocr_low_confidence",
        { title: string; body: string }
      > = {
        qr_unreadable: { title: t.qrUnreadableTitle, body: t.qrUnreadableBody },
        qr_too_long: { title: t.qrTooLongTitle, body: t.qrTooLongBody },
        ocr_too_long: { title: t.ocrTooLongTitle, body: t.ocrTooLongBody },
        ocr_empty: { title: t.ocrEmptyTitle, body: t.ocrEmptyBody },
        ocr_low_confidence: {
          title: t.ocrLowConfidenceTitle,
          body: t.ocrLowConfidenceBody,
        },
      };
      const copy = warnCopy[notice.kind];
      return (
        <div
          role="alert"
          className="surface-card !p-4 space-y-2 border-[#f0d38b] bg-[var(--warn-bg)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangleIcon width={20} height={20} className="text-[var(--warn)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="h3-title !text-[var(--warn)]">{copy.title}</h2>
              <p className="text-[16px] text-[var(--ink)] m-0">{copy.body}</p>
            </div>
          </div>
        </div>
      );
    }

    if (
      notice.kind === "ocr_invalid_file" ||
      notice.kind === "ocr_too_large" ||
      notice.kind === "ocr_failed"
    ) {
      const alertCopy: Record<
        "ocr_invalid_file" | "ocr_too_large" | "ocr_failed",
        { title: string; body: string }
      > = {
        ocr_invalid_file: { title: t.ocrInvalidFileTitle, body: t.ocrInvalidFileBody },
        ocr_too_large: { title: t.ocrTooLargeTitle, body: t.ocrTooLargeBody },
        ocr_failed: { title: t.ocrFailedTitle, body: t.ocrFailedBody },
      };
      const copy = alertCopy[notice.kind];
      return (
        <div
          role="alert"
          className="surface-card !p-4 space-y-2 border-[#f5c2ce] bg-[var(--high-bg)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertOctagonIcon width={20} height={20} className="text-[var(--high)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="h3-title !text-[var(--high)]">{copy.title}</h2>
              <p className="text-[16px] text-[var(--ink)] m-0">{copy.body}</p>
            </div>
          </div>
        </div>
      );
    }

    const errorMeta: Record<AppErrorKind, { title: string; body: string; showSteps: boolean }> = {
      offline: {
        title: t.errorOfflineTitle,
        body: t.errorOfflineBody,
        showSteps: true,
      },
      rate_limited: {
        title: t.errorRateLimitTitle,
        body: t.errorRateLimitBody,
        showSteps: true,
      },
      validation: {
        title: t.errorValidationTitle,
        body: t.errorValidationBody,
        showSteps: false,
      },
      server: {
        title: t.errorServerTitle,
        body: t.errorServerBody,
        showSteps: true,
      },
      phone_only: {
        title: t.phoneOnlyTitle,
        body: t.phoneOnlyBody,
        showSteps: false,
      },
    };
    const meta = errorMeta[notice.errorKind];
    const bodyContent =
      notice.errorKind === "phone_only" && meta.body.includes("sancharsaathi.gov.in") ? (
        <>
          {meta.body.split("sancharsaathi.gov.in").map((part, idx, arr) => (
            <span key={idx}>
              {part}
              {idx < arr.length - 1 && (
                <a
                  href="https://sancharsaathi.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring text-[var(--blue)] underline underline-offset-4 font-medium hover:text-[var(--navy)]"
                >
                  sancharsaathi.gov.in
                </a>
              )}
            </span>
          ))}
        </>
      ) : (
        meta.body
      );

    return (
      <div
        role="alert"
        className="surface-card !p-4 space-y-3 border-[#f5c2ce] bg-[var(--high-bg)]"
      >
        <div className="flex items-start gap-2.5">
          <AlertOctagonIcon width={20} height={20} className="text-[var(--high)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="h3-title !text-[var(--high)]">{meta.title}</h2>
            <p className="text-[16px] text-[var(--ink)] m-0">{bodyContent}</p>
          </div>
        </div>

        {meta.showSteps && (
          <ul className="list-disc m-0 pl-5 space-y-1.5 text-[15px] text-[var(--ink)]">
            {t.generalSafetySteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
        )}

        {(notice.errorKind === "offline" || notice.errorKind === "server") && (
          <button
            type="button"
            onClick={() => void runCheck(rawInput)}
            className="btn-base btn-secondary !min-h-[48px]"
          >
            {t.retryCheck}
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <Header
        language={language}
        onLanguageChange={handleLanguageChange}
        activeView={view}
        onNavigate={handleNavigate}
      />

      <main className="page-wrap">
        {t.unreviewedNotice && (
          <p className="secondary-text mt-0 mb-6">{t.unreviewedNotice}</p>
        )}

        {view === "history" ? (
          <HistoryView language={language} onBackToCheck={() => handleNavigate("check")} />
        ) : phase === "loading" ? (
          <LoadingView language={language} />
        ) : phase === "result" && result ? (
          <ResultView
            result={result}
            rawInput={checkedInput}
            inputType={checkedType}
            language={language}
            onCheckAnother={handleReset}
          />
        ) : (
          <div className="section-stack fade-in">
            <div className="space-y-2">
              <h1 className="h1-title">{t.checkH1}</h1>
              <p className="text-[17px] text-[var(--muted)] m-0">{t.checkSubtitle}</p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runCheck(rawInput);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setDragging(false);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  void handleImageBlob(file);
                }
              }}
              className={`surface-card space-y-4 ${dragging ? "surface-card-drag" : ""}`}
            >
              <label htmlFor="scam-input" className="sr-only">
                {t.inputLabel}
              </label>

              <textarea
                ref={textareaRef}
                id="scam-input"
                value={rawInput}
                onChange={(e) => {
                  setRawInput(e.target.value);
                  if (notice) setNotice(null);
                }}
                onPaste={(e) => {
                  const items = Array.from(e.clipboardData?.items ?? []);
                  const imgItem = items.find((it) => it.type.startsWith("image/"));
                  if (imgItem) {
                    const blob = imgItem.getAsFile();
                    if (blob) {
                      e.preventDefault();
                      void handleImageBlob(blob);
                    }
                  }
                }}
                aria-invalid={isTooLong || undefined}
                aria-describedby={isTooLong ? "input-too-long-warning" : undefined}
                rows={4}
                placeholder={dragging ? t.dropHint : t.inputPlaceholder}
                className="focus-ring w-full min-h-[116px] border-0 resize-y bg-transparent text-[18px] leading-[1.55] text-[var(--ink)] placeholder:text-[var(--muted)] rounded-[4px] p-1"
              />

              {isTooLong && (
                <p
                  id="input-too-long-warning"
                  role="alert"
                  className="flex items-start gap-2 m-0 text-[14px] font-medium text-[var(--warn)]"
                >
                  <AlertTriangleIcon width={16} height={16} className="shrink-0 mt-0.5" />
                  <span className="tabular-nums">
                    {t.inputTooLongWarning(rawInput.length, MAX_INPUT_CHARS)}
                  </span>
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-[var(--muted)]">
                <span>{t.otpHint}</span>
                <span
                  className={`tabular-nums ${
                    isTooLong ? "text-[var(--warn)] font-semibold" : ""
                  }`}
                >
                  {t.charCount(rawInput.length, MAX_INPUT_CHARS)}
                </span>
              </div>

              {language !== "en" && (
                <label className="flex items-center gap-2.5 min-h-[48px] text-[15px] text-[var(--ink)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={useAi}
                    onChange={(e) => setUseAi(e.target.checked)}
                    className="w-5 h-5 accent-[var(--blue)] cursor-pointer"
                  />
                  <span>{t.useAiLabel}</span>
                </label>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleImageBlob(file);
                  }
                  e.target.value = "";
                }}
              />

              <div className="pt-2 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-base btn-secondary !px-4 !text-[15px] w-full sm:w-auto"
                  >
                    <UploadIcon width={18} height={18} />
                    <span>{t.uploadQr}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      cancelActiveOcr();
                      setCameraOpen(true);
                    }}
                    className="btn-base btn-secondary !px-4 !text-[15px] w-full sm:w-auto"
                  >
                    <CameraIcon width={18} height={18} />
                    <span>{t.scanCamera}</span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isTooLong}
                  className="btn-base btn-primary w-full sm:w-auto"
                >
                  {t.checkNow}
                </button>
              </div>
            </form>

            {ocrReading && (
              <OcrStatus
                progress={ocrProgress}
                language={language}
                onCancel={handleCancelOcr}
              />
            )}

            {renderNotice()}

            {samples.length > 0 && (
              <section aria-label={t.examplesHeading} className="space-y-2">
                <p className="secondary-text m-0">{t.examplesHeading}</p>
                <div className="flex flex-wrap gap-x-5 gap-y-1">
                  {samples.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleExampleClick(sample)}
                      className="focus-ring min-h-[48px] inline-flex items-center bg-transparent border-0 p-0 text-[15px] font-medium text-[var(--blue)] underline underline-offset-4 cursor-pointer hover:text-[var(--navy)]"
                    >
                      {sample.title}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <Helpline language={language} />

      {cameraOpen && (
        <CameraModal
          language={language}
          onDecoded={handleCameraDecoded}
          onClose={handleCameraClose}
          onUploadInstead={handleCameraUploadInstead}
        />
      )}
    </>
  );
}
