import { useCallback, useEffect, useRef } from "react";
import type { AnalyzedReportPayload } from "@/lib/ai/geminiService";
import type {
  AppNotification,
  DuplicateDecision,
  LocationVerificationStatus,
  Report,
  ResourceApprovalStatus
} from "@/types/emergency";
import {
  buildIncidentPatchBody,
  buildUnavailableReport,
  dedupeById
} from "./emergencyHelpers";
import {
  buildAnalysisNotifications,
  DEFAULT_OPERATOR_ID,
  mapAnalysisToReport
} from "./emergencyMappers";

type ExecuteServerMutation = (
  url: string,
  method: "PATCH" | "DELETE" | "POST",
  body: Record<string, unknown>,
  fallbackError: string,
  options?: { refreshOnComplete?: boolean }
) => Promise<void>;

interface UseReportMutationsParams {
  reports: Report[];
  dbStatus: "checking" | "connected" | "unavailable";
  setReports: React.Dispatch<React.SetStateAction<Report[]>>;
  addNotification: (notification: Omit<AppNotification, "id" | "timestamp" | "read">) => void;
  refreshFromServer: (options?: { broadcast?: boolean; force?: boolean }) => Promise<void>;
  executeServerMutation: ExecuteServerMutation;
}

/**
 * Provides memoized AI submission, bulk processing, retry, and operator moderation actions.
 */
