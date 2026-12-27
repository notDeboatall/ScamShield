"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { analyzeInput, ApiError, fetchSamples } from "@/lib/api";
import { MESSAGES } from "@/lib/i18n";
import { detectInputType, isPhoneNumberOnly } from "@/lib/input";
import { decodeQrFromBlob } from "@/lib/qr";
import type {
  AnalyzeResponse,
  AppErrorKind,
  InputType,
  Language,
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
import { ResultView } from "@/components/ResultView";

const MAX_INPUT_CHARS = 2000;

type NoticeState =
  | { kind: "empty" }
  | { kind: "qr_unreadable" }
  | { kind: "qr_decoded" }
  | { kind: "qr_too_long" }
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

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const requestIdRef = useRef(0);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t = MESSAGES[language];

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    return () => {
      if (focusTimerRef.current !== null) {
        clearTimeout(focusTimerRef.current);
      }
    };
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
    [language, useAi],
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

  const handleQrBlob = useCallback(async (blob: Blob) => {
    const decoded = await decodeQrFromBlob(blob);
    if (!decoded) {
      setNotice({ kind: "qr_unreadable" });
      return;
    }
    if (decoded.length > MAX_INPUT_CHARS) {
      setNotice({ kind: "qr_too_long" });
      return;
    }
    setRawInput(decoded);
    setNotice({ kind: "qr_decoded" });
    textareaRef.current?.focus();
  }, []);

  const handleCameraDecoded = useCallback((decoded: string) => {
    setCameraOpen(false);
    if (decoded.length > MAX_INPUT_CHARS) {
      setNotice({ kind: "qr_too_long" });
      return;
    }
    setRawInput(decoded);
    setNotice({ kind: "qr_decoded" });
    textareaRef.current?.focus();
  }, []);

  const handleCameraClose = useCallback(() => {
    setCameraOpen(false);
  }, []);

  const handleCameraUploadInstead = useCallback(() => {
    setCameraOpen(false);
    fileInputRef.current?.click();
  }, []);

  function handleReset() {
    requestIdRef.current += 1;
    setPhase("idle");
    setResult(null);
    setRawInput("");
    setNotice(null);
    if (focusTimerRef.current !== null) {
      clearTimeout(focusTimerRef.current);
    }
    focusTimerRef.current = setTimeout(() => {
      focusTimerRef.current = null;
      textareaRef.current?.focus();
    }, 0);
  }

  function handleNavigate(next: "check" | "history") {
    requestIdRef.current += 1;
    setView(next);
    if (phase === "loading") {
      setPhase("idle");
    }
  }

  function handleExampleClick(sample: SampleItem) {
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

    if (notice.kind === "qr_unreadable") {
      return (
        <div
          role="alert"
          className="surface-card !p-4 space-y-2 border-[#f0d38b] bg-[var(--warn-bg)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangleIcon width={20} height={20} className="text-[var(--warn)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="h3-title !text-[var(--warn)]">{t.qrUnreadableTitle}</h2>
              <p className="text-[16px] text-[var(--ink)] m-0">{t.qrUnreadableBody}</p>
            </div>
          </div>
        </div>
      );
    }

    if (notice.kind === "qr_too_long") {
      return (
        <div
          role="alert"
          className="surface-card !p-4 space-y-2 border-[#f0d38b] bg-[var(--warn-bg)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangleIcon width={20} height={20} className="text-[var(--warn)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="h3-title !text-[var(--warn)]">{t.qrTooLongTitle}</h2>
              <p className="text-[16px] text-[var(--ink)] m-0">{t.qrTooLongBody}</p>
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
                  void handleQrBlob(file);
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
                      void handleQrBlob(blob);
                    }
                  }
                }}
                maxLength={MAX_INPUT_CHARS}
                rows={4}
                placeholder={dragging ? t.dropHint : t.inputPlaceholder}
                className="focus-ring w-full min-h-[116px] border-0 resize-y bg-transparent text-[18px] leading-[1.55] text-[var(--ink)] placeholder:text-[var(--muted)] rounded-[4px] p-1"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-[var(--muted)]">
                <span>{t.otpHint}</span>
                <span className="tabular-nums">{t.charCount(rawInput.length, MAX_INPUT_CHARS)}</span>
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
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleQrBlob(file);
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
                    onClick={() => setCameraOpen(true)}
                    className="btn-base btn-secondary !px-4 !text-[15px] w-full sm:w-auto"
                  >
                    <CameraIcon width={18} height={18} />
                    <span>{t.scanCamera}</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="btn-base btn-primary w-full sm:w-auto"
                >
                  {t.checkNow}
                </button>
              </div>
            </form>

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
