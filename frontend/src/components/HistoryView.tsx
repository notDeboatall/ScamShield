"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchHistory } from "@/lib/api";
import {
  classifyVerdict,
  hasUnverifiedDomain,
  isUnverifiedDomainFlag,
} from "@/lib/input";
import { getFlagCopy, MESSAGES } from "@/lib/i18n";
import type { HistoryItem, Language, VerdictKey } from "@/lib/types";
import { AlertOctagonIcon, AlertTriangleIcon, CheckCircleIcon, InfoIcon } from "./Icons";

interface HistoryViewProps {
  language: Language;
  onBackToCheck: () => void;
}

const PAGE_SIZE = 20;

function badgeClass(v: VerdictKey): string {
  if (v === "high") return "status-badge status-high";
  if (v === "caution") return "status-badge status-caution";
  return "status-badge status-low";
}

function StatusIcon({ verdictKey }: { verdictKey: VerdictKey }) {
  if (verdictKey === "high") return <AlertOctagonIcon width={16} height={16} />;
  if (verdictKey === "caution") return <AlertTriangleIcon width={16} height={16} />;
  return <CheckCircleIcon width={16} height={16} />;
}

function formatDate(iso: string, language: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const locale = language === "hi" ? "hi-IN" : language === "or" ? "or-IN" : "en-IN";
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function HistoryView({ language, onBackToCheck }: HistoryViewProps) {
  const t = MESSAGES[language];
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadPage = useCallback(async (offset: number, append: boolean) => {
    if (append) {
      setLoadingMore(true);
      setLoadMoreError(false);
    } else {
      setLoading(true);
      setError(false);
      setLoadMoreError(false);
    }
    try {
      const page = await fetchHistory(PAGE_SIZE, offset);
      if (!mountedRef.current) return;
      setItems((prev) => (append ? [...prev, ...page] : page));
      setHasMore(page.length === PAGE_SIZE);
    } catch {
      if (!mountedRef.current) return;
      if (append) {
        setLoadMoreError(true);
      } else {
        setError(true);
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadPage(0, false);
  }, [loadPage]);

  return (
    <section className="section-stack fade-in" aria-labelledby="history-heading">
      <div className="space-y-2">
        <h1 id="history-heading" className="h1-title">
          {t.historyH1}
        </h1>
        <p className="secondary-text m-0">{t.historySubtitle}</p>
      </div>

      {loading ? (
        <div className="space-y-3" role="status" aria-busy="true">
          <span className="sr-only">{t.loadingTitle}</span>
          <div className="h-24 sk-bar" />
          <div className="h-24 sk-bar" />
          <div className="h-24 sk-bar" />
        </div>
      ) : error ? (
        <div className="surface-card space-y-4" role="alert">
          <div className="flex items-start gap-3">
            <InfoIcon width={20} height={20} className="text-[var(--high)] shrink-0 mt-1" />
            <div className="space-y-1">
              <h2 className="h3-title">{t.historyErrorTitle}</h2>
              <p className="text-[16px] text-[var(--ink)] m-0">{t.historyErrorBody}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadPage(0, false)}
            className="btn-base btn-secondary"
          >
            {t.retryCheck}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="surface-card space-y-4">
          <div className="space-y-1">
            <h2 className="h3-title">{t.historyEmptyTitle}</h2>
            <p className="text-[16px] text-[var(--ink)] m-0">{t.historyEmptyBody}</p>
          </div>
          <button type="button" onClick={onBackToCheck} className="btn-base btn-primary">
            {t.navBackToCheck}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <ul className="list-none p-0 m-0 divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
            {items.map((item) => {
              const v = classifyVerdict(item.risk_score, item.verdict);
              const isUnverified = hasUnverifiedDomain(item.flags);
              const isNeutralLow = v === "low" && isUnverified;
              const warningFlags = item.flags.filter(
                (f) => !isUnverifiedDomainFlag(f.code),
              );
              const warningCount = warningFlags.length;
              const label = isNeutralLow
                ? warningCount > 0
                  ? t.unverifiedWithWeakLabel
                  : t.unverifiedBadgeShort
                : v === "low" && warningCount > 0
                  ? t.lowWithFlagsLabel
                  : t.statusLabel[v];
              return (
                <li key={item.scan_id} className="py-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={isNeutralLow ? "status-badge status-unverified" : badgeClass(v)}>
                      {isNeutralLow ? (
                        <InfoIcon width={16} height={16} />
                      ) : (
                        <StatusIcon verdictKey={v} />
                      )}
                      <span>{label}</span>
                    </span>
                    <span className="text-[22px] font-bold tabular-nums text-[var(--navy)]">
                      {item.risk_score}
                      <span className="text-[14px] font-medium text-[var(--muted)]">
                        {" "}
                        {t.scoreOutOf}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 secondary-text">
                    <span>{t.inputTypeLabel[item.input_type]}</span>
                    <span>{t.historyFlagCount(warningCount)}</span>
                    {isUnverified && <span>{t.historyUnverifiedOnly}</span>}
                    <span>{formatDate(item.created_at, language)}</span>
                  </div>

                  {warningFlags.length > 0 && (
                    <p className="text-[15px] text-[var(--ink)] m-0">
                      {warningFlags
                        .map((f) => getFlagCopy(language, f.code, f.title).title)
                        .join(", ")}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          {loadMoreError && (
            <div className="surface-card !p-4 space-y-3" role="alert">
              <div className="flex items-start gap-3">
                <InfoIcon width={20} height={20} className="text-[var(--high)] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="h3-title">{t.historyErrorTitle}</h2>
                  <p className="text-[15px] text-[var(--ink)] m-0">{t.historyErrorBody}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadPage(items.length, true)}
                className="btn-base btn-secondary !min-h-[48px]"
              >
                {t.retryCheck}
              </button>
            </div>
          )}

          {hasMore && !loadMoreError && (
            <div>
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadPage(items.length, true)}
                className="btn-base btn-secondary"
              >
                {t.historyLoadMore}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