export function useReportMutations({
  reports,
  dbStatus,
  setReports,
  addNotification,
  refreshFromServer,
  executeServerMutation
}: UseReportMutationsParams) {
  const reportsRef = useRef(reports);
  useEffect(() => {
    reportsRef.current = reports;
  }, [reports]);

  const emitReportAnalysisNotifications = useCallback(
    (report: Report) => {
      for (const notif of buildAnalysisNotifications(report)) {
        addNotification(notif);
      }
    },
    [addNotification]
  );

  const submitReportWithAI = useCallback(
    async (
      message: string,
      options?: {
        reportId?: string;
        incidentType?: string | null;
        locationName?: string | null;
        latitude?: number | null;
        longitude?: number | null;
        affectedPeople?: number | null;
        injuredPeople?: number | null;
        trappedPeople?: number | null;
        requiredResources?: string[];
      }
    ): Promise<Report> => {
      const reportId = options?.reportId || `REP-${Math.floor(1000 + Math.random() * 9000)}`;
      try {
        const response = await fetch("/api/pipeline/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            reportId,
            incidentType: options?.incidentType ?? null,
            locationName: options?.locationName ?? null,
            latitude: options?.latitude ?? null,
            longitude: options?.longitude ?? null,
            affectedPeople: options?.affectedPeople ?? null,
            injuredPeople: options?.injuredPeople ?? null,
            trappedPeople: options?.trappedPeople ?? null,
            requiredResources: options?.requiredResources ?? [],
            persist: dbStatus === "connected"
          })
        });
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Server error (${response.status})`);
        }
        const data = await response.json();
        const extracted = data.pipeline?.extracted ?? data.report;
        const baseReport = data.persistedReport
          ? (data.persistedReport as Report)
          : {
              ...mapAnalysisToReport(extracted, reportId),
              incidentType: extracted.incidentType || options?.incidentType || null,
              location: extracted.location || options?.locationName || null,
              affectedPeople: extracted.affectedPeople ?? options?.affectedPeople ?? null,
              injuredPeople: extracted.injuredPeople ?? options?.injuredPeople ?? null,
              trappedPeople: extracted.trappedPeople ?? options?.trappedPeople ?? null,
              requiredResources: Array.from(
                new Set([
                  ...(extracted.requiredResources || []),
                  ...(options?.requiredResources || [])
                ])
              ),
              latitude: options?.latitude ?? null,
              longitude: options?.longitude ?? null,
              locationVerificationStatus: "unverified" as const
            };

        const report: Report = {
          ...baseReport,
          duplicateCandidates: baseReport.duplicateCandidates?.length
            ? baseReport.duplicateCandidates
            : data.pipeline?.duplicates || [],
          resourceRecommendations: baseReport.resourceRecommendations?.length
            ? baseReport.resourceRecommendations
            : data.pipeline?.recommendations || [],
          pipelineAudit: baseReport.pipelineAudit || data.pipeline?.audit || null
        };
        setReports((prev) => dedupeById([report, ...prev]));
        emitReportAnalysisNotifications(report);
        if (dbStatus === "connected" && data.persistedReport) {
          void refreshFromServer({ broadcast: true });
        }
        return report;
      } catch (error) {
        const errorMsg =
          error instanceof Error ? error.message : "Network error contacting AI service.";
        const fallbackReport = buildUnavailableReport(
          reportId,
          message,
          errorMsg,
          "AI processing unavailable; preserved for manual review."
        );
        setReports((prev) => [fallbackReport, ...prev]);
        emitReportAnalysisNotifications(fallbackReport);
        return fallbackReport;
      }
    },
    [dbStatus, emitReportAnalysisNotifications, refreshFromServer, setReports]
  );

  const submitBulkReportsWithAI = useCallback(
    async (messages: string[]): Promise<Report[]> => {
      const cleaned = messages.map((m) => m.trim()).filter(Boolean);
      if (cleaned.length === 0) return [];

      const payload = cleaned.map((msg, idx) => ({
        id: `REP-${Math.floor(1000 + Math.random() * 9000)}-${idx + 1}`,
        message: msg
      }));

      try {
        const response = await fetch("/api/reports/analyze-bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reports: payload, persist: dbStatus === "connected" })
        });
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Bulk server error (${response.status})`);
        }
        const data = await response.json();
        const newReports: Report[] = (
          data.results as Array<AnalyzedReportPayload & { persistedId?: string }>
        ).map((res) => ({
          ...mapAnalysisToReport(res),
          ...(res.persistedId ? { id: res.persistedId, externalId: res.reportId } : {})
        }));
        setReports((prev) => [...newReports, ...prev]);
        newReports.forEach((r) => emitReportAnalysisNotifications(r));
        if (dbStatus === "connected") {
          void refreshFromServer({ broadcast: true });
        }
        return newReports;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Bulk AI request failed.";
        const fallbackReports: Report[] = payload.map((item) =>
          buildUnavailableReport(
            item.id,
            item.message,
            errorMsg,
            "Bulk AI processing unavailable; preserved for manual review."
          )
        );
        setReports((prev) => [...fallbackReports, ...prev]);
        fallbackReports.forEach((r) => emitReportAnalysisNotifications(r));
        return fallbackReports;
      }
    },
    [dbStatus, emitReportAnalysisNotifications, refreshFromServer, setReports]
  );

  const retryReportAI = useCallback(
    async (reportId: string): Promise<Report | null> => {
      const target = reportsRef.current.find((r) => r.id === reportId);
      if (!target) return null;

      try {
        const response = await fetch("/api/reports/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: target.originalMessage, reportId: target.id })
        });
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Retry failed (${response.status})`);
        }
        const data = await response.json();
        const analysis: AnalyzedReportPayload = data.report;
        const now = new Date().toISOString();

        const updatedReport: Report = {
          ...target,
          detectedLanguage: analysis.detectedLanguage,
          languageConfidence: analysis.languageConfidence,
          incidentType: analysis.incidentType,
          location: analysis.location,
          affectedPeople: analysis.affectedPeople,
          injuredPeople: analysis.injuredPeople,
          trappedPeople: analysis.trappedPeople,
          requiredResources: analysis.requiredResources,
          urgency: analysis.urgency,
          priority: analysis.priority,
          priorityExplanation: analysis.priorityExplanation,
          confidenceScore: analysis.confidenceScore,
          needsHumanVerification: analysis.needsHumanVerification,
          verificationReasons: analysis.verificationReasons,
          evidence: analysis.evidence,
          processingStatus: analysis.processingStatus,
          processingTimestamp: analysis.processingTimestamp,
          processingError: analysis.processingError,
          auditTrail: [
            ...target.auditTrail,
            {
              timestamp: now,
              operatorId: "GEMINI-AI",
              action: "ai_analyzed",
              reason:
                analysis.processingStatus === "completed"
                  ? "AI retry succeeded"
                  : analysis.processingError || "AI retry failed"
            }
          ]
        };

        setReports((prev) => prev.map((r) => (r.id === reportId ? updatedReport : r)));
        addNotification({
          title:
            updatedReport.processingStatus === "completed"
              ? "AI processing completed"
              : "AI processing failed",
          description:
            updatedReport.processingStatus === "completed"
              ? `Retry succeeded for ${reportId}.`
              : updatedReport.processingError || `Retry failed for ${reportId}.`,
          level: updatedReport.processingStatus === "completed" ? "info" : "warning",
          kind:
            updatedReport.processingStatus === "completed"
              ? "ai_processing_completed"
              : "ai_processing_failed",
          relatedId: reportId,
          relatedType: "report"
        });
        return updatedReport;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Retry failed.";
        addNotification({
          title: "AI processing failed",
          description: errorMsg,
          level: "warning",
          kind: "ai_processing_failed",
          relatedId: reportId,
          relatedType: "report"
        });
        return null;
      }
    },
    [addNotification, setReports]
  );

  const addReport = useCallback(
    (newReport: Omit<Report, "id" | "createdAt" | "auditTrail">) => {
      const now = new Date().toISOString();
      const report: Report = {
        ...newReport,
        id: `REP-${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: now,
        auditTrail: [{ timestamp: now, operatorId: DEFAULT_OPERATOR_ID, action: "created" }]
      };
      setReports((prev) => [report, ...prev]);
      const isCritical = report.priority === "critical";
      addNotification({
        title: isCritical ? "Critical emergency report received" : "New report received",
        description: report.originalMessage?.slice(0, 120) || "A new report was submitted.",
        level: isCritical ? "critical" : "info",
        kind: isCritical ? "critical_report" : "new_report",
        relatedId: report.id,
        relatedType: "report"
      });
      if (report.status === "awaiting_verification") {
        addNotification({
          title: "Verification required",
          description: `Report ${report.id} is awaiting verification.`,
          level: "warning",
          kind: "awaiting_verification",
          relatedId: report.id,
          relatedType: "report"
        });
      }
    },
    [addNotification, setReports]
  );

  const confirmReport = useCallback(
    (reportId: string, operatorId?: string) => {
      const timestamp = new Date().toISOString();
      const target = reportsRef.current.find((r) => r.id === reportId);
      if (!target) return;

      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? {
                ...r,
                status: "verified" as const,
                incidentStatus: r.incidentStatus || "active",
                needsHumanVerification: false,
                auditTrail: [
                  ...r.auditTrail,
                  { timestamp, operatorId: operatorId || "Operator", action: "confirmed" as const }
                ]
              }
            : r
        )
      );

      if (dbStatus === "connected") {
        void executeServerMutation(
          `/api/incidents/${reportId}`,
          "PATCH",
          buildIncidentPatchBody("confirmed", operatorId ? { operatorId } : {}, target),
          "Failed to confirm report. Latest server state has been restored."
        );
      }

      addNotification({
        title: "Report confirmed",
        description: `Report ${target.id} confirmed as active incident.`,
        level: "info",
        kind: "report_confirmed",
        relatedId: target.id,
        relatedType: "incident"
      });
    },
    [addNotification, dbStatus, executeServerMutation, setReports]
  );

  const editReport = useCallback(
    (
      reportId: string,
      updatedFields: Partial<Report>,
      operatorId = DEFAULT_OPERATOR_ID,
      reason = "Operator field correction"
    ) => {
      const timestamp = new Date().toISOString();
      const target = reportsRef.current.find((r) => r.id === reportId);
      setReports((prev) =>
        prev.map((r) => {
          if (r.id !== reportId) return r;
          const previousValues: Record<string, unknown> = {};
          const updatedValues: Record<string, unknown> = {};

          Object.keys(updatedFields).forEach((key) => {
            const k = key as keyof Report;
            if (r[k] !== updatedFields[k]) {
              previousValues[k] = r[k];
              updatedValues[k] = updatedFields[k];
            }
          });

          return {
            ...r,
            ...updatedFields,
            auditTrail: [
              ...r.auditTrail,
              {
                timestamp,
                operatorId,
                action: "edited" as const,
                previousValues,
                updatedValues,
                reason
              }
            ]
          };
        })
      );
      addNotification({
        title: "Report updated",
        description: `Report ${reportId} was updated (${reason}).`,
        level: "info",
        kind: "report_edited",
        relatedId: reportId,
        relatedType: "report"
      });
      if (dbStatus === "connected") {
        void executeServerMutation(
          `/api/incidents/${reportId}`,
          "PATCH",
          buildIncidentPatchBody("edited", { operatorId, reason, fields: updatedFields }, target),
          "Failed to save report changes. Latest server state has been restored."
        );
      }
    },
    [addNotification, dbStatus, executeServerMutation, setReports]
  );

  const rejectReport = useCallback(
    (reportId: string, reason: string, operatorId?: string) => {
      const timestamp = new Date().toISOString();
      const target = reportsRef.current.find((r) => r.id === reportId);
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? {
                ...r,
                status: "rejected" as const,
                needsHumanVerification: false,
                locationVerificationStatus: "rejected" as const,
                latitude: null,
                longitude: null,
                auditTrail: [
                  ...r.auditTrail,
                  {
                    timestamp,
                    operatorId: operatorId || "Operator",
                    action: "rejected" as const,
                    reason
                  }
                ]
              }
            : r
        )
      );

      addNotification({
        title: "Report rejected",
        description: `Report ${reportId} rejected. Reason: ${reason}`,
        level: "warning",
        kind: "report_rejected",
        relatedId: reportId,
        relatedType: "report"
      });
      if (dbStatus === "connected") {
        void executeServerMutation(
          `/api/incidents/${reportId}`,
          "PATCH",
          buildIncidentPatchBody("rejected", { operatorId, reason }, target),
          "Failed to reject report. Latest server state has been restored."
        );
      }
    },
    [addNotification, dbStatus, executeServerMutation, setReports]
  );

  const requestMoreInfo = useCallback(
    (reportId: string, reason: string, operatorId?: string) => {
      const timestamp = new Date().toISOString();
      const target = reportsRef.current.find((r) => r.id === reportId);
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? {
                ...r,
                status: "needs_more_info" as const,
                needsHumanVerification: true,
                auditTrail: [
                  ...r.auditTrail,
                  {
                    timestamp,
                    operatorId: operatorId || "Operator",
                    action: "requested_info" as const,
                    reason
                  }
                ]
              }
            : r
        )
      );

      addNotification({
        title: "More information requested",
        description: `Report ${reportId} marked as Needs More Info. Reason: ${reason}`,
        level: "info",
        kind: "awaiting_verification",
        relatedId: reportId,
        relatedType: "report"
      });

      if (dbStatus === "connected") {
        void executeServerMutation(
          `/api/incidents/${reportId}`,
          "PATCH",
          buildIncidentPatchBody(
            "requested_info",
            { reason, ...(operatorId ? { operatorId } : {}) },
            target
          ),
          "Failed to request more info. Latest server state has been restored."
        );
      }
    },
    [addNotification, dbStatus, executeServerMutation, setReports]
  );

  const updateIncidentStatus = useCallback(
    (incidentId: string, status: "active" | "in_progress" | "resolved") => {
      const target = reportsRef.current.find((r) => r.id === incidentId);
      if (!target) return;

      setReports((prev) =>
        prev.map((r) => (r.id === incidentId ? { ...r, incidentStatus: status } : r))
      );

      const resolved = status === "resolved";
      if (dbStatus === "connected") {
        void executeServerMutation(
          `/api/incidents/${incidentId}`,
          "PATCH",
          buildIncidentPatchBody("status", { fields: { incidentStatus: status } }, target),
          "Failed to update incident status. Latest server state has been restored."
        );
      }
      addNotification({
        title: resolved ? "Incident resolved" : "Incident status updated",
        description: `Incident ${incidentId} is now ${status.replace("_", " ")}.`,
        level: "info",
        kind: resolved ? "incident_resolved" : "incident_status",
        relatedId: incidentId,
        relatedType: "incident"
      });
    },
    [addNotification, dbStatus, executeServerMutation, setReports]
  );

  const decideDuplicate = useCallback(
    (reportId: string, candidateId: string, decision: DuplicateDecision) => {
      const now = new Date().toISOString();
      setReports((prev) =>
        prev.map((r) => {
          if (r.id !== reportId) return r;
          const targetCand = r.duplicateCandidates?.find((c) => c.id === candidateId);
          return {
            ...r,
            mergedIntoId:
              decision === "confirmed_duplicate" && targetCand
                ? targetCand.candidateIncidentId
                : r.mergedIntoId,
            duplicateCandidates: (r.duplicateCandidates || []).map((c) =>
              c.id === candidateId
                ? { ...c, decision, operatorId: DEFAULT_OPERATOR_ID, decidedAt: now }
                : c
            ),
            auditTrail: [
              ...r.auditTrail,
              {
                timestamp: now,
                operatorId: DEFAULT_OPERATOR_ID,
                action: "edited",
                reason: `Duplicate candidate ${candidateId}: ${decision}`
              }
            ]
          };
        })
      );

      if (dbStatus === "connected") {
        void executeServerMutation(
          `/api/incidents/${reportId}/duplicates`,
          "PATCH",
          { candidateId, decision },
          "Failed to save duplicate decision. Latest server state has been restored."
        );
      }
    },
    [dbStatus, executeServerMutation, setReports]
  );

  const decideResourceRecommendation = useCallback(
    (
      reportId: string,
      recommendationId: string,
      decision:
        | Exclude<ResourceApprovalStatus, "pending">
        | {
            approvalStatus?: Exclude<ResourceApprovalStatus, "pending">;
            editedName?: string;
            editedQuantity?: number | null;
            operatorNote?: string | null;
          }
    ) => {
      const now = new Date().toISOString();
      const payload = typeof decision === "string" ? { approvalStatus: decision } : decision;
      setReports((prev) =>
        prev.map((r) => {
          if (r.id !== reportId) return r;
          return {
            ...r,
            resourceRecommendations: (r.resourceRecommendations || []).map((rec) =>
              rec.id === recommendationId
                ? {
                    ...rec,
                    approvalStatus: payload.approvalStatus ?? rec.approvalStatus,
                    resourceName: payload.editedName ?? rec.resourceName,
                    requiredQuantity:
                      payload.editedQuantity !== undefined
                        ? payload.editedQuantity
                        : rec.requiredQuantity,
                    operatorNote:
                      payload.operatorNote !== undefined
                        ? payload.operatorNote
                        : rec.operatorNote,
                    decidedAt: now
                  }
                : rec
            )
          };
        })
      );

      if (dbStatus === "connected") {
        void executeServerMutation(
          `/api/incidents/${reportId}/resources`,
          "PATCH",
          { recommendationId, ...payload },
          "Failed to update resource recommendation. Latest server state has been restored."
        );
      }
    },
    [dbStatus, executeServerMutation, setReports]
  );

  const verifyIncidentLocation = useCallback(
    (
      reportId: string,
      status: Exclude<LocationVerificationStatus, "unverified" | "suggested">,
      latitude: number | null = null,
      longitude: number | null = null,
      operatorDecision?: string
    ) => {
      const now = new Date().toISOString();
      const target = reportsRef.current.find((r) => r.id === reportId);
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? {
                ...r,
                latitude: status === "verified" ? latitude : null,
                longitude: status === "verified" ? longitude : null,
                locationVerificationStatus: status,
                locationVerifiedAt: status === "verified" ? now : null
              }
            : r
        )
      );

      addNotification({
        title: status === "verified" ? "Location verified" : "Location rejected",
        description:
          status === "verified"
            ? `Coordinates verified for ${reportId} (${latitude?.toFixed(4)}, ${longitude?.toFixed(4)}).`
            : `Location rejected for ${reportId}.`,
        level: status === "verified" ? "info" : "warning",
        kind: "location_verified",
        relatedId: reportId,
        relatedType: "report"
      });

      if (dbStatus === "connected") {
        void executeServerMutation(
          `/api/incidents/${reportId}/location`,
          "PATCH",
          {
            extractedLocation: target?.location ?? null,
            status,
            latitude,
            longitude,
            operatorDecision,
            operatorId: DEFAULT_OPERATOR_ID,
            persist: true
          },
          "Failed to save location verification. Latest server state has been restored."
        );
      }
    },
    [addNotification, dbStatus, executeServerMutation, setReports]
  );

  return {
    addReport,
    submitReportWithAI,
    submitBulkReportsWithAI,
    retryReportAI,
    confirmReport,
    editReport,
    rejectReport,
    requestMoreInfo,
    updateIncidentStatus,
    decideDuplicate,
    decideResourceRecommendation,
    verifyIncidentLocation
  };
}
