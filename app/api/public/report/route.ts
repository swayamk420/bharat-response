import { NextRequest, NextResponse } from "next/server";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import {
  PublicReportSubmissionSchema,
  validateCoordinatePairInput
} from "@/lib/validation/incidentSchemas";
import { readJsonWithSizeLimit } from "@/lib/security";
import { getOrCreateRequestId, logEvent } from "@/lib/observability/logger";
import { runMultiAgentPipeline } from "@/lib/ai/pipeline/orchestrator";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  createIncidentWithLog,
  createNotificationDb,
  listRecentDedupeCandidates,
  saveDuplicateCandidatesDb,
  savePipelineLogsDb,
  saveResourceRecommendationsDb
} from "@/lib/supabase/dbService";

const MAX_PUBLIC_BODY_BYTES = 16_384;

export function isSpamLikeMessage(text: string): boolean {
  if (/(.)\1{15,}/.test(text)) {
    return true;
  }
  const urlMatches = text.match(/https?:\/\//gi);
  if (urlMatches && urlMatches.length > 3) {
    return true;
  }
  return false;
}

export async function POST(request: NextRequest) {
  const requestId = getOrCreateRequestId(request.headers);
  const rl = await checkRateLimitDistributed(`public-report:${getClientIp(request.headers)}`, 10, 60_000);
  if (!rl.allowed) {
    logEvent("warn", "api.public_report.rate_limited", { requestId });
    return NextResponse.json(
      { error: "Too many submissions. Please wait a moment before retrying.", requestId },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds), "x-request-id": requestId } }
    );
  }

  const bodyRes = await readJsonWithSizeLimit(request, MAX_PUBLIC_BODY_BYTES);
  if (!bodyRes.ok) {
    if (bodyRes.status === 413) {
      return NextResponse.json({ error: bodyRes.error }, { status: 413 });
    }
    return NextResponse.json({ error: bodyRes.error }, { status: 400 });
  }

  const parsed = PublicReportSubmissionSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid report submission." },
      { status: 400 }
    );
  }

  if (isSpamLikeMessage(parsed.data.message)) {
    return NextResponse.json(
      { error: "Report rejected by automated spam filter. Please provide a clear description." },
      { status: 400 }
    );
  }

  const coordCheck = validateCoordinatePairInput(parsed.data.latitude, parsed.data.longitude);
  if (!coordCheck.valid) {
    return NextResponse.json(
      { error: "Invalid latitude or longitude coordinates." },
      { status: 400 }
    );
  }
  const hasCoords = coordCheck.hasCoords;

  const reportId =
    parsed.data.reportId && parsed.data.reportId.length > 0
      ? parsed.data.reportId
      : `REP-${Math.floor(1000 + Math.random() * 9000)}`;

  try {
    const sb = getSupabaseServerClient();
    const { data: existingRow } = await sb
      .from("incidents")
      .select(
        "external_id,detected_language,priority,latitude,longitude,location_verification_status,processing_status"
      )
      .eq("external_id", reportId)
      .maybeSingle();

    if (existingRow) {
      logEvent("info", "api.public_report.idempotent_replay", {
        requestId,
        referenceId: existingRow.external_id || reportId
      });
      return NextResponse.json(
        {
          ok: true,
          referenceId: existingRow.external_id || reportId,
          detectedLanguage: existingRow.detected_language || "Unknown",
          priority: existingRow.priority || "low",
          hasCoordinates:
            existingRow.latitude !== null && existingRow.longitude !== null,
          locationVerificationStatus:
            existingRow.location_verification_status || "unverified",
          processingStatus: existingRow.processing_status || "completed"
        },
        { status: 200, headers: { "x-request-id": requestId } }
      );
    }
  } catch (err) {
    logEvent("warn", "api.public_report.idempotency_check_failed", {
      requestId,
      error: err instanceof Error ? err.message : "Pre-check failed"
    });
  }

  const existingRes = await listRecentDedupeCandidates(24);
  const existingReports = existingRes.ok && existingRes.data ? existingRes.data : [];

  const lat = hasCoords ? parsed.data.latitude ?? null : null;
  const lon = hasCoords ? parsed.data.longitude ?? null : null;

  const pipeline = await runMultiAgentPipeline(
    parsed.data.message,
    reportId,
    existingReports,
    {
      latitude: lat,
      longitude: lon,
      locationVerificationStatus: hasCoords ? "unverified" : undefined
    }
  );

  const finalResources = Array.from(
    new Set([
      ...(pipeline.extracted.requiredResources || []),
      ...(parsed.data.requiredResources || [])
    ])
  );

  const dbRes = await createIncidentWithLog({
    externalId: pipeline.extracted.reportId,
    originalMessage: pipeline.extracted.originalMessage,
    detectedLanguage: pipeline.extracted.detectedLanguage,
    languageConfidence: pipeline.extracted.languageConfidence,
    incidentType: parsed.data.incidentType || pipeline.extracted.incidentType || null,
    locationName: parsed.data.locationName,
    latitude: lat,
    longitude: lon,
    peopleAffected:
      parsed.data.affectedPeople ?? pipeline.extracted.affectedPeople ?? null,
    peopleInjured:
      parsed.data.injuredPeople ?? pipeline.extracted.injuredPeople ?? null,
    peopleTrapped:
      parsed.data.trappedPeople ?? pipeline.extracted.trappedPeople ?? null,
    resourcesNeeded: finalResources,
    urgency: pipeline.extracted.urgency,
    priority: pipeline.extracted.priority,
    priorityReason: pipeline.extracted.priorityExplanation,
    aiConfidence: pipeline.extracted.confidenceScore,
    verificationStatus: "awaiting_verification",
    verificationReasons: pipeline.extracted.verificationReasons,
    evidence: pipeline.extracted.evidence,
    processingStatus: pipeline.extracted.processingStatus,
    processingError: pipeline.extracted.processingError,
    isSimulated: false
  });

  if (!dbRes.ok || !dbRes.data?.report) {
    return NextResponse.json(
      { error: dbRes.error || "Unable to store citizen report." },
      { status: 503 }
    );
  }

  const dbId = dbRes.data.report.id;
  const [dupRes, recRes, logRes, notifRes] = await Promise.all([
    saveDuplicateCandidatesDb(dbId, pipeline.duplicates),
    saveResourceRecommendationsDb(dbId, pipeline.recommendations),
    savePipelineLogsDb(dbId, pipeline.audit.stages, pipeline.audit),
    createNotificationDb({
      incidentId: dbId,
      relatedExternalId: pipeline.extracted.reportId,
      relatedType: "report",
      title: `New Citizen Report (${pipeline.extracted.priority.toUpperCase()})`,
      message: `${parsed.data.incidentType || pipeline.extracted.incidentType || "Incident"} reported${parsed.data.locationName || pipeline.extracted.location ? ` near ${parsed.data.locationName || pipeline.extracted.location}` : ""}.`,
      notificationType:
        pipeline.extracted.priority === "critical" ? "critical_report" : "new_report",
      level:
        pipeline.extracted.priority === "critical" || pipeline.extracted.priority === "high"
          ? "warning"
          : "info",
      isDemo: false
    })
  ]);

  const secondaryResults: Array<{ target: string; ok: boolean; code?: string }> = [
    { target: "duplicate_candidates", ok: dupRes.ok, code: dupRes.code },
    { target: "resource_recommendations", ok: recRes.ok, code: recRes.code },
    { target: "pipeline_logs", ok: logRes.ok, code: logRes.code },
    { target: "notifications", ok: notifRes.ok, code: notifRes.code }
  ];
  for (const r of secondaryResults) {
    if (!r.ok) {
      logEvent("warn", "api.public_report.secondary_write_failed", {
        requestId,
        incidentId: dbId,
        target: r.target,
        code: r.code
      });
    }
  }

  return NextResponse.json(
    {
      ok: true,
      referenceId: pipeline.extracted.reportId,
      detectedLanguage: pipeline.extracted.detectedLanguage,
      priority: pipeline.extracted.priority,
      hasCoordinates: lat !== null && lon !== null,
      locationVerificationStatus: "unverified",
      processingStatus: pipeline.extracted.processingStatus
    },
    { status: 201, headers: { "x-request-id": requestId } }
  );
}
