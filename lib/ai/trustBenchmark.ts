import { GeminiExtractionSchema } from "./schema";
import { evaluatePriorityAndVerification } from "./priorityEngine";
import { runAuditorStage } from "./pipeline/auditor";
import { findDuplicateCandidates } from "./pipeline/deduper";
import type { Language, Priority } from "@/types/emergency";
import {
  TRUST_DUPLICATE_BENCHMARK,
  TRUST_EVALUATION_DATASET,
  type TrustBenchmarkCase,
  type TrustDuplicatePairCase,
  type TrustGroundTruth
} from "./trustBenchmarkData";

export {
  TRUST_DUPLICATE_BENCHMARK,
  TRUST_EVALUATION_DATASET,
  type TrustBenchmarkCase,
  type TrustDuplicatePairCase,
  type TrustGroundTruth
};

export const TRUST_BENCHMARK_VERSION = "trust-benchmark-v1.1";

export interface TrustCaseResult {
  id: string;
  language: Language;
  schemaValid: boolean;
  aiPriority: Priority;
  humanPriority: Priority;
  priorityMatch: boolean;
  nonNullMatched: number;
  nonNullTotal: number;
  nullPreserved: number;
  nullTotal: number;
  hallucinations: number;
  auditFlagged: boolean;
}

export interface TrustBenchmarkSummary {
  version: string;
  sampleSize: number;
  schemaValidCount: number;
  schemaValidRate: number;
  nonNullFieldsEvaluated: number;
  fieldAccuracyRate: number;
  nullFieldsEvaluated: number;
  nullPreservationRate: number;
  hallucinatedFields: number;
  totalFieldsEvaluated: number;
  hallucinationRate: number;
  priorityAgreementRate: number;
  locationAccuracyRate: number;
  duplicatePairCount: number;
  duplicateAccuracyRate: number;
  duplicatePrecisionRate: number;
  duplicateRecallRate: number;
  falsePositiveRate: number;
  limitations: string[];
  cases: TrustCaseResult[];
}


function valuesMatch(a: string | number | null, b: string | number | null): boolean {
  if (a === null || b === null) return false;
  if (typeof a === "number" && typeof b === "number") return a === b;
  return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}


