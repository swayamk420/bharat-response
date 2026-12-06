import { evaluatePriorityAndVerification, PriorityEvaluation } from "../priorityEngine";
import { PROMPT_VERSIONS } from "../prompts";
import { GeminiExtractionSchema } from "../schema";
import type { AnalyzedReportPayload } from "../geminiService";

export const PRIORITIZER_VERSION = PROMPT_VERSIONS.prioritizer;

export interface PrioritizerStageResult {
  ok: boolean;
  evaluation: PriorityEvaluation;
  error?: string;
}

export function runPrioritizerStage(
  extracted: AnalyzedReportPayload
): PrioritizerStageResult {
  if (extracted.processingStatus !== "completed") {
    return {
      ok: true,
      evaluation: {
        priority: extracted.priority,
        priorityExplanation: extracted.priorityExplanation,
        needsHumanVerification: true,
        verificationReasons: extracted.verificationReasons
      }
    };
  }

  const parsed = GeminiExtractionSchema.safeParse({
    detectedLanguage: extracted.detectedLanguage,
    languageConfidence: extracted.languageConfidence,
    incidentType: extracted.incidentType,
    location: extracted.location,
    affectedPeople: extracted.affectedPeople,
    injuredPeople: extracted.injuredPeople,
    trappedPeople: extracted.trappedPeople,
    requiredResources: extracted.requiredResources,
    urgency: extracted.urgency,
    aiConfidence: extracted.confidenceScore,
    isContradictory: Boolean(extracted.isContradictory),
    isSuspicious: Boolean(extracted.isSuspicious),
    contradictionOrSuspicionReason: extracted.contradictionOrSuspicionReason ?? null,
    evidence: extracted.evidence
  });

  if (!parsed.success) {
    return {
      ok: false,
      evaluation: {
        priority: "low",
        priorityExplanation: "Prioritizer fallback: extracted payload failed validation.",
        needsHumanVerification: true,
        verificationReasons: ["Prioritizer could not validate extraction payload."]
      },
      error: "Prioritizer validation failed"
    };
  }

  return {
    ok: true,
    evaluation: evaluatePriorityAndVerification(parsed.data)
  };
}
