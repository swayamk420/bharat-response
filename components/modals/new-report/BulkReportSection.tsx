"use client";

import React from "react";
import type { Report } from "@/types/emergency";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";

interface BulkReportSectionProps {
  bulkText: string;
  onBulkTextChange: (val: string) => void;
  isSubmitting: boolean;
  bulkResults: Report[] | null;
}

/**
 * Bulk report textarea and per-item processing results summary for NewReportModal.
 */
export function BulkReportSection({
  bulkText,
  onBulkTextChange,
  isSubmitting,
  bulkResults
}: BulkReportSectionProps) {
  const { t } = useLanguage();

  return (
    <div className="space-y-3">
      <div>
        <label
          htmlFor="new-report-bulk-text"
          className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
        >
          {t.modalNewBulkLabel}
        </label>
        <textarea
          id="new-report-bulk-text"
          name="bulkText"
          value={bulkText}
          onChange={(e) => onBulkTextChange(e.target.value)}
          required
          className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-3 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
          rows={6}
          placeholder={
            "Patna mein baadh aa gayi hai, 5 log ghar mein fase hain\nBuilding collapsed in Kolkata Salt Lake, 2 injured"
          }
        />
      </div>
      {isSubmitting && (
        <p className="text-xs font-mono text-link">
          Processing {bulkText.split("\n").map((l) => l.trim()).filter(Boolean).length} report(s)
          independently...
        </p>
      )}
      {bulkResults && (
        <div className="space-y-2 border-t border-hairline pt-3">
          <p className="text-xs font-medium text-ink">
            Processed {bulkResults.length} report(s) (
            {bulkResults.filter((r) => r.processingStatus === "completed").length} completed,{" "}
            {bulkResults.filter((r) => r.processingStatus !== "completed").length} failed/fallback):
          </p>
          <ul className="space-y-1.5 max-h-48 overflow-y-auto">
            {bulkResults.map((r) => (
              <li
                key={r.id}
                className="text-xs p-2.5 rounded-sm bg-canvas-soft-2 border border-hairline space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-ink">{r.originalMessage}</span>
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded font-mono text-[10px] shrink-0",
                      r.processingStatus === "completed"
                        ? "bg-success/10 text-success"
                        : "bg-error/10 text-error"
                    )}
                  >
                    {r.processingStatus} · {r.priority}
                  </span>
                </div>
                <div className="text-[11px] text-mute flex flex-wrap gap-3">
                  <span>Lang: {r.detectedLanguage}</span>
                  <span>Type: {r.incidentType || "Unknown"}</span>
                  <span>Location: {r.location || "Location unknown"}</span>
                  {r.processingError && (
                    <span className="text-error">Error: {r.processingError}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
