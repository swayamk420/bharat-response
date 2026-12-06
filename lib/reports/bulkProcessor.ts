import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeCitizenReport, AnalyzedReportPayload } from "../ai/geminiService";
import { checkRateLimitDistributed, getClientIp } from "../rateLimit";
import { requireOperatorApi } from "../auth/operatorAuth";
import {
  MAX_BULK_REPORTS,
  MAX_REPORT_MESSAGE_LENGTH,
  readJsonWithSizeLimit
} from "../security";
import { createIncidentWithLog } from "../supabase/dbService";
import { getSupabaseServerClient } from "../supabase/server";
import { getOrCreateRequestId, logEvent } from "../observability/logger";

const SingleBulkItemSchema = z.object({
  id: z.string().trim().max(64).optional(),
  message: z
    .string()
    .trim()
    .min(1, "Report message is required.")
    .max(
      MAX_REPORT_MESSAGE_LENGTH,
      `Message must be at most ${MAX_REPORT_MESSAGE_LENGTH} characters.`
    )
});

const BulkEnvelopeSchema = z.object({
  reports: z.array(z.unknown()).min(1, "At least one report is required.").max(MAX_BULK_REPORTS),
  persist: z.boolean().optional().default(false)
});

export interface BulkProcessorDeps {
  requireOperator?: typeof requireOperatorApi;
  analyzeFn?: typeof analyzeCitizenReport;
  getSupabaseClient?: typeof getSupabaseServerClient;
  createIncidentFn?: typeof createIncidentWithLog;
}

