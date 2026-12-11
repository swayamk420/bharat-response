"use client";

import React, { useState, useEffect, useRef } from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { translateLocationStatus, translateReportStatus } from "@/lib/i18n/translations";
import { Report } from "@/types/emergency";
import { X, Save } from "lucide-react";
import { cn } from "@/lib/utils";
import { parseNonNegativeInt } from "@/lib/validation/incidentSchemas";
import { AccessibleDialog } from "../ui/AccessibleDialog";
import { AiAnalysisSection } from "./edit-report/AiAnalysisSection";
import { AuditTrailSection } from "./edit-report/AuditTrailSection";

interface Props {
  report: Report | null;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Operator modal for inspecting AI extraction details, editing fields, deciding duplicates/resources, and auditing history.
 */
export function EditReportModal({ report, isOpen, onClose }: Props) {
  const {
    reports,
    editReport,
    requestMoreInfo,
    retryReportAI,
    decideDuplicate,
    decideResourceRecommendation
  } = useEmergency();
  const { t } = useLanguage();
  const [infoReason, setInfoReason] = useState("");
  const liveReport = reports.find((r) => r.id === report?.id) ?? report;
  const [isRetrying, setIsRetrying] = useState(false);
  const [incidentType, setIncidentType] = useState("");
  const [location, setLocation] = useState("");
  const [affectedPeople, setAffectedPeople] = useState("");
  const [trappedPeople, setTrappedPeople] = useState("");
  const [affectedError, setAffectedError] = useState("");
  const [trappedError, setTrappedError] = useState("");
  const [priority, setPriority] = useState("medium");
  const [resources, setResources] = useState("");
  const [saveStatus, setSaveStatus] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!liveReport) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setIncidentType(liveReport.incidentType || "");
      setLocation(liveReport.location || "");
      setAffectedPeople(liveReport.affectedPeople?.toString() || "");
      setTrappedPeople(liveReport.trappedPeople?.toString() || "");
      setPriority(liveReport.priority);
      setResources(liveReport.requiredResources.join(", "));
    });
    return () => {
      active = false;
    };
  }, [liveReport]);

  if (!isOpen || !liveReport) return null;

  const handleSave = () => {
    setSaveStatus(null);
    const affected = parseNonNegativeInt(affectedPeople);
    const trapped = parseNonNegativeInt(trappedPeople);
    if (affected.error) {
      setAffectedError(affected.error);
      return;
    }
    if (trapped.error) {
      setTrappedError(trapped.error);
      return;
    }

    try {
      const updatedFields: Partial<Report> = {
        incidentType: incidentType || null,
        location: location || null,
        affectedPeople: affected.value,
        trappedPeople: trapped.value,
        priority: priority as Report["priority"],
        requiredResources: resources
          .split(",")
          .map((r) => r.trim())
          .filter(Boolean)
      };
      editReport(liveReport.id, updatedFields);
      setSaveStatus({ type: "success", message: t.modalEditSavedMsg });
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
      closeTimerRef.current = setTimeout(() => {
        onClose();
      }, 800);
    } catch {
      setSaveStatus({ type: "error", message: t.modalEditSaveFailedMsg });
    }
  };

  return (
    <AccessibleDialog
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="edit-report-modal-title"
      panelClassName="bg-canvas w-full max-w-2xl rounded-md border border-hairline shadow-xl flex flex-col max-h-[90vh] overflow-hidden focus:outline-none"
    >
      <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
        <h2 id="edit-report-modal-title" className="text-lg font-semibold text-ink">
          {t.modalEditTitle} ({liveReport.id})
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.commonClose}
          className="text-mute hover:text-ink"
        >
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div className="bg-canvas-soft-2 p-4 rounded-sm border border-hairline">
          <p className="text-xs font-mono text-mute mb-1">{t.commonOriginalMessage}</p>
          <p className="text-sm text-ink italic">&ldquo;{liveReport.originalMessage}&rdquo;</p>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-mute">
            <span>
              <strong>{t.commonLanguage}:</strong> {liveReport.detectedLanguage}
            </span>
            <span>
              <strong>{t.resConfidence}:</strong> {(liveReport.confidenceScore * 100).toFixed(0)}%
            </span>
            <span>
              <strong>{t.commonStatus}:</strong> {translateReportStatus(t, liveReport.status)}
            </span>
            <span>
              <strong>{t.commonLocation}:</strong> {liveReport.location || t.commonNotProvided}{" "}
              {liveReport.latitude != null && liveReport.longitude != null
                ? `(${liveReport.latitude.toFixed(4)}, ${liveReport.longitude.toFixed(4)})`
                : ""}
            </span>
            <span
              className={cn(
                "px-1.5 py-0.5 rounded font-mono text-[10px]",
                liveReport.locationVerificationStatus === "verified"
                  ? "bg-success/10 text-success"
                  : liveReport.locationVerificationStatus === "rejected"
                  ? "bg-error/10 text-error"
                  : "bg-warning/10 text-warning"
              )}
            >
              {translateLocationStatus(t, liveReport.locationVerificationStatus)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="edit-report-incident-type"
              className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
            >
              {t.modalEditIncidentType}
            </label>
            <input
              id="edit-report-incident-type"
              name="incidentType"
              value={incidentType}
              onChange={(e) => setIncidentType(e.target.value)}
              className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink"
            />
          </div>
          <div>
            <label
              htmlFor="edit-report-location"
              className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
            >
              {t.commonLocation}
            </label>
            <input
              id="edit-report-location"
              name="location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="edit-report-affected"
              className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
            >
              {t.commonAffected}
            </label>
            <input
              id="edit-report-affected"
              name="affectedPeople"
              type="number"
              min="0"
              step="1"
              value={affectedPeople}
              onChange={(e) => {
                setAffectedPeople(e.target.value);
                setAffectedError("");
              }}
              className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink"
            />
            {affectedError && <p className="text-xs text-error mt-1">{affectedError}</p>}
          </div>
          <div>
            <label
              htmlFor="edit-report-trapped"
              className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
            >
              {t.commonTrapped}
            </label>
            <input
              id="edit-report-trapped"
              name="trappedPeople"
              type="number"
              min="0"
              step="1"
              value={trappedPeople}
              onChange={(e) => {
                setTrappedPeople(e.target.value);
                setTrappedError("");
              }}
              className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink"
            />
            {trappedError && <p className="text-xs text-error mt-1">{trappedError}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="edit-report-priority"
              className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
            >
              {t.commonPriority}
            </label>
            <select
              id="edit-report-priority"
              name="priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink"
            >
              <option value="critical">{t.priorityCritical}</option>
              <option value="high">{t.priorityHigh}</option>
              <option value="medium">{t.priorityMedium}</option>
              <option value="low">{t.priorityLow}</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="edit-report-resources"
              className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
            >
              {t.modalEditResources}
            </label>
            <input
              id="edit-report-resources"
              name="resources"
              value={resources}
              onChange={(e) => setResources(e.target.value)}
              className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2 text-sm text-ink"
            />
          </div>
        </div>

        <AiAnalysisSection
          report={liveReport}
          isRetrying={isRetrying}
          onRetryAI={async () => {
            setIsRetrying(true);
            await retryReportAI(liveReport.id);
            setIsRetrying(false);
          }}
        />

        {liveReport.duplicateCandidates && liveReport.duplicateCandidates.length > 0 && (
          <div className="border-t border-hairline pt-4 space-y-2">
            <h3 className="text-sm font-semibold text-ink">{t.modalEditDupCandidates}</h3>
            <div className="space-y-2">
              {liveReport.duplicateCandidates.map((cand) => (
                <div
                  key={cand.id}
                  className="text-xs bg-canvas-soft p-3 rounded-sm border border-hairline space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-ink">{cand.candidateIncidentId}</span>
                    <span className="font-mono text-mute">
                      {t.dupMatch}: {(cand.matchConfidence * 100).toFixed(0)}% · {cand.decision}
                    </span>
                  </div>
                  <p className="text-body">{cand.explanation}</p>
                  {cand.matchingEvidence.length > 0 && (
                    <p className="text-mute">
                      {t.dupEvidence}: {cand.matchingEvidence.join(" | ")}
                    </p>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        decideDuplicate(liveReport.id, cand.id, "confirmed_duplicate")
                      }
                      className="px-2 py-1 rounded-sm bg-success/10 text-success hover:bg-success/20"
                    >
                      {t.dupConfirmBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        decideDuplicate(liveReport.id, cand.id, "rejected_duplicate")
                      }
                      className="px-2 py-1 rounded-sm bg-error/10 text-error hover:bg-error/20"
                    >
                      {t.commonReject}
                    </button>
                    <button
                      type="button"
                      onClick={() => decideDuplicate(liveReport.id, cand.id, "kept_separate")}
                      className="px-2 py-1 rounded-sm bg-canvas-soft-2 border border-hairline text-ink hover:bg-canvas"
                    >
                      {t.dupSeparateBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => decideDuplicate(liveReport.id, cand.id, "under_review")}
                      className="px-2 py-1 rounded-sm bg-warning/10 text-warning hover:bg-warning/20"
                    >
                      {t.dupReviewBtn}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {liveReport.resourceRecommendations && liveReport.resourceRecommendations.length > 0 && (
          <div className="border-t border-hairline pt-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">{t.modalEditRecsTitle}</h3>
              <span className="text-[10px] font-mono text-mute">{t.modalEditSuggestionsOnly}</span>
            </div>
            <div className="space-y-2">
              {liveReport.resourceRecommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="text-xs bg-canvas-soft p-3 rounded-sm border border-hairline space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">
                      {rec.resourceName}
                      {rec.requiredQuantity ? ` (${t.resQty}: ${rec.requiredQuantity})` : ""}
                    </span>
                    <span className="font-mono text-mute">
                      {t.commonAiConf}: {(rec.confidence * 100).toFixed(0)}% · {rec.approvalStatus}
                    </span>
                  </div>
                  <p className="text-body">{rec.reason}</p>
                  <p className="text-mute">
                    {t.resInventoryStatus}: {rec.availabilityStatus}
                  </p>
                  {rec.missingInfo.length > 0 && (
                    <p className="text-warning">
                      {t.resMissingInfo}: {rec.missingInfo.join(", ")}
                    </p>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        decideResourceRecommendation(liveReport.id, rec.id, "approved")
                      }
                      className="px-2 py-1 rounded-sm bg-success/10 text-success hover:bg-success/20"
                    >
                      {t.resApproveBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        decideResourceRecommendation(liveReport.id, rec.id, "rejected")
                      }
                      className="px-2 py-1 rounded-sm bg-error/10 text-error hover:bg-error/20"
                    >
                      {t.commonReject}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <AuditTrailSection
          pipelineAudit={liveReport.pipelineAudit}
          auditTrail={liveReport.auditTrail}
        />

        <div className="border-t border-hairline pt-4 space-y-2">
          <h3 className="text-sm font-semibold text-ink">{t.modalEditReqInfoTitle}</h3>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="edit-report-info-reason"
              name="infoReason"
              aria-label={t.modalEditReqInfoPlaceholder}
              type="text"
              value={infoReason}
              onChange={(e) => setInfoReason(e.target.value)}
              placeholder={t.modalEditReqInfoPlaceholder}
              className="flex-1 bg-canvas-soft-2 border border-hairline rounded-sm px-3 py-1.5 text-xs text-ink"
            />
            <button
              type="button"
              disabled={infoReason.trim().length < 3}
              onClick={() => {
                requestMoreInfo(liveReport.id, infoReason.trim());
                setInfoReason("");
                setSaveStatus({ type: "success", message: t.modalEditMarkedInfoMsg });
              }}
              className="px-3 py-1.5 rounded-sm bg-warning/15 text-warning border border-warning/30 text-xs font-medium hover:bg-warning/25 disabled:opacity-50"
            >
              {t.modalEditReqInfoBtn}
            </button>
          </div>
        </div>
      </div>

      {saveStatus && (
        <div
          className={cn(
            "px-6 py-2 text-sm font-medium border-t",
            saveStatus.type === "success"
              ? "bg-success/10 text-success border-success/20"
              : "bg-error/10 text-error border-error/20"
          )}
        >
          {saveStatus.message}
        </div>
      )}
      <div className="px-6 py-4 border-t border-hairline flex justify-end gap-3 bg-canvas-soft">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium text-body hover:text-ink"
        >
          {t.commonCancel}
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="bg-foreground text-background text-sm font-medium px-4 py-2 rounded-sm hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-link focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
        >
          <Save size={16} /> {t.commonSaveChanges}
        </button>
      </div>
    </AccessibleDialog>
  );
}
