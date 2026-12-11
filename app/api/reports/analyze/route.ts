import { NextRequest, NextResponse } from "next/server";
import { AnalyzeReportRequestSchema } from "@/lib/ai/schema";
import { analyzeCitizenReport } from "@/lib/ai/geminiService";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { readJsonWithSizeLimit, validateBodyWithSchema } from "@/lib/security";
import { createIncidentWithLog } from "@/lib/supabase/dbService";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";

const MAX_ANALYZE_BODY_BYTES = 16_384;

export async function POST(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`analyze:${getClientIp(request.headers)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many AI analysis requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const bodyRes = await readJsonWithSizeLimit(request, MAX_ANALYZE_BODY_BYTES);
  if (!bodyRes.ok) {
    return NextResponse.json({ error: bodyRes.error }, { status: bodyRes.status });
  }
  const bodyParsed = validateBodyWithSchema(AnalyzeReportRequestSchema, bodyRes.data, {
    fallbackError: "Invalid report request.",
    includeIssues: true
  });
  if (!bodyParsed.ok) return bodyParsed.response;
  const body = bodyRes.data;
  const parsed = { data: bodyParsed.data };

  const result = await analyzeCitizenReport(
    parsed.data.message,
    parsed.data.reportId
  );

  const shouldPersist =
    typeof body === "object" &&
    body !== null &&
    (body as { persist?: boolean }).persist === true;

  if (shouldPersist) {
    const dbRes = await createIncidentWithLog({
      externalId: result.reportId,
      originalMessage: result.originalMessage,
      detectedLanguage: result.detectedLanguage,
      languageConfidence: result.languageConfidence,
      incidentType: result.incidentType,
      locationName: result.location,
      peopleAffected: result.affectedPeople,
      peopleInjured: result.injuredPeople,
      peopleTrapped: result.trappedPeople,
      resourcesNeeded: result.requiredResources,
      urgency: result.urgency,
      priority: result.priority,
      priorityReason: result.priorityExplanation,
      aiConfidence: result.confidenceScore,
      verificationStatus: "awaiting_verification",
      verificationReasons: result.verificationReasons,
      evidence: result.evidence,
      processingStatus: result.processingStatus,
      processingError: result.processingError,
      isSimulated: false
    });

    return NextResponse.json(
      {
        report: result,
        persistedReport: dbRes.ok ? dbRes.data?.report ?? null : null,
        dbError: dbRes.ok ? null : dbRes.error ?? "Database persistence failed."
      },
      { status: 200 }
    );
  }

  return NextResponse.json({ report: result }, { status: 200 });
}
