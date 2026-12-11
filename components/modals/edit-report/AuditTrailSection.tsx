"use client";

import React from "react";
import type { AuditLog, PipelineAuditSummary } from "@/types/emergency";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

interface AuditTrailSectionProps {
  pipelineAudit?: PipelineAuditSummary | null;
  auditTrail: AuditLog[];
}

/**
 * Displays the multi-agent pipeline audit summary and operator verification audit trail.
 */
export function AuditTrailSection({ pipelineAudit, auditTrail }: AuditTrailSectionProps) {
  const { t } = useLanguage();

  return (
    <>
      {pipelineAudit && Array.isArray(pipelineAudit.stages) && (
        <div className="border-t border-hairline pt-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">{t.modalEditPipelineAudit}</h3>
            <span
              className={cn(
                "text-[10px] font-mono px-2 py-0.5 rounded",
                pipelineAudit.passed
                  ? "bg-success/10 text-success"
                  : "bg-warning/10 text-warning"
              )}
            >
              {pipelineAudit.passed ? t.modalEditAuditPassed : t.modalEditFlaggedReview}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {pipelineAudit.stages.map((s) => (
              <span
                key={s.stage}
                className="text-[10px] font-mono px-2 py-0.5 rounded bg-canvas-soft-2 border border-hairline text-ink"
              >
                {s.stage}: {s.status} ({s.promptVersion})
              </span>
            ))}
          </div>
          {Array.isArray(pipelineAudit.issues) && pipelineAudit.issues.length > 0 && (
            <ul className="list-disc list-inside text-xs text-warning space-y-0.5">
              {pipelineAudit.issues.map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="border-t border-hairline pt-4">
        <h3 className="text-sm font-semibold text-ink mb-3">{t.modalEditAuditTrail}</h3>
        <div className="space-y-3 max-h-48 overflow-y-auto">
          {auditTrail.map((log, idx) => (
            <div key={idx} className="text-xs bg-canvas-soft p-3 rounded-sm border border-hairline">
              <div className="flex justify-between mb-1">
                <span className="font-medium text-ink">{log.action.toUpperCase()}</span>
                <span className="text-mute font-mono">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
              <p className="text-mute">
                {t.commonOperator}: {log.operatorId}
              </p>
              {log.reason && (
                <p className="text-mute mt-1">
                  {t.commonReason}: {log.reason}
                </p>
              )}
              {log.updatedValues && Object.keys(log.updatedValues).length > 0 && (
                <div className="mt-2">
                  {Object.keys(log.updatedValues).map((k) => (
                    <p key={k} className="text-mute">
                      {k}: {JSON.stringify(log.previousValues?.[k])} →{" "}
                      {JSON.stringify(log.updatedValues?.[k])}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