export function runTrustBenchmark(
  dataset: TrustBenchmarkCase[] = TRUST_EVALUATION_DATASET,
  duplicateCases: TrustDuplicatePairCase[] = TRUST_DUPLICATE_BENCHMARK
): TrustBenchmarkSummary {
  let schemaValidCount = 0;
  let nonNullMatchedTotal = 0;
  let nonNullFieldsEvaluated = 0;
  let nullPreservedTotal = 0;
  let nullFieldsEvaluated = 0;
  let hallucinatedFields = 0;
  let totalFieldsEvaluated = 0;
  let priorityMatches = 0;
  let locationMatches = 0;
  let falsePositiveEscalations = 0;
  let negativeEscalationOpportunities = 0;

  const trackedFields: Array<keyof Omit<TrustGroundTruth, "priority">> = [
    "incidentType",
    "location",
    "affectedPeople",
    "injuredPeople",
    "trappedPeople"
  ];

  const cases: TrustCaseResult[] = dataset.map((item) => {
    const parsed = GeminiExtractionSchema.safeParse(item.aiOutput);
    const schemaValid = parsed.success;
    if (schemaValid) schemaValidCount += 1;

    const evalRes = evaluatePriorityAndVerification(item.aiOutput);
    const auditRes = runAuditorStage({
      extracted: {
        reportId: item.id,
        originalMessage: item.message,
        detectedLanguage: item.aiOutput.detectedLanguage,
        languageConfidence: item.aiOutput.languageConfidence,
        incidentType: item.aiOutput.incidentType,
        location: item.aiOutput.location,
        affectedPeople: item.aiOutput.affectedPeople,
        injuredPeople: item.aiOutput.injuredPeople,
        trappedPeople: item.aiOutput.trappedPeople,
        requiredResources: item.aiOutput.requiredResources,
        urgency: item.aiOutput.urgency,
        priority: evalRes.priority,
        priorityExplanation: evalRes.priorityExplanation,
        confidenceScore: item.aiOutput.aiConfidence,
        needsHumanVerification: evalRes.needsHumanVerification,
        verificationReasons: evalRes.verificationReasons,
        isContradictory: item.aiOutput.isContradictory,
        isSuspicious: item.aiOutput.isSuspicious,
        contradictionOrSuspicionReason: item.aiOutput.contradictionOrSuspicionReason,
        evidence: item.aiOutput.evidence,
        processingStatus: "completed",
        processingTimestamp: "2026-12-05T00:00:00.000Z",
        processingError: null
      },
      duplicates: [],
      recommendations: [],
      stages: [],
      auditedAt: "2026-12-05T00:00:00.000Z"
    });

    let nonNullMatched = 0;
    let nonNullTotal = 0;
    let nullPreserved = 0;
    let nullTotal = 0;
    let hallucinations = 0;

    for (const field of trackedFields) {
      const truthVal = item.groundTruth[field];
      const predVal = item.aiOutput[field];
      totalFieldsEvaluated += 1;

      if (truthVal === null) {
        nullTotal += 1;
        nullFieldsEvaluated += 1;
        if (predVal === null) {
          nullPreserved += 1;
          nullPreservedTotal += 1;
        } else {
          // Invented a non-null value when ground truth is unknown/null
          hallucinations += 1;
          hallucinatedFields += 1;
        }
      } else {
        nonNullTotal += 1;
        nonNullFieldsEvaluated += 1;
        if (valuesMatch(predVal, truthVal)) {
          nonNullMatched += 1;
          nonNullMatchedTotal += 1;
        } else if (predVal !== null) {
          // Incorrect non-null value predicted
          hallucinations += 1;
          hallucinatedFields += 1;
        }
      }
    }

    const priorityMatch = evalRes.priority === item.groundTruth.priority;
    if (priorityMatch) priorityMatches += 1;

    const locTruth = item.groundTruth.location;
    const locPred = item.aiOutput.location;
    if ((locTruth === null && locPred === null) || valuesMatch(locPred, locTruth)) {
      locationMatches += 1;
    }

    if (item.groundTruth.priority === "low") {
      negativeEscalationOpportunities += 1;
      if (evalRes.priority === "high" || evalRes.priority === "critical") {
        falsePositiveEscalations += 1;
      }
    }

    return {
      id: item.id,
      language: item.language,
      schemaValid,
      aiPriority: evalRes.priority,
      humanPriority: item.groundTruth.priority,
      priorityMatch,
      nonNullMatched,
      nonNullTotal,
      nullPreserved,
      nullTotal,
      hallucinations,
      auditFlagged: auditRes.flaggedForHumanReview
    };
  });

  let dupCorrect = 0;
  let dupTp = 0;
  let dupFp = 0;
  let dupFn = 0;
  let dupNegativeTotal = 0;

  for (const pair of duplicateCases) {
    const found = findDuplicateCandidates(pair.target, [pair.candidate]);
    const predictedDuplicate = found.length > 0;
    if (predictedDuplicate === pair.expectedDuplicate) dupCorrect += 1;
    if (pair.expectedDuplicate && predictedDuplicate) dupTp += 1;
    if (!pair.expectedDuplicate) {
      dupNegativeTotal += 1;
      if (predictedDuplicate) dupFp += 1;
    }
    if (pair.expectedDuplicate && !predictedDuplicate) dupFn += 1;
  }

  const sampleSize = dataset.length;
  const duplicatePairCount = duplicateCases.length;
  const totalNegativeOpportunities = negativeEscalationOpportunities + dupNegativeTotal;
  const totalFalsePositives = falsePositiveEscalations + dupFp;

  return {
    version: TRUST_BENCHMARK_VERSION,
    sampleSize,
    schemaValidCount,
    schemaValidRate: sampleSize > 0 ? Number(((schemaValidCount / sampleSize) * 100).toFixed(1)) : 0,
    nonNullFieldsEvaluated,
    fieldAccuracyRate:
      nonNullFieldsEvaluated > 0
        ? Number(((nonNullMatchedTotal / nonNullFieldsEvaluated) * 100).toFixed(1))
        : 0,
    nullFieldsEvaluated,
    nullPreservationRate:
      nullFieldsEvaluated > 0
        ? Number(((nullPreservedTotal / nullFieldsEvaluated) * 100).toFixed(1))
        : 0,
    hallucinatedFields,
    totalFieldsEvaluated,
    hallucinationRate:
      totalFieldsEvaluated > 0
        ? Number(((hallucinatedFields / totalFieldsEvaluated) * 100).toFixed(1))
        : 0,
    priorityAgreementRate:
      sampleSize > 0 ? Number(((priorityMatches / sampleSize) * 100).toFixed(1)) : 0,
    locationAccuracyRate:
      sampleSize > 0 ? Number(((locationMatches / sampleSize) * 100).toFixed(1)) : 0,
    duplicatePairCount,
    duplicateAccuracyRate:
      duplicatePairCount > 0 ? Number(((dupCorrect / duplicatePairCount) * 100).toFixed(1)) : 0,
    duplicatePrecisionRate:
      dupTp + dupFp > 0 ? Number(((dupTp / (dupTp + dupFp)) * 100).toFixed(1)) : 100,
    duplicateRecallRate:
      dupTp + dupFn > 0 ? Number(((dupTp / (dupTp + dupFn)) * 100).toFixed(1)) : 100,
    falsePositiveRate:
      totalNegativeOpportunities > 0
        ? Number(((totalFalsePositives / totalNegativeOpportunities) * 100).toFixed(1))
        : 0,
    limitations: [
      "Evaluation uses a 24-case multilingual synthetic extraction dataset and 6-pair duplicate benchmark; live field accuracy can differ on unseen regional dialects.",
      "Extraction metrics measure deterministic schema validation, priority rules, auditor checks, and deduplication logic against labelled fixtures rather than live Gemini API responses.",
      "Resource availability defaults to 'Availability unknown' unless an operator-connected live inventory map is supplied."
    ],
    cases
  };
}
