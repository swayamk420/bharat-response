import type {
  DuplicateCandidate,
  PipelineAuditSummary,
  PipelineStageLog,
  Report,
  ResourceRecommendation
} from "@/types/emergency";
import type { AnalyzedReportPayload, GeminiServiceOptions } from "../geminiService";
import { EXTRACTOR_PROMPT_VERSION, runExtractorStage } from "./extractor";
import { PRIORITIZER_VERSION, runPrioritizerStage } from "./prioritizer";
import { DEDUPER_VERSION, findDuplicateCandidates } from "./deduper";
import { PLANNER_VERSION, runPlannerStage } from "./planner";
import { runAuditorStage } from "./auditor";

export interface MultiAgentPipelineResult {
  extracted: AnalyzedReportPayload;
  duplicates: DuplicateCandidate[];
  recommendations: ResourceRecommendation[];
  audit: PipelineAuditSummary;
}

/**
 * Modular 5-stage pipeline:
 * 1. Extractor (Gemini + Zod)
 * 2. Prioritizer (Deterministic rules)
 * 3. Deduper (Location + evidence candidates, never auto-merges)
 * 4. Planner (Operator-reviewable resource recommendations)
 * 5. Auditor (Cross-stage safety & evidence audit)
 *
 * Individual stage failures are isolated so the original report is never lost.
 */
export async function runMultiAgentPipeline(
  message: string,
  reportId: string,
  existingReports: Report[],
  options: GeminiServiceOptions & {
    availableResources?: Record<string, number>;
    latitude?: number | null;
    longitude?: number | null;
    locationVerificationStatus?: string;
  } = {}
): Promise<MultiAgentPipelineResult> {
  const stages: PipelineStageLog[] = [];

  // Stage 1: Extractor
  const extractorRes = await runExtractorStage(message, reportId, options);
  const extracted = extractorRes.payload;
  stages.push({
    stage: "extractor",
    promptVersion: EXTRACTOR_PROMPT_VERSION,
    status: extractorRes.ok ? "completed" : "failed",
    errorMessage: extractorRes.error
  });

  // Stage 2: Prioritizer
  try {
    const prioRes = runPrioritizerStage(extracted);
    extracted.priority = prioRes.evaluation.priority;
    extracted.priorityExplanation = prioRes.evaluation.priorityExplanation;
    extracted.needsHumanVerification =
      extracted.needsHumanVerification || prioRes.evaluation.needsHumanVerification;
    if (prioRes.evaluation.verificationReasons.length > 0) {
      extracted.verificationReasons = Array.from(
        new Set([
          ...extracted.verificationReasons,
          ...prioRes.evaluation.verificationReasons
        ])
      );
    }
    stages.push({
      stage: "prioritizer",
      promptVersion: PRIORITIZER_VERSION,
      status: prioRes.ok ? "completed" : "failed",
      errorMessage: prioRes.error
    });
  } catch (err) {
    stages.push({
      stage: "prioritizer",
      promptVersion: PRIORITIZER_VERSION,
      status: "failed",
      errorMessage: err instanceof Error ? err.message : "Prioritizer error"
    });
  }

  // Stage 3: Deduper
  let duplicates: DuplicateCandidate[] = [];
  try {
    duplicates = findDuplicateCandidates(
      {
        id: extracted.reportId,
        originalMessage: extracted.originalMessage,
        location: extracted.location,
        incidentType: extracted.incidentType,
        createdAt: extracted.processingTimestamp,
        evidence: extracted.evidence,
        latitude: options.latitude ?? null,
        longitude: options.longitude ?? null
      },
      existingReports
    );
    stages.push({
      stage: "deduper",
      promptVersion: DEDUPER_VERSION,
      status: "completed",
      summary: { candidateCount: duplicates.length }
    });
  } catch (err) {
    stages.push({
      stage: "deduper",
      promptVersion: DEDUPER_VERSION,
      status: "failed",
      errorMessage: err instanceof Error ? err.message : "Deduper error"
    });
  }

  // Stage 4: Planner
  let recommendations: ResourceRecommendation[] = [];
  try {
    recommendations = runPlannerStage({
      incidentId: extracted.reportId,
      incidentType: extracted.incidentType,
      priority: extracted.priority,
      verifiedLocation: extracted.location,
      affectedPeople: extracted.affectedPeople,
      injuredPeople: extracted.injuredPeople,
      trappedPeople: extracted.trappedPeople,
      requiredResources: extracted.requiredResources,
      availableResources: options.availableResources
    });
    stages.push({
      stage: "planner",
      promptVersion: PLANNER_VERSION,
      status: "completed",
      summary: { recommendationCount: recommendations.length }
    });
  } catch (err) {
    stages.push({
      stage: "planner",
      promptVersion: PLANNER_VERSION,
      status: "failed",
      errorMessage: err instanceof Error ? err.message : "Planner error"
    });
  }

  // Stage 5: Auditor
  const audit = runAuditorStage({
    extracted,
    duplicates,
    recommendations,
    stages,
    latitude: options.latitude ?? null,
    longitude: options.longitude ?? null,
    locationVerificationStatus: options.locationVerificationStatus
  });

  return {
    extracted,
    duplicates,
    recommendations,
    audit
  };
}
