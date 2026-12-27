"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/lib/types";
import { MESSAGES } from "@/lib/i18n";
import { CheckCircleIcon } from "./Icons";

interface LoadingViewProps {
  language: Language;
}

export function LoadingView({ language }: LoadingViewProps) {
  const t = MESSAGES[language];
  const [step, setStep] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setStep(1), 120);
    const t2 = setTimeout(() => setStep(2), 380);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <div
      className="section-stack fade-in"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      {/* 1. Verdict skeleton */}
      <div className="surface-card space-y-5">
        <div className="w-[220px] h-[112px] mx-auto sk-bar" />
        <div className="w-40 h-7 mx-auto sk-bar" />
        <div className="w-3/4 h-9 mx-auto sk-bar" />
        <p className="secondary-text text-center m-0">{t.loadingTitle}</p>
        <ol className="list-none p-0 m-0 max-w-[420px] mx-auto space-y-2.5">
          {t.loadingSteps.map((label, idx) => {
            const done = idx < step;
            const active = idx === step;
            return (
              <li
                key={label}
                className="flex items-center gap-3 text-[15px]"
                style={{
                  color: done || active ? "var(--navy)" : "var(--muted)",
                  fontWeight: active ? 600 : 400,
                }}
              >
                {done ? (
                  <CheckCircleIcon width={18} height={18} className="text-[var(--low)] shrink-0" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="inline-block w-[18px] h-[18px] rounded-[4px] border shrink-0"
                    style={{
                      borderColor: active ? "var(--blue)" : "var(--line)",
                      backgroundColor: active ? "#f3f2fd" : "transparent",
                    }}
                  />
                )}
                <span>{label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* 2. Action skeleton */}
      <div className="surface-card space-y-3">
        <div className="w-44 h-6 sk-bar" />
        <div className="w-full h-5 sk-bar" />
        <div className="w-5/6 h-5 sk-bar" />
        <div className="w-4/6 h-5 sk-bar" />
        <div className="w-56 h-[52px] sk-bar mt-2" />
      </div>

      {/* 3. Input highlight skeleton */}
      <div className="space-y-3">
        <div className="w-40 h-6 sk-bar" />
        <div className="w-full h-24 sk-bar" />
      </div>
    </div>
  );
}
