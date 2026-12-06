import type {
  DuplicateCandidate,
  PipelineAuditSummary,
  PipelineStageLog,
  ResourceRecommendation
} from "@/types/emergency";
import type { AnalyzedReportPayload } from "../geminiService";
import { isClearLocation } from "./deduper";
import { isValidCoordinatePair } from "../../geocoding/nominatim";

export const AUDITOR_VERSION = "auditor-v1.0";

export interface AuditorInput {
  extracted: AnalyzedReportPayload;
  duplicates: DuplicateCandidate[];
  recommendations: ResourceRecommendation[];
  stages: PipelineStageLog[];
  latitude?: number | null;
  longitude?: number | null;
  locationVerificationStatus?: string;
  auditedAt?: string;
}

/**
 * Audits all prior pipeline stages for missing info, contradictions,
 * unsupported claims, invented coordinates, invalid recommendations,
 * and incorrect duplicate decisions.
 */
export function runAuditorStage(input: AuditorInput): PipelineAuditSummary {
  const issues: string[] = [];
  const { extracted, duplicates, recommendations } = input;

  if (!extracted.location) {
    issues.push("Missing location: incident cannot be placed on verified map.");
  }
  if (!extracted.incidentType) {
    issues.push("Missing incident type.");
  }
  if (
    extracted.affectedPeople === null &&
    extracted.injuredPeople === null &&
    extracted.trappedPeople === null
  ) {
    issues.push("All people counts (affected, injured, trapped) are unknown.");
  }

  if (
    extracted.trappedPeople !== null &&
    extracted.affectedPeople !== null &&
    extracted.trappedPeople > extracted.affectedPeople
  ) {
    issues.push("Contradiction: trappedPeople exceeds affectedPeople.");
  }
  if (
    extracted.injuredPeople !== null &&
    extracted.affectedPeople !== null &&
    extracted.injuredPeople > extracted.affectedPeople
  ) {
    issues.push("Contradiction: injuredPeople exceeds affectedPeople.");
  }

  if (extracted.confidenceScore < 0.7) {
    issues.push(`Low AI extraction confidence (${extracted.confidenceScore.toFixed(2)}).`);
  }

  if (extracted.location && extracted.evidence.length === 0) {
    issues.push("Unsupported claim: location extracted without supporting evidence.");
  }

  if (
    (input.latitude !== undefined && input.latitude !== null) ||
    (input.longitude !== undefined && input.longitude !== null)
  ) {
    if (!isValidCoordinatePair(input.latitude, input.longitude)) {
      issues.push("Invalid coordinates detected.");
    } else if (input.locationVerificationStatus !== "verified") {
      issues.push("Unverified coordinates present; human location confirmation required.");
    }
  }

  for (const dup of duplicates) {
    if (!isClearLocation(dup.candidateLocation)) {
      issues.push(`Invalid duplicate candidate ${dup.candidateIncidentId}: missing/ambiguous location.`);
    }
  }

  for (const rec of recommendations) {
    if (rec.reason.toLowerCase().includes("dispatched")) {
      issues.push(`Invalid recommendation "${rec.resourceName}": claims dispatch.`);
    }
    if (rec.approvalStatus !== "pending") {
      issues.push(`Invalid recommendation "${rec.resourceName}": must require operator approval.`);
    }
  }

  for (const s of input.stages) {
    if (s.status === "failed") {
      issues.push(`Pipeline stage "${s.stage}" failed: ${s.errorMessage || "unknown error"}.`);
    }
  }

  const flaggedForHumanReview =
    issues.length > 0 || extracted.needsHumanVerification || duplicates.length > 0;

  return {
    passed: issues.length === 0,
    flaggedForHumanReview,
    issues,
    stages: [
      ...input.stages,
      {
        stage: "auditor",
        promptVersion: AUDITOR_VERSION,
        status: "completed",
        summary: { issueCount: issues.length, flaggedForHumanReview }
      }
    ],
    auditedAt: input.auditedAt || new Date().toISOString()
  };
}