export async function processBulkReportsRequest(
  request: NextRequest,
  deps: BulkProcessorDeps = {}
): Promise<NextResponse> {
  const requestId = getOrCreateRequestId(request.headers);
  const authFn = deps.requireOperator ?? requireOperatorApi;
  const auth = await authFn(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`analyze-bulk:${getClientIp(request.headers)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many bulk AI requests. Please wait a moment.", requestId },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds), "x-request-id": requestId } }
    );
  }

  const bodyRes = await readJsonWithSizeLimit(request, 262_144);
  if (!bodyRes.ok) {
    return NextResponse.json({ error: bodyRes.error, requestId }, { status: bodyRes.status });
  }

  const envelope = BulkEnvelopeSchema.safeParse(bodyRes.data);
  if (!envelope.success) {
    return NextResponse.json(
      {
        error: envelope.error.issues[0]?.message || "Invalid bulk report request.",
        issues: envelope.error.issues,
        requestId
      },
      { status: 400 }
    );
  }

  const analyzeFn = deps.analyzeFn ?? analyzeCitizenReport;
  const getSb = deps.getSupabaseClient ?? getSupabaseServerClient;
  const createInc = deps.createIncidentFn ?? createIncidentWithLog;

  const settled = await Promise.allSettled(
    envelope.data.reports.map(
      async (rawItem, index): Promise<AnalyzedReportPayload & { persistedId?: string; idempotentReplay?: boolean }> => {
        const parsedItem = SingleBulkItemSchema.safeParse(rawItem);
        const fallbackRawMsg =
          rawItem && typeof rawItem === "object" && "message" in rawItem
            ? String((rawItem as { message?: unknown }).message ?? "")
            : "";
        const fallbackId =
          rawItem &&
          typeof rawItem === "object" &&
          "id" in rawItem &&
          typeof (rawItem as { id?: unknown }).id === "string"
            ? (rawItem as { id: string }).id.trim().slice(0, 64)
            : `REP-ERR-${index + 1}`;

        if (!parsedItem.success) {
          return {
            reportId: fallbackId || `REP-ERR-${index + 1}`,
            originalMessage: fallbackRawMsg,
            detectedLanguage: "Unknown",
            languageConfidence: 0,
            incidentType: null,
            location: null,
            affectedPeople: null,
            injuredPeople: null,
            trappedPeople: null,
            requiredResources: [],
            urgency: "unknown",
            priority: "low",
            priorityExplanation:
              parsedItem.error.issues[0]?.message || "Invalid item in bulk batch; skipped.",
            confidenceScore: 0,
            needsHumanVerification: true,
            verificationReasons: [parsedItem.error.issues[0]?.message || "Invalid message."],
            evidence: [],
            processingStatus: "failed",
            processingTimestamp: new Date().toISOString(),
            processingError: parsedItem.error.issues[0]?.message || "Validation failed."
          };
        }

        const id =
          parsedItem.data.id && parsedItem.data.id.length > 0
            ? parsedItem.data.id
            : `REP-${Math.floor(1000 + Math.random() * 9000)}-${index + 1}`;

        if (envelope.data.persist && parsedItem.data.id) {
          try {
            const sb = getSb();
            const { data: existing } = await sb
              .from("incidents")
              .select("*")
              .eq("external_id", id)
              .maybeSingle();
            if (existing) {
              return {
                reportId: id,
                persistedId: String(existing.id),
                idempotentReplay: true,
                originalMessage: String(existing.original_message),
                detectedLanguage: existing.detected_language || "Unknown",
                languageConfidence: Number(existing.language_confidence ?? 0),
                incidentType: existing.incident_type ?? null,
                location: existing.location_name ?? null,
                affectedPeople: existing.people_affected ?? null,
                injuredPeople: existing.people_injured ?? null,
                trappedPeople: existing.people_trapped ?? null,
                requiredResources: Array.isArray(existing.resources_needed) ? existing.resources_needed : [],
                urgency: existing.urgency || "unknown",
                priority: existing.priority || "low",
                priorityExplanation: existing.priority_reason || "Existing record returned (idempotent).",
                confidenceScore: Number(existing.ai_confidence ?? 0),
                needsHumanVerification: existing.verification_status !== "verified",
                verificationReasons: Array.isArray(existing.verification_reasons) ? existing.verification_reasons : [],
                evidence: Array.isArray(existing.evidence) ? existing.evidence : [],
                processingStatus: existing.processing_status || "completed",
                processingTimestamp: existing.updated_at || new Date().toISOString(),
                processingError: existing.processing_error ?? null
              };
            }
          } catch {
            // Continue to analysis if pre-check fails
          }
        }

        const analyzed = await analyzeFn(parsedItem.data.message, id);

        if (envelope.data.persist) {
          const saved = await createInc({
            externalId: analyzed.reportId,
            originalMessage: analyzed.originalMessage,
            detectedLanguage: analyzed.detectedLanguage,
            languageConfidence: analyzed.languageConfidence,
            incidentType: analyzed.incidentType,
            locationName: analyzed.location,
            peopleAffected: analyzed.affectedPeople,
            peopleInjured: analyzed.injuredPeople,
            peopleTrapped: analyzed.trappedPeople,
            resourcesNeeded: analyzed.requiredResources,
            urgency: analyzed.urgency,
            priority: analyzed.priority,
            priorityReason: analyzed.priorityExplanation,
            aiConfidence: analyzed.confidenceScore,
            verificationStatus: "awaiting_verification",
            verificationReasons: analyzed.verificationReasons,
            evidence: analyzed.evidence,
            processingStatus: analyzed.processingStatus,
            processingError: analyzed.processingError,
            operatorId: auth.operator.email
          });
          if (saved.ok && saved.data?.report) {
            return { ...analyzed, persistedId: saved.data.report.id };
          }
        }

        return analyzed;
      }
    )
  );

  const results: Array<AnalyzedReportPayload & { persistedId?: string; idempotentReplay?: boolean }> =
    settled.map((entry, index) => {
      if (entry.status === "fulfilled") {
        return entry.value;
      }
      const rawItem = envelope.data.reports[index];
      const msg =
        rawItem && typeof rawItem === "object" && "message" in rawItem
          ? String((rawItem as { message?: unknown }).message ?? "")
          : "";
      return {
        reportId: `REP-ERR-${index + 1}`,
        originalMessage: msg,
        detectedLanguage: "Unknown",
        languageConfidence: 0,
        incidentType: null,
        location: null,
        affectedPeople: null,
        injuredPeople: null,
        trappedPeople: null,
        requiredResources: [],
        urgency: "unknown",
        priority: "low",
        priorityExplanation:
          "Unexpected server error during bulk processing; preserved for manual review.",
        confidenceScore: 0,
        needsHumanVerification: true,
        verificationReasons: ["AI processing failed unexpectedly."],
        evidence: [],
        processingStatus: "failed",
        processingTimestamp: new Date().toISOString(),
        processingError: "Unexpected processing error."
      };
    });

  const completedCount = results.filter((r) => r.processingStatus === "completed").length;
  const failedCount = results.length - completedCount;

  logEvent("info", "api.reports.analyze_bulk", {
    requestId,
    total: results.length,
    completed: completedCount,
    failed: failedCount,
    persisted: envelope.data.persist
  });

  return NextResponse.json(
    {
      results,
      summary: {
        total: results.length,
        completed: completedCount,
        failed: failedCount
      },
      requestId
    },
    { status: 200, headers: { "x-request-id": requestId } }
  );
}
