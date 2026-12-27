"use client";

import type { Language } from "@/lib/types";
import { MESSAGES } from "@/lib/i18n";
import { ClockIcon, ShieldIcon } from "./Icons";

interface HeaderProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  activeView: "check" | "history";
  onNavigate: (view: "check" | "history") => void;
}

const LANGUAGE_OPTIONS: { value: Language; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी (Hindi)" },
  { value: "or", label: "ଓଡ଼ିଆ (Odia)" },
];

export function Header({
  language,
  onLanguageChange,
  activeView,
  onNavigate,
}: HeaderProps) {
  const t = MESSAGES[language];

  return (
    <header className="w-full bg-[var(--card)] border-b border-[var(--line)]">
      <div className="max-w-[720px] mx-auto px-4 sm:px-6 min-h-[64px] py-2 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate("check")}
          className="focus-ring inline-flex items-center gap-2 min-h-[48px] px-1 -ml-1 text-[var(--navy)] font-bold text-[18px] tracking-[-0.01em] bg-transparent border-0 cursor-pointer rounded-[6px]"
        >
          <ShieldIcon width={22} height={22} className="text-[var(--blue)] shrink-0" />
          <span>{t.appName}</span>
        </button>

        <nav aria-label={t.navAriaLabel} className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate(activeView === "history" ? "check" : "history")}
            className={`focus-ring inline-flex items-center gap-1.5 min-h-[48px] px-3 rounded-[6px] border text-[15px] font-semibold cursor-pointer transition-colors ${
              activeView === "history"
                ? "bg-[#f1f1f8] border-[#c9cbe0] text-[var(--navy)]"
                : "bg-[var(--card)] border-[var(--line)] text-[var(--navy)] hover:bg-[#f1f1f8]"
            }`}
          >
            {activeView === "history" ? (
              <ShieldIcon width={16} height={16} className="shrink-0" />
            ) : (
              <ClockIcon width={16} height={16} className="shrink-0" />
            )}
            <span>{activeView === "history" ? t.navBackToCheck : t.navHistory}</span>
          </button>

          <label className="sr-only" htmlFor="language-select">
            {t.languageLabel}
          </label>
          <select
            id="language-select"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as Language)}
            className="focus-ring min-h-[48px] pl-3 pr-2 rounded-[6px] border border-[var(--line)] bg-[var(--card)] text-[var(--navy)] text-[15px] font-medium cursor-pointer"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </nav>
      </div>
    </header>
  );
}
