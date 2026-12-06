import { GeminiExtraction } from "./schema";
import { Priority } from "@/types/emergency";

export const AI_CONFIDENCE_THRESHOLD = 0.7;

export interface PriorityEvaluation {
  priority: Priority;
  priorityExplanation: string;
  needsHumanVerification: boolean;
  verificationReasons: string[];
}

function hasSupportingEvidence(
  extraction: GeminiExtraction,
  fieldName: string
): boolean {
  return extraction.evidence.some(
    (item) =>
      item.fieldName.toLowerCase() === fieldName.toLowerCase() &&
      typeof item.supportingText === "string" &&
      item.supportingText.trim().length > 0
  );
}

/**
 * Deterministic priority & human-verification engine.
 * Never delegates final priority solely to Gemini's urgency label.
 */
export function evaluatePriorityAndVerification(
  extraction: GeminiExtraction
): PriorityEvaluation {
  const verificationReasons: string[] = [];

  if (!extraction.location) {
    verificationReasons.push("Location is unclear or missing.");
  }
  if (!extraction.incidentType) {
    verificationReasons.push("Incident type is missing.");
  }
  if (
    extraction.affectedPeople === null &&
    extraction.injuredPeople === null &&
    extraction.trappedPeople === null
  ) {
    verificationReasons.push("Number of affected, injured, or trapped people is unknown.");
  }
  if (extraction.aiConfidence < AI_CONFIDENCE_THRESHOLD) {
    verificationReasons.push(
      `AI confidence (${extraction.aiConfidence.toFixed(2)}) is below threshold (${AI_CONFIDENCE_THRESHOLD.toFixed(2)}).`
    );
  }
  if (extraction.isContradictory) {
    verificationReasons.push(
      extraction.contradictionOrSuspicionReason ||
        "Extracted information contains contradictory details."
    );
  }
  if (extraction.isSuspicious) {
    verificationReasons.push(
      extraction.contradictionOrSuspicionReason ||
        "Message appears suspicious or unreliable."
    );
  }
  if (
    (extraction.location && !hasSupportingEvidence(extraction, "location")) ||
    (extraction.trappedPeople !== null &&
      extraction.trappedPeople > 0 &&
      !hasSupportingEvidence(extraction, "trappedPeople"))
  ) {
    verificationReasons.push("Insufficient supporting text evidence for key extracted fields.");
  }
  if (
    extraction.trappedPeople !== null &&
    extraction.affectedPeople !== null &&
    extraction.trappedPeople > extraction.affectedPeople
  ) {
    verificationReasons.push(
      "Contradictory counts: trapped people exceeds total affected people."
    );
  }
  if (
    extraction.injuredPeople !== null &&
    extraction.affectedPeople !== null &&
    extraction.injuredPeople > extraction.affectedPeople
  ) {
    verificationReasons.push(
      "Contradictory counts: injured people exceeds total affected people."
    );
  }

  const trapped = extraction.trappedPeople ?? 0;
  const injured = extraction.injuredPeople ?? 0;
  const affected = extraction.affectedPeople ?? 0;
  const hasReliableEvidence =
    !extraction.isContradictory &&
    !extraction.isSuspicious &&
    extraction.aiConfidence >= 0.5;

  let priority: Priority;
  let priorityExplanation: string;

  if (
    hasReliableEvidence &&
    (trapped > 0 || injured >= 5 || affected >= 50)
  ) {
    priority = "critical";
    const factors: string[] = [];
    if (trapped > 0) factors.push(`${trapped} trapped`);
    if (injured >= 5) factors.push(`${injured} injured`);
    if (affected >= 50) factors.push(`${affected} affected`);
    priorityExplanation = `Critical priority assigned by deterministic rules based on validated life-safety indicators (${factors.join(", ")}).`;
  } else if (
    hasReliableEvidence &&
    (injured >= 1 ||
      affected >= 10 ||
      (extraction.urgency === "immediate" && extraction.aiConfidence >= AI_CONFIDENCE_THRESHOLD))
  ) {
    priority = "high";
    priorityExplanation =
      "High priority assigned due to validated injuries, significant affected population (>=10), or high-confidence immediate urgency.";
  } else if (
    affected >= 1 ||
    extraction.requiredResources.length > 0 ||
    extraction.urgency === "high" ||
    extraction.urgency === "moderate"
  ) {
    priority = "medium";
    priorityExplanation =
      "Medium priority assigned based on moderate urgency, resource request, or limited affected count.";
  } else {
    priority = "low";
    priorityExplanation =
      "Low priority assigned because no immediate threat to life, injuries, or trapped persons were substantiated.";
  }

  return {
    priority,
    priorityExplanation,
    needsHumanVerification: verificationReasons.length > 0,
    verificationReasons
  };
}
