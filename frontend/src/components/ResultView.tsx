"use client";

import type { AnalyzeResponse, InputType, Language, Severity, VerdictKey } from "@/lib/types";
import {
  buildFlagNumberMap,
  classifyVerdict,
  hasHighlightMatches,
  hasRealWarningFlags,
  hasUnverifiedDomain,
  isUnverifiedDomainFlag,
} from "@/lib/input";
import { getFlagCopy, MESSAGES } from "@/lib/i18n";
import {
  AlertOctagonIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  InfoIcon,
  PhoneIcon,
} from "./Icons";
import { HighlightedInput } from "./HighlightedInput";
import { VerdictMeter } from "./VerdictMeter";

interface ResultViewProps {
  result: AnalyzeResponse;
  rawInput: string;
  inputType: InputType;
  language: Language;
  onCheckAnother: () => void;
}

const PANEL_STYLE: Record<VerdictKey, { bg: string; border: string; badgeClass: string }> = {
  low: {
    bg: "var(--low-bg)",
    border: "#b8dfc8",
    badgeClass: "status-badge status-low",
  },
  caution: {
    bg: "var(--warn-bg)",
    border: "#f0d38b",
    badgeClass: "status-badge status-caution",
  },
  high: {
    bg: "var(--high-bg)",
    border: "#f5c2ce",
    badgeClass: "status-badge status-high",
  },
};

const UNVERIFIED_PANEL_STYLE = {
  bg: "var(--unverified-bg)",
  border: "var(--unverified-border)",
  badgeClass: "status-badge status-unverified",
};

const CONTRADICTORY_LOW_SUMMARY_RE =
  /no (?:known )?warning|no suspicious|didn't spot|did not spot|कोई (?:ज्ञात )?चेतावनी नहीं|କୌଣସି (?:ଜଣାଶୁଣା )?ସତର୍କତା.*ନାହିଁ/i;

function StatusIcon({
  verdictKey,
  isUnverified,
}: {
  verdictKey: VerdictKey;
  isUnverified?: boolean;
}) {
  if (isUnverified) return <InfoIcon width={18} height={18} />;
  if (verdictKey === "high") return <AlertOctagonIcon width={18} height={18} />;
  if (verdictKey === "caution") return <AlertTriangleIcon width={18} height={18} />;
  return <CheckCircleIcon width={18} height={18} />;
}

function warningNumberBg(severity: Severity): string {
  if (severity === "HIGH") return "var(--high)";
  if (severity === "MEDIUM") return "var(--warn)";
  return "#475569";
}

