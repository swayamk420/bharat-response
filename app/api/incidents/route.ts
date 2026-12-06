import { NextRequest, NextResponse } from "next/server";
import {
  createIncidentWithLog,
  listIncidentsAndReports
} from "@/lib/supabase/dbService";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { isValidCoordinatePair } from "@/lib/geocoding/nominatim";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import { CreateIncidentSchema } from "@/lib/validation/incidentSchemas";
import { readJsonWithSizeLimit } from "@/lib/security";
import { getOrCreateRequestId, logEvent } from "@/lib/observability/logger";

export async function GET(request: NextRequest) {
  const requestId = getOrCreateRequestId(request.headers);
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`incidents:get:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    logEvent("warn", "api.incidents.rate_limited", { requestId, method: "GET" });
    return NextResponse.json(
      { error: "Too many requests.", requestId },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds), "x-request-id": requestId } }
    );
  }

  const limitParam = request.nextUrl.searchParams.get("limit");
  const offsetParam = request.nextUrl.searchParams.get("offset");
  const limit = limitParam ? Math.min(Math.max(Number(limitParam) || 50, 1), 250) : undefined;
  const offset = offsetParam ? Math.max(Number(offsetParam) || 0, 0) : undefined;

  const res = await listIncidentsAndReports(undefined, limit ? { limit, offset } : undefined);
  if (!res.ok) {
    logEvent("error", "api.incidents.db_error", { requestId, code: res.code });
    return NextResponse.json(
      { error: res.error, code: res.code, requestId },
      { status: 503, headers: { "x-request-id": requestId } }
    );
  }

  return NextResponse.json(res.data, { headers: { "x-request-id": requestId } });
}

export async function POST(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`incidents:post:${getClientIp(request.headers)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const bodyRes = await readJsonWithSizeLimit(request, 65_536);
  if (!bodyRes.ok) {
    return NextResponse.json({ error: bodyRes.error }, { status: bodyRes.status });
  }
  const body = bodyRes.data;

  const parsed = CreateIncidentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid incident payload.",
        issues: parsed.error.issues
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const hasLat = d.latitude !== undefined && d.latitude !== null;
  const hasLon = d.longitude !== undefined && d.longitude !== null;
  if ((hasLat || hasLon) && !isValidCoordinatePair(d.latitude, d.longitude)) {
    return NextResponse.json(
      { error: "Invalid latitude or longitude coordinates." },
      { status: 400 }
    );
  }

  const res = await createIncidentWithLog({
    externalId: d.externalId,
    originalMessage: d.originalMessage,
    detectedLanguage: d.detectedLanguage as never,
    languageConfidence: d.languageConfidence,
    incidentType: d.incidentType ?? null,
    locationName: d.locationName ?? null,
    latitude: hasLat ? d.latitude : null,
    longitude: hasLon ? d.longitude : null,
    peopleAffected: d.peopleAffected ?? null,
    peopleInjured: d.peopleInjured ?? null,
    peopleTrapped: d.peopleTrapped ?? null,
    resourcesNeeded: d.resourcesNeeded,
    urgency: d.urgency,
    priority: d.priority,
    priorityReason: d.priorityReason,
    aiConfidence: d.aiConfidence,
    // Public submission must never bypass human verification
    verificationStatus: "awaiting_verification",
    verificationReasons: d.verificationReasons,
    evidence: d.evidence,
    incidentStatus: d.incidentStatus,
    processingStatus: d.processingStatus,
    processingError: d.processingError ?? null,
    isSimulated: d.isSimulated
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error, code: res.code }, { status: 503 });
  }

  return NextResponse.json(res.data, { status: 201 });
}
