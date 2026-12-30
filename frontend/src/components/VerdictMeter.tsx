"use client";

import type { CSSProperties } from "react";
import type { VerdictKey } from "@/lib/types";
import CountUp from "./CountUp";

interface VerdictMeterProps {
  score: number;
  verdictKey: VerdictKey;
  ariaLabel: string;
  outOfLabel: string;
  resetKey?: string | number;
  strokeColor?: string;
}

const STROKE_COLOR: Record<VerdictKey, string> = {
  low: "#067647",
  caution: "#92400e",
  high: "#be123c",
};

export function VerdictMeter({
  score,
  verdictKey,
  ariaLabel,
  outOfLabel,
  resetKey = "",
  strokeColor,
}: VerdictMeterProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const color = strokeColor ?? STROKE_COLOR[verdictKey];

  return (
    <div className="gauge-wrap" role="img" aria-label={ariaLabel}>
      <svg
        width="220"
        height="124"
        viewBox="0 0 220 124"
        fill="none"
        strokeWidth="16"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M16 112a94 94 0 0 1 188 0" stroke="#E4E4F0" />
        {clamped > 0 && (
          <path
            key={`${resetKey}-${clamped}-${verdictKey}`}
            className="gauge-arc"
            style={{ "--score-v": clamped } as CSSProperties}
            pathLength={100}
            d="M16 112a94 94 0 0 1 188 0"
            stroke={color}
          />
        )}
      </svg>
      <div className="gauge-score" aria-hidden="true">
        <CountUp
          key={`${resetKey}-${clamped}-${verdictKey}`}
          from={0}
          to={clamped}
          duration={0.8}
          easing="easeOut"
          mode="count"
          trigger="load"
        />
        <span className="block text-[14px] font-medium text-[var(--muted)] mt-1">
          {outOfLabel}
        </span>
      </div>
    </div>
  );
}
