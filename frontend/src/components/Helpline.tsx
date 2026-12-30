"use client";

import { useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/types";
import { MESSAGES } from "@/lib/i18n";
import { CloseIcon, CopyIcon, ExternalLinkIcon, PhoneIcon } from "./Icons";

interface HelplineProps {
  language: Language;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Helpline({ language }: HelplineProps) {
  const t = MESSAGES[language];
  const [open, setOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function scheduleCopyReset() {
    if (copyTimerRef.current !== null) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopyStatus("idle");
      copyTimerRef.current = null;
    }, 2000);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText("1930");
      setCopyStatus("copied");
      scheduleCopyReset();
    } catch {
      setCopyStatus("failed");
      scheduleCopyReset();
    }
  }

  function closeModal() {
    setOpen(false);
    setCopyStatus("idle");
    triggerRef.current?.focus();
  }

  const copyLabel =
    copyStatus === "copied"
      ? t.helplineCopied
      : copyStatus === "failed"
        ? t.helplineCopyFailed
        : t.helplineCopy;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="btn-base btn-emergency desktop-helpline-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <PhoneIcon width={18} height={18} />
        <span>{t.helplineButton}</span>
      </button>

      <div className="mobile-helpline-bar">
        <a href="tel:1930" className="btn-base btn-emergency w-full">
          <PhoneIcon width={18} height={18} />
          <span>{t.helplineCallMobile}</span>
        </a>
      </div>

      {open && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="helpline-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14163A]/45"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="surface-card fade-in w-full max-w-[440px] flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3">
              <h2 id="helpline-dialog-title" className="h2-title">
                {t.helplineTitle}
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={closeModal}
                aria-label={t.helplineClose}
                className="focus-ring inline-flex items-center justify-center min-w-[48px] min-h-[48px] -mt-2 -mr-2 rounded-[6px] border-0 bg-transparent text-[var(--navy)] cursor-pointer hover:bg-[#f1f1f8]"
              >
                <CloseIcon width={20} height={20} />
              </button>
            </div>

            <p className="text-[16px] leading-relaxed text-[var(--ink)] m-0">{t.helplineBody}</p>

            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-[8px] border border-[var(--line)] bg-[var(--bg)]">
              <span className="text-[32px] font-bold tabular-nums text-[var(--high)] leading-none">
                1930
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="btn-base btn-secondary !min-h-[48px] !px-4 !text-[15px]"
              >
                <CopyIcon width={16} height={16} className="shrink-0" />
                <span>{copyLabel}</span>
              </button>
              <span className="sr-only" role="status" aria-live="polite">
                {copyStatus === "copied"
                  ? t.helplineCopied
                  : copyStatus === "failed"
                    ? t.helplineCopyFailed
                    : ""}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <a
                href="https://cybercrime.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex items-center justify-between gap-2 min-h-[48px] px-3 rounded-[6px] border border-[var(--line)] text-[var(--blue)] underline underline-offset-4 font-semibold text-[15px] hover:bg-[#f1f1f8]"
              >
                <span>{t.helplinePortalLabel}</span>
                <ExternalLinkIcon width={16} height={16} className="shrink-0" />
              </a>
              <a
                href="https://sancharsaathi.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex items-center justify-between gap-2 min-h-[48px] px-3 rounded-[6px] border border-[var(--line)] text-[var(--blue)] underline underline-offset-4 font-semibold text-[15px] hover:bg-[#f1f1f8]"
              >
                <span>{t.helplineChakshuLabel}</span>
                <ExternalLinkIcon width={16} height={16} className="shrink-0" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
