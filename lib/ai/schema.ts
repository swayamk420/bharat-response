import { z } from "zod";
import { MAX_BULK_REPORTS, MAX_REPORT_MESSAGE_LENGTH } from "../security";

export const DetectedLanguageSchema = z.enum([
  "Hindi",
  "Romanized Hindi",
  "Bengali",
  "Romanized Bengali",
  "English",
  "Mixed Hindi-English",
  "Mixed Bengali-English",
  "Mixed Hindi-Bengali-English",
  "Mixed",
  "Unknown"
]);

export const UrgencySchema = z.enum([
  "immediate",
  "high",
  "moderate",
  "low",
  "unknown"
]);

export const ExtractionEvidenceSchema = z.object({
  fieldName: z.string().trim().min(1),
  extractedValue: z.union([
    z.string(),
    z.number(),
    z.array(z.string()),
    z.null()
  ]),
  supportingText: z.string().nullable(),
  explanation: z.string().trim().min(1)
});

export const GeminiExtractionSchema = z.object({
  detectedLanguage: DetectedLanguageSchema,
  languageConfidence: z.number().min(0).max(1),
  incidentType: z.string().trim().min(1).nullable(),
  location: z.string().trim().min(1).nullable(),
  affectedPeople: z.number().int().min(0).nullable(),
  injuredPeople: z.number().int().min(0).nullable(),
  trappedPeople: z.number().int().min(0).nullable(),
  requiredResources: z.array(z.string().trim().min(1)),
  urgency: UrgencySchema,
  aiConfidence: z.number().min(0).max(1),
  isContradictory: z.boolean(),
  isSuspicious: z.boolean(),
  contradictionOrSuspicionReason: z.string().nullable(),
  evidence: z.array(ExtractionEvidenceSchema)
});

export type GeminiExtraction = z.infer<typeof GeminiExtractionSchema>;

export const AnalyzeReportRequestSchema = z.object({
  reportId: z.string().trim().min(1).max(64).optional(),
  message: z
    .string()
    .trim()
    .min(1, "Citizen report message is required.")
    .max(
      MAX_REPORT_MESSAGE_LENGTH,
      `Message cannot exceed ${MAX_REPORT_MESSAGE_LENGTH} characters.`
    )
});

export const BulkAnalyzeRequestSchema = z.object({
  reports: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(64).optional(),
        message: z
          .string()
          .trim()
          .min(1, "Citizen report message is required.")
          .max(
            MAX_REPORT_MESSAGE_LENGTH,
            `Message cannot exceed ${MAX_REPORT_MESSAGE_LENGTH} characters.`
          )
      })
    )
    .min(1, "At least one report is required.")
    .max(MAX_BULK_REPORTS, `Maximum ${MAX_BULK_REPORTS} reports per batch.`)
});
