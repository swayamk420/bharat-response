"use client";

import React from "react";
import { RotateCw } from "lucide-react";
import type { Report } from "@/types/emergency";
import { useLanguage } from "@/context/LanguageContext";
import { translateSystemExplanation } from "@/lib/i18n/translations";

interface AiAnalysisSectionProps {
  report: Report;
  isRetrying: boolean;
  onRetryAI: () => void;
}

/**
 * Displays AI priority reasoning, verification flags, extraction evidence, and retry action.
 */
export function AiAnalysisSection({
  report,
  isRetrying,
  onRetryAI
}: AiAnalysisSectionProps) {
  const { t, language } = useLanguage();

  const hasContent =
    report.priorityExplanation ||
    (report.verificationReasons && report.verificationReasons.length > 0) ||
    (report.evidence && report.evidence.length > 0) ||
    report.processingError;

  if (!hasContent) return null;

  return (
    <div className="border-t border-hairline pt-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">{t.modalEditAiTitle}</h3>
        {(report.processingStatus === "failed" || report.processingStatus === "unavailable") && (
          <button
            type="button"
            disabled={isRetrying}
            onClick={onRetryAI}
            className="text-xs font-medium px-2.5 py-1 rounded-sm bg-canvas-soft-2 border border-hairline text-ink hover:bg-canvas-soft flex items-center gap-1.5 disabled:opacity-50"
          >
            <RotateCw size={12} className={isRetrying ? "animate-spin" : ""} />
            {isRetrying ? t.modalEditRetryingAi : t.modalEditRetryAi}
          </button>
        )}
      </div>

      {report.processingError && (
        <div className="text-xs p-2.5 rounded-sm bg-error/10 border border-error/20 text-error">
          {report.processingError}
        </div>
      )}

      {report.priorityExplanation && (
        <p className="text-xs text-body">
          <strong className="text-ink">{t.modalEditPriorityRule}:</strong>{" "}
          {translateSystemExplanation(report.priorityExplanation, language)}
        </p>
      )}

      {report.verificationReasons && report.verificationReasons.length > 0 && (
        <div className="text-xs bg-warning/10 border border-warning/20 rounded-sm p-2.5">
          <p className="font-semibold text-warning mb-1">{t.reportsNeedsHumanVerification}</p>
          <ul className="list-disc list-inside space-y-0.5 text-body">
            {report.verificationReasons.map((reason, idx) => (
              <li key={idx}>{translateSystemExplanation(reason, language)}</li>
            ))}
          </ul>
        </div>
      )}

      {report.evidence && report.evidence.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-ink">{t.modalEditExtractionEvidence}</p>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {report.evidence.map((ev, idx) => (
              <div key={idx} className="text-xs bg-canvas-soft p-2 rounded-sm border border-hairline">
                <div className="flex justify-between gap-2">
                  <span className="font-mono text-ink">{ev.fieldName}</span>
                  <span className="text-mute">
                    {ev.extractedValue === null ? "null" : String(ev.extractedValue)}
                  </span>
                </div>
                {ev.supportingText && (
                  <p className="text-body italic mt-0.5">Source: &ldquo;{ev.supportingText}&rdquo;</p>
                )}
                <p className="text-mute mt-0.5">{ev.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