export function ResultView({
  result,
  rawInput,
  inputType,
  language,
  onCheckAnother,
}: ResultViewProps) {
  const t = MESSAGES[language];
  const verdictKey = classifyVerdict(result.risk_score, result.verdict);
  const isUnverified = hasUnverifiedDomain(result.flags);
  const unverifiedFlag = result.flags.find((f) => isUnverifiedDomainFlag(f.code));
  const warningFlags = result.flags.filter((f) => !isUnverifiedDomainFlag(f.code));
  const hasWarnings = hasRealWarningFlags(result.flags);
  const isNeutralLow = verdictKey === "low" && isUnverified;
  const hasMatches = hasHighlightMatches(result.flags);
  const canReviewHighlights = inputType === "upi_qr" || hasMatches;
  const flagNumberMap = buildFlagNumberMap(result.flags);
  const style = isNeutralLow ? UNVERIFIED_PANEL_STYLE : PANEL_STYLE[verdictKey];
  const verdictLabel = isNeutralLow
    ? hasWarnings
      ? t.unverifiedWithWeakLabel
      : t.unverifiedLabel
    : verdictKey === "low" && hasWarnings
      ? t.lowWithFlagsLabel
      : t.statusLabel[verdictKey];
  const verdictHeadline = isNeutralLow
    ? hasWarnings
      ? t.unverifiedWithWeakHeadline
      : t.unverifiedHeadline
    : verdictKey === "low" && hasWarnings
      ? t.lowWithFlagsHeadline
      : t.verdictHeadline[verdictKey];

  const allNextSteps = result.explanation.next_steps;
  const doNotList = result.explanation.do_not_do;

  // Replace backend's embedded English flag titles inside explanation.summary
  // when rendering offline HI/OR templates so no stray English leaks into the summary.
  function localizeSummary(): string {
    if (isNeutralLow && !hasWarnings) {
      return t.unverifiedSummary;
    }
    const rawSummary = result.explanation.summary.trim();
    if (verdictKey === "low" && hasWarnings) {
      const fallback = isNeutralLow ? t.unverifiedWithWeakSummary : t.lowWithFlagsSummary;
      if (!rawSummary || CONTRADICTORY_LOW_SUMMARY_RE.test(rawSummary)) {
        return fallback;
      }
      if (
        language !== "en" &&
        (result.explanation.source === "template" ||
          result.explanation.source === "template_fallback")
      ) {
        return fallback;
      }
      return rawSummary;
    }
    if (!rawSummary) return t.verdictSentence[verdictKey];
    if (
      language === "en" ||
      (result.explanation.source !== "template" &&
        result.explanation.source !== "template_fallback")
    ) {
      return rawSummary;
    }
    const prefix = t.summaryFlagPrefix;
    const idx = rawSummary.indexOf(prefix);
    const base = (idx === -1 ? rawSummary : rawSummary.slice(0, idx)).trim();
    if (result.flags.length === 0 || verdictKey === "low") {
      return base;
    }
    const localizedTitles = result.flags
      .slice(0, 3)
      .map((f) => getFlagCopy(language, f.code, f.title).title)
      .join("; ");
    const ending = language === "hi" || language === "or" ? "।" : ".";
    return `${base} ${prefix} ${localizedTitles}${ending}`;
  }

  const verdictSummary = localizeSummary();

  function scrollToChecked() {
    const el = document.getElementById("checked-heading");
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    el.focus({ preventScroll: true });
  }

  return (
    <article
      className="section-stack fade-in"
      aria-labelledby="verdict-headline"
    >
      <div className="sr-only" role="status" aria-live="polite">
        {`${verdictLabel}. ${t.scoreAriaLabel(result.risk_score)}. ${verdictHeadline}`}
      </div>
      {/* 1. Tinted verdict panel */}
      <section
        className="surface-card text-center space-y-4"
        style={{ backgroundColor: style.bg, borderColor: style.border }}
      >
        <VerdictMeter
          score={result.risk_score}
          verdictKey={verdictKey}
          ariaLabel={t.scoreAriaLabel(result.risk_score)}
          outOfLabel={t.scoreOutOf}
          resetKey={result.scan_id}
          strokeColor={isNeutralLow ? "#475569" : undefined}
        />

        <div>
          <span className={style.badgeClass}>
            <StatusIcon verdictKey={verdictKey} isUnverified={isNeutralLow} />
            <span>{verdictLabel}</span>
          </span>
        </div>

        <h1 id="verdict-headline" className="h1-title">
          {verdictHeadline}
        </h1>

        <p className="text-[17px] leading-relaxed text-[var(--ink)] max-w-[54ch] mx-auto m-0">
          {verdictSummary}
        </p>
      </section>

      {/* 2. What to do next */}
      <section className="surface-card space-y-5" aria-labelledby="next-steps-heading">
        <h2 id="next-steps-heading" className="h2-title">
          {t.nextStepsHeading}
        </h2>

        <ol className="list-none p-0 m-0 space-y-4">
          {allNextSteps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-3.5 text-[18px] leading-relaxed text-[var(--ink)]">
              <span
                aria-hidden="true"
                className="inline-flex items-center justify-center w-8 h-8 rounded-[6px] bg-[var(--navy)] text-white text-[15px] font-bold shrink-0 mt-0.5 tabular-nums"
              >
                {idx + 1}
              </span>
              <span className="min-w-0 break-words">{step}</span>
            </li>
          ))}
        </ol>

        {verdictKey === "high" ? (
          <div className="pt-1">
            <a href="tel:1930" className="btn-base btn-emergency w-full sm:w-auto">
              <PhoneIcon width={18} height={18} className="shrink-0" />
              <span>{t.nextStepsPrimary.high}</span>
            </a>
          </div>
        ) : canReviewHighlights ? (
          <div className="pt-1">
            <button
              type="button"
              onClick={scrollToChecked}
              className="btn-base btn-primary w-full sm:w-auto"
            >
              {t.readCheckedAction}
            </button>
          </div>
        ) : null}
      </section>

      {/* 3. What you checked */}
      <section className="space-y-4" aria-labelledby="checked-heading">
        <h2
          id="checked-heading"
          tabIndex={-1}
          className="h2-title focus-ring rounded-[4px] scroll-mt-5"
        >
          {t.whatYouCheckedHeading}
        </h2>
        <HighlightedInput
          rawInput={rawInput}
          inputType={inputType}
          flags={result.flags}
          language={language}
        />
      </section>

      {/* 4. Why this is risky (hidden when there are no warning flags) */}
      {warningFlags.length > 0 && (
        <section className="space-y-4" aria-labelledby="risky-heading">
          <h2 id="risky-heading" className="h2-title">
            {t.whyRiskyHeading}
          </h2>

          <ol className="list-none p-0 m-0 rounded-[8px] border border-[var(--line)] bg-[var(--card)] divide-y divide-[var(--line)]">
            {warningFlags.map((flag, idx) => {
              const num = hasMatches ? (flagNumberMap.get(flag.code) ?? idx + 1) : idx + 1;
              const copy = getFlagCopy(language, flag.code, flag.title);
              return (
                <li
                  key={flag.code}
                  className="p-4 sm:p-5 flex items-start gap-4"
                >
                  <span
                    className="inline-flex items-center justify-center w-8 h-8 rounded-[6px] text-white text-[15px] font-bold shrink-0 mt-0.5 tabular-nums"
                    style={{ backgroundColor: warningNumberBg(flag.severity) }}
                    aria-hidden="true"
                  >
                    {num}
                  </span>
                  <div className="min-w-0 space-y-1.5">
                    <h3 className="h3-title break-words">
                      <span className="sr-only">{num}. </span>
                      {copy.title}
                    </h3>
                    <p className="text-[17px] leading-relaxed text-[var(--ink)] m-0 break-words">
                      {copy.detail}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Calm neutral info card when domain is not on the verified list */}
      {isUnverified && unverifiedFlag && (
        <section className="space-y-3" aria-labelledby="unverified-info-heading">
          <h2 id="unverified-info-heading" className="h2-title">
            {t.unverifiedInfoHeading}
          </h2>
          <div
            className="surface-card !p-4 flex items-start gap-3"
            style={{
              backgroundColor: "var(--unverified-bg)",
              borderColor: "var(--unverified-border)",
            }}
          >
            <InfoIcon
              width={20}
              height={20}
              className="text-[var(--unverified)] shrink-0 mt-0.5"
            />
            <div className="min-w-0 space-y-1">
              <h3 className="h3-title">
                {getFlagCopy(language, unverifiedFlag.code, unverifiedFlag.title).title}
              </h3>
              <p className="text-[16px] text-[var(--ink)] m-0">
                {getFlagCopy(language, unverifiedFlag.code, unverifiedFlag.title).detail}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 5. Do not list (summary sits in verdict panel, next_steps in What to do next) */}
      <section className="space-y-3" aria-labelledby="do-not-heading">
        <h2 id="do-not-heading" className="h2-title">
          {t.doNotHeading}
        </h2>
        <ul
          className="list-disc m-0 pl-9 pr-4 py-4 space-y-2.5 text-[17px] leading-relaxed text-[var(--ink)] border-l-4 bg-[var(--card)] rounded-r-[8px]"
          style={{
            borderLeftColor:
              verdictKey === "high"
                ? "var(--high)"
                : verdictKey === "caution"
                  ? "var(--warn)"
                  : "var(--line)",
          }}
        >
          {doNotList.map((item, idx) => (
            <li key={idx} className="break-words">{item}</li>
          ))}
        </ul>
      </section>

      {/* 6. Collapsed technical details */}
      <section>
        <details className="border-t border-b border-[var(--line)] py-3">
          <summary className="focus-ring list-none flex items-center justify-between gap-2 min-h-[48px] cursor-pointer font-semibold text-[16px] text-[var(--navy)] rounded-[6px] px-1">
            <span>{t.techDetailsToggle}</span>
            <ChevronDownIcon
              width={18}
              height={18}
              className="summary-chevron text-[var(--muted)] shrink-0"
            />
          </summary>
          <div className="pt-3 pb-2 space-y-4 secondary-text">
            <dl className="grid grid-cols-1 sm:grid-cols-[minmax(160px,auto)_1fr] gap-x-6 gap-y-2 m-0">
              <dt className="min-w-0 break-words font-medium text-[var(--muted)]">
                {t.techScanId}
              </dt>
              <dd className="min-w-0 break-words m-0 text-[var(--ink)] tabular-nums">
                #{result.scan_id}
              </dd>
              <dt className="min-w-0 break-words font-medium text-[var(--muted)]">
                {t.techInputType}
              </dt>
              <dd className="min-w-0 break-words m-0 text-[var(--ink)]">
                {t.inputTypeLabel[inputType]}
              </dd>
              <dt className="min-w-0 break-words font-medium text-[var(--muted)]">
                {t.techSource}
              </dt>
              <dd className="min-w-0 break-words m-0 text-[var(--ink)]">
                {t.sourceLabel[result.explanation.source]}
              </dd>
              <dt className="min-w-0 break-words font-medium text-[var(--muted)]">
                {t.techLatency}
              </dt>
              <dd className="min-w-0 break-words m-0 text-[var(--ink)] tabular-nums">
                {result.latency_ms.toFixed(1)} ms
              </dd>
            </dl>

            {result.flags.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead>
                    <tr className="border-b border-[var(--line)] text-[var(--muted)]">
                      <th className="py-2 pr-3 font-semibold">{t.techFlagCode}</th>
                      <th className="py-2 font-semibold">{t.techWeight}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.flags.map((flag) => (
                      <tr key={flag.code} className="border-b border-[var(--line)] last:border-b-0">
                        <td className="py-2 pr-3 text-[var(--ink)] break-all">{flag.code}</td>
                        <td className="py-2 text-[var(--ink)] tabular-nums">+{flag.weight}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </details>
      </section>

      {/* 7. Check another */}
      <div className="pt-1">
        <button
          type="button"
          onClick={onCheckAnother}
          className="btn-base btn-secondary w-full sm:w-auto"
        >
          {t.checkAnother}
        </button>
      </div>
    </article>
  );
}
