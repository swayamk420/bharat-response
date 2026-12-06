"use client";

import React, { useMemo, useState } from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import type { DuplicateDecision } from "@/types/emergency";
import { GitMerge, AlertTriangle } from "lucide-react";

export function DuplicateReviewPanel() {
  const { reports, decideDuplicate } = useEmergency();
  const { t } = useLanguage();
  const [filter, setFilter] = useState<"all" | DuplicateDecision>("all");
  const [search, setSearch] = useState("");

  const candidates = useMemo(() => {
    const rows: Array<{
      reportId: string;
      reportRef: string;
      reportMessage: string;
      reportLocation: string | null;
      reportType: string | null;
      candidateId: string;
      candidateIncidentId: string;
      matchConfidence: number;
      matchingEvidence: string[];
      explanation: string;
      decision: DuplicateDecision;
      operatorId?: string | null;
      decidedAt?: string | null;
    }> = [];

    for (const r of reports) {
      for (const c of r.duplicateCandidates || []) {
        rows.push({
          reportId: r.id,
          reportRef: r.externalId || r.id,
          reportMessage: r.originalMessage,
          reportLocation: r.location,
          reportType: r.incidentType,
          candidateId: c.id,
          candidateIncidentId: c.candidateIncidentId,
          matchConfidence: c.matchConfidence,
          matchingEvidence: c.matchingEvidence || [],
          explanation: c.explanation,
          decision: c.decision,
          operatorId: c.operatorId,
          decidedAt: c.decidedAt
        });
      }
    }
    return rows.filter((item) => {
      if (filter !== "all" && item.decision !== filter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.reportMessage.toLowerCase().includes(q) ||
          item.reportRef.toLowerCase().includes(q) ||
          item.explanation.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [reports, filter, search]);

  return (
    <div className="space-y-4">
      <div className="rounded-sm border border-warning/30 bg-warning/10 p-3 text-xs text-ink flex items-center gap-2">
        <AlertTriangle size={15} className="text-warning shrink-0" />
        <span>
          {t.dupBanner}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          id="duplicate-review-search"
          name="duplicateSearch"
          aria-label={t.dupSearchPlaceholder}
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.dupSearchPlaceholder}
          className="flex-1 bg-canvas border border-hairline rounded-sm px-3 py-2 text-sm text-ink"
        />
        <select
          id="duplicate-review-filter"
          name="duplicateFilter"
          aria-label={t.dupAllDecisions}
          value={filter}
          onChange={(e) => setFilter(e.target.value as "all" | DuplicateDecision)}
          className="bg-canvas border border-hairline rounded-sm px-3 py-2 text-sm text-ink"
        >
          <option value="all">{t.dupAllDecisions}</option>
          <option value="pending">{t.dupPending}</option>
          <option value="under_review">{t.dupUnderReview}</option>
          <option value="confirmed_duplicate">{t.dupConfirmedDuplicate}</option>
          <option value="kept_separate">{t.dupKeptSeparate}</option>
          <option value="rejected_duplicate">{t.dupRejectedDuplicate}</option>
        </select>
      </div>

      {candidates.length === 0 ? (
        <div className="bg-canvas rounded-md border border-hairline p-8 text-center text-sm text-body">
          <GitMerge size={24} className="mx-auto mb-2 text-mute" />
          {t.dupEmpty}
        </div>
      ) : (
        <div className="space-y-3">
          {candidates.map((item) => (
            <div
              key={`${item.reportId}-${item.candidateId}`}
              className="bg-canvas rounded-md border border-hairline p-4 space-y-3 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="px-2 py-0.5 rounded-sm bg-canvas-soft-2 border border-hairline text-ink">
                    {item.reportRef}
                  </span>
                  <span className="text-mute">↔</span>
                  <span className="px-2 py-0.5 rounded-sm bg-canvas-soft-2 border border-hairline text-ink">
                    {item.candidateIncidentId}
                  </span>
                </div>
                <span className="text-xs font-mono text-mute">
                  {t.dupMatch}: {(item.matchConfidence * 100).toFixed(0)}% · {t.commonStatus}:{" "}
                  <strong className="text-ink uppercase">{item.decision.replace("_", " ")}</strong>
                </span>
              </div>

              <div className="bg-canvas-soft-2 border border-hairline rounded-sm p-3 text-xs space-y-1">
                <p className="text-ink italic">&ldquo;{item.reportMessage}&rdquo;</p>
                <p className="text-mute">
                  {item.reportType || t.commonUnknown} · {t.commonLocation}: {item.reportLocation || t.commonNotProvided}
                </p>
              </div>

              <div className="text-xs space-y-1">
                <p className="text-body">
                  <strong>{t.dupWhyFlagged}:</strong> {item.explanation}
                </p>
                {item.matchingEvidence.length > 0 && (
                  <p className="text-mute font-mono">
                    {t.dupEvidence}: {item.matchingEvidence.join(" | ")}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => decideDuplicate(item.reportId, item.candidateId, "confirmed_duplicate")}
                  className="px-3 py-1.5 rounded-sm text-xs font-medium bg-success/10 text-success border border-success/20 hover:bg-success/20"
                >
                  {t.dupConfirmBtn}
                </button>
                <button
                  type="button"
                  onClick={() => decideDuplicate(item.reportId, item.candidateId, "kept_separate")}
                  className="px-3 py-1.5 rounded-sm text-xs font-medium bg-canvas-soft-2 text-ink border border-hairline hover:bg-canvas"
                >
                  {t.dupSeparateBtn}
                </button>
                <button
                  type="button"
                  onClick={() => decideDuplicate(item.reportId, item.candidateId, "under_review")}
                  className="px-3 py-1.5 rounded-sm text-xs font-medium bg-warning/10 text-warning border border-warning/20 hover:bg-warning/20"
                >
                  {t.dupReviewBtn}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
