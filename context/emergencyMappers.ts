import type { AnalyzedReportPayload } from "@/lib/ai/geminiService";
import type { AppNotification, Incident, Report } from "@/types/emergency";

export const DEFAULT_OPERATOR_ID = "OP-01";

/**
 * Derives active verified incidents from non-simulated, unmerged reports.
 */
export function deriveIncidentsFromReports(reports: Report[]): Incident[] {
  return reports
    .filter((r) => !r.isSimulated && r.status === "verified" && !r.mergedIntoId)
    .map((r) => ({
      id: r.id,
      reportId: r.id,
      incidentType: r.incidentType || "Unclassified",
      priority: r.priority,
      verifiedLocation: r.location || "Location not specified",
      latitude: r.latitude ?? null,
      longitude: r.longitude ?? null,
      locationVerificationStatus: r.locationVerificationStatus || "unverified",
      locationVerifiedAt: r.locationVerifiedAt ?? null,
      status: r.incidentStatus || "active",
      affectedCount: (r.affectedPeople || 0) + (r.trappedPeople || 0),
      reportedAt: r.createdAt,
      updatedAt: r.processingTimestamp || r.createdAt,
      summary: r.originalMessage
    }));
}

/**
 * Maps an AI pipeline extraction payload into a client-side Report record.
 */
export function mapAnalysisToReport(
  analysis: AnalyzedReportPayload,
  fallbackId?: string
): Report {
  const now = new Date().toISOString();
  return {
    id: fallbackId || analysis.reportId || `REP-${Math.floor(1000 + Math.random() * 9000)}`,
    originalMessage: analysis.originalMessage,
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
    status: "awaiting_verification",
    confidenceScore: analysis.confidenceScore,
    needsHumanVerification: true,
    verificationReasons: analysis.verificationReasons,
    evidence: analysis.evidence,
    processingStatus: analysis.processingStatus,
    processingTimestamp: analysis.processingTimestamp,
    processingError: analysis.processingError,
    locationVerificationStatus: "unverified",
    latitude: null,
    longitude: null,
    isSimulated: false,
    createdAt: now,
    auditTrail: [
      {
        timestamp: now,
        operatorId: DEFAULT_OPERATOR_ID,
        action: "created"
      },
      {
        timestamp: analysis.processingTimestamp || now,
        operatorId: "GEMINI-AI",
        action: "ai_analyzed",
        reason:
          analysis.processingStatus === "completed"
            ? "Structured extraction completed"
            : analysis.processingError || "AI processing failed"
      }
    ]
  };
}

/**
 * Builds operator notification payloads for an analyzed or fallback report.
 */
export function buildAnalysisNotifications(
  report: Report
): Array<Omit<AppNotification, "id" | "timestamp" | "read">> {
  const out: Array<Omit<AppNotification, "id" | "timestamp" | "read">> = [];
  const isCritical = report.priority === "critical";

  out.push({
    title: isCritical ? "Critical emergency report received" : "New report received",
    description: report.originalMessage?.slice(0, 120) || "A new report was submitted.",
    level: isCritical ? "critical" : "info",
    kind: isCritical ? "critical_report" : "new_report",
    relatedId: report.id,
    relatedType: "report"
  });

  if (report.processingStatus === "completed") {
    out.push({
      title: "AI processing completed",
      description: `Report ${report.id} analyzed (${report.detectedLanguage}, ${report.priority} priority).`,
      level: "info",
      kind: "ai_processing_completed",
      relatedId: report.id,
      relatedType: "report"
    });
  } else if (report.processingStatus === "failed" || report.processingStatus === "unavailable") {
    out.push({
      title: "AI processing failed",
      description:
        report.processingError || `AI analysis failed for ${report.id}; manual review required.`,
      level: "warning",
      kind: "ai_processing_failed",
      relatedId: report.id,
      relatedType: "report"
    });
  }

  if (report.needsHumanVerification || report.status === "awaiting_verification") {
    out.push({
      title: "Verification required",
      description: `Report ${report.id} requires human verification.`,
      level: "warning",
      kind: "awaiting_verification",
      relatedId: report.id,
      relatedType: "report"
    });
  }

  if (report.duplicateCandidates && report.duplicateCandidates.length > 0) {
    out.push({
      title: "Duplicate candidate detected",
      description: `${report.duplicateCandidates.length} potential duplicate(s) found for ${report.id}. Operator review required.`,
      level: "warning",
      kind: "duplicate_detected",
      relatedId: report.id,
      relatedType: "report"
    });
  }

  if (report.pipelineAudit?.flaggedForHumanReview) {
    out.push({
      title: "AI pipeline audit flagged report",
      description: `Auditor flagged ${report.id} (${report.pipelineAudit.issues.length} issue(s)).`,
      level: "warning",
      kind: "pipeline_audit_flagged",
      relatedId: report.id,
      relatedType: "report"
    });
  }

  return out;
}
