import { z } from "zod";
import { MAX_REPORT_MESSAGE_LENGTH } from "../security";
import { isValidCoordinatePair } from "../geocoding/nominatim";

export const PrioritySchema = z.enum(["critical", "high", "medium", "low"]);
export const ReportStatusSchema = z.enum([
  "awaiting_verification",
  "verified",
  "rejected",
  "needs_more_info"
]);
export const IncidentStatusSchema = z.enum(["active", "in_progress", "resolved"]);
export const UrgencyLevelSchema = z.enum(["immediate", "high", "moderate", "low", "unknown"]);
export const ProcessingStatusSchema = z.enum([
  "pending",
  "processing",
  "completed",
  "failed",
  "unavailable"
]);
export const LocationVerificationStatusSchema = z.enum([
  "unverified",
  "suggested",
  "verified",
  "rejected"
]);
export const DuplicateDecisionSchema = z.enum([
  "under_review",
  "confirmed_duplicate",
  "rejected_duplicate",
  "kept_separate"
]);
export const ResourceApprovalStatusSchema = z.enum(["approved", "rejected"]);

export const EvidenceItemSchema = z.object({
  fieldName: z.string().trim().min(1),
  extractedValue: z.union([z.string(), z.number(), z.array(z.string()), z.null()]),
  supportingText: z.string().nullable(),
  explanation: z.string().trim().min(1)
});

export function validateCoordinatePairInput(
  latitude: number | null | undefined,
  longitude: number | null | undefined
): { valid: boolean; hasCoords: boolean } {
  const hasLat = latitude !== undefined && latitude !== null;
  const hasLon = longitude !== undefined && longitude !== null;
  if (!hasLat && !hasLon) {
    return { valid: true, hasCoords: false };
  }
  if (hasLat !== hasLon) {
    return { valid: false, hasCoords: false };
  }
  return {
    valid: isValidCoordinatePair(latitude, longitude),
    hasCoords: true
  };
}

/**
 * Strict schema for anonymous public citizen submissions (POST /api/public/report).
 * Unknown counts remain null; priority/verification fields are not accepted from citizens.
 */
export const PublicReportSubmissionSchema = z.object({
  reportId: z.string().trim().max(64).optional(),
  message: z
    .string()
    .trim()
    .min(1, "Disaster description is required.")
    .max(MAX_REPORT_MESSAGE_LENGTH),
  incidentType: z.string().trim().max(120).nullable().optional(),
  locationName: z.preprocess(
    (val) => (typeof val === "string" ? val : ""),
    z
      .string()
      .trim()
      .min(1, "Location or landmark is required to submit a report.")
      .max(240, "Location or landmark must be at most 240 characters.")
  ),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  affectedPeople: z.number().int().min(0).max(1_000_000).nullable().optional(),
  injuredPeople: z.number().int().min(0).max(1_000_000).nullable().optional(),
  trappedPeople: z.number().int().min(0).max(1_000_000).nullable().optional(),
  requiredResources: z.array(z.string().trim().min(1).max(80)).max(20).default([])
});

/**
 * Operator-authenticated incident creation schema (POST /api/incidents).
 */
export const CreateIncidentSchema = z.object({
  externalId: z.string().trim().max(64).optional(),
  originalMessage: z.string().trim().min(1).max(MAX_REPORT_MESSAGE_LENGTH),
  detectedLanguage: z.string().trim().min(1).max(64).default("Unknown"),
  languageConfidence: z.number().min(0).max(1).optional(),
  incidentType: z.string().trim().max(120).nullable().optional(),
  locationName: z.string().trim().max(240).nullable().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  peopleAffected: z.number().int().min(0).nullable().optional(),
  peopleInjured: z.number().int().min(0).nullable().optional(),
  peopleTrapped: z.number().int().min(0).nullable().optional(),
  resourcesNeeded: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  urgency: UrgencyLevelSchema.default("unknown"),
  priority: PrioritySchema.default("low"),
  priorityReason: z.string().trim().max(500).optional(),
  aiConfidence: z.number().min(0).max(1).default(0),
  verificationStatus: ReportStatusSchema.default("awaiting_verification"),
  verificationReasons: z.array(z.string().trim().max(300)).max(20).default([]),
  evidence: z.array(EvidenceItemSchema).max(30).default([]),
  incidentStatus: IncidentStatusSchema.default("active"),
  processingStatus: ProcessingStatusSchema.default("completed"),
  processingError: z.string().max(500).nullable().optional(),
  isSimulated: z.boolean().default(false)
});

/**
 * Operator-authenticated incident update/verification schema (PATCH /api/incidents/[id]).
 */
export const PatchIncidentSchema = z
  .object({
    action: z.enum(["confirmed", "edited", "rejected", "requested_info", "status", "ai_analyzed"]),
    operatorId: z.string().trim().max(64).optional(),
    reason: z.string().trim().max(500).optional(),
    expectedUpdatedAt: z.string().trim().max(64).optional(),
    fields: z
      .object({
        detectedLanguage: z.string().trim().max(64).optional(),
        languageConfidence: z.number().min(0).max(1).optional(),
        incidentType: z.string().trim().max(120).nullable().optional(),
        location: z.string().trim().max(240).nullable().optional(),
        affectedPeople: z.number().int().min(0).nullable().optional(),
        injuredPeople: z.number().int().min(0).nullable().optional(),
        trappedPeople: z.number().int().min(0).nullable().optional(),
        requiredResources: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
        urgency: UrgencyLevelSchema.optional(),
        priority: PrioritySchema.optional(),
        priorityExplanation: z.string().trim().max(500).optional(),
        confidenceScore: z.number().min(0).max(1).optional(),
        verificationReasons: z.array(z.string().trim().max(300)).max(20).optional(),
        evidence: z.array(EvidenceItemSchema).max(30).optional(),
        processingStatus: ProcessingStatusSchema.optional(),
        processingError: z.string().max(500).nullable().optional(),
        incidentStatus: IncidentStatusSchema.optional()
      })
      .optional()
  })
  .superRefine((val, ctx) => {
    if (
      (val.action === "rejected" || val.action === "requested_info") &&
      (!val.reason || val.reason.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A clear reason (at least 3 characters) is required when rejecting or requesting more information.",
        path: ["reason"]
      });
    }
  });

export const VerifyLocationSchema = z.object({
  extractedLocation: z.string().trim().max(240).nullable().optional(),
  status: z.enum(["verified", "rejected"]),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  operatorDecision: z.string().trim().max(300).optional(),
  operatorId: z.string().trim().max(64).optional(),
  persist: z.boolean().default(true)
});

export const DecideDuplicateSchema = z.object({
  candidateId: z.string().trim().min(1).max(64),
  decision: DuplicateDecisionSchema,
  operatorId: z.string().trim().max(64).optional()
});

export const DecideResourceSchema = z.object({
  recommendationId: z.string().trim().min(1).max(64),
  approvalStatus: ResourceApprovalStatusSchema.optional(),
  editedName: z.string().trim().min(1).max(120).optional(),
  editedQuantity: z.number().int().min(1).max(100_000).nullable().optional(),
  operatorNote: z.string().trim().max(400).nullable().optional(),
  operatorId: z.string().trim().max(64).optional()
});
