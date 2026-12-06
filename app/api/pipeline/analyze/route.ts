import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { MAX_REPORT_MESSAGE_LENGTH, readJsonWithSizeLimit } from "@/lib/security";
import { isValidCoordinatePair } from "@/lib/geocoding/nominatim";
import { runMultiAgentPipeline } from "@/lib/ai/pipeline/orchestrator";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import {
  createIncidentWithLog,
  listRecentDedupeCandidates,
  saveDuplicateCandidatesDb,
  savePipelineLogsDb,
  saveResourceRecommendationsDb
} from "@/lib/supabase/dbService";

const PipelineAnalyzeSchema = z.object({
  message: z.string().trim().min(1).max(MAX_REPORT_MESSAGE_LENGTH),
  reportId: z.string().trim().max(64).optional(),
  incidentType: z.string().trim().max(120).nullable().optional(),
  locationName: z.string().trim().max(240).nullable().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  affectedPeople: z.number().int().min(0).nullable().optional(),
  injuredPeople: z.number().int().min(0).nullable().optional(),
  trappedPeople: z.number().int().min(0).nullable().optional(),
  requiredResources: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  persist: z.boolean().default(false),
  availableResources: z.record(z.string(), z.number().int().min(0)).optional()
});

export async function POST(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`pipeline:${getClientIp(request.headers)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many pipeline requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const bodyRes = await readJsonWithSizeLimit(request, 65_536);
  if (!bodyRes.ok) {
    return NextResponse.json({ error: bodyRes.error }, { status: bodyRes.status });
  }
  const body = bodyRes.data;

  const parsed = PipelineAnalyzeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid pipeline request." },
      { status: 400 }
    );
  }

  const hasLat = parsed.data.latitude !== undefined && parsed.data.latitude !== null;
  const hasLon = parsed.data.longitude !== undefined && parsed.data.longitude !== null;
  if ((hasLat || hasLon) && !isValidCoordinatePair(parsed.data.latitude, parsed.data.longitude)) {
    return NextResponse.json(
      { error: "Invalid latitude or longitude coordinates." },
      { status: 400 }
    );
  }

  const reportId =
    parsed.data.reportId || `REP-${Math.floor(1000 + Math.random() * 9000)}`;

  const existingRes = parsed.data.persist ? await listRecentDedupeCandidates(24) : null;
  const existingReports = existingRes?.ok && existingRes.data ? existingRes.data : [];

  const pipeline = await runMultiAgentPipeline(
    parsed.data.message,
    reportId,
    existingReports,
    {
      availableResources: parsed.data.availableResources,
      latitude: hasLat ? parsed.data.latitude ?? null : null,
      longitude: hasLon ? parsed.data.longitude ?? null : null,
      locationVerificationStatus: hasLat || hasLon ? "unverified" : undefined
    }
  );

  if (parsed.data.persist) {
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
      incidentType: pipeline.extracted.incidentType || parsed.data.incidentType || null,
      locationName: pipeline.extracted.location || parsed.data.locationName || null,
      latitude: hasLat ? parsed.data.latitude ?? null : null,
      longitude: hasLon ? parsed.data.longitude ?? null : null,
      peopleAffected:
        pipeline.extracted.affectedPeople ?? parsed.data.affectedPeople ?? null,
      peopleInjured:
        pipeline.extracted.injuredPeople ?? parsed.data.injuredPeople ?? null,
      peopleTrapped:
        pipeline.extracted.trappedPeople ?? parsed.data.trappedPeople ?? null,
      resourcesNeeded: finalResources,
      urgency: pipeline.extracted.urgency,
      priority: pipeline.extracted.priority,
      priorityReason: pipeline.extracted.priorityExplanation,
      aiConfidence: pipeline.extracted.confidenceScore,
      verificationStatus: "awaiting_verification",
      verificationReasons: pipeline.extracted.verificationReasons,
      evidence: pipeline.extracted.evidence,
      processingStatus: pipeline.extracted.processingStatus,
      processingError: pipeline.extracted.processingError
    });

    let persistedReport = null;
    if (dbRes.ok && dbRes.data?.report) {
      const dbId = dbRes.data.report.id;
      await Promise.all([
        saveDuplicateCandidatesDb(dbId, pipeline.duplicates),
        saveResourceRecommendationsDb(dbId, pipeline.recommendations),
        savePipelineLogsDb(dbId, pipeline.audit.stages, pipeline.audit)
      ]);
      persistedReport = {
        ...dbRes.data.report,
        duplicateCandidates: pipeline.duplicates,
        resourceRecommendations: pipeline.recommendations,
        pipelineAudit: pipeline.audit
      };
    }

    return NextResponse.json(
      {
        pipeline,
        persistedReport,
        dbError: dbRes.ok ? null : dbRes.error ?? "Database persistence failed."
      },
      { status: 200 }
    );
  }

  return NextResponse.json({ pipeline }, { status: 200 });
}
