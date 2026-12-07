import { NextRequest, NextResponse } from "next/server";
import { updateIncidentRecord } from "@/lib/supabase/dbService";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import { PatchIncidentSchema } from "@/lib/validation/incidentSchemas";
import { readJsonWithSizeLimit } from "@/lib/security";
import { getOrCreateRequestId, logEvent } from "@/lib/observability/logger";

const MAX_INCIDENT_PATCH_BYTES = 65_536;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = getOrCreateRequestId(request.headers);
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`incidents:patch:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { id } = await context.params;
  if (!id || id.length > 64) {
    return NextResponse.json({ error: "Invalid incident ID." }, { status: 400 });
  }

  const bodyRes = await readJsonWithSizeLimit(request, MAX_INCIDENT_PATCH_BYTES);
  if (!bodyRes.ok) {
    return NextResponse.json({ error: bodyRes.error, requestId }, { status: bodyRes.status });
  }
  const body = bodyRes.data;

  const parsed = PatchIncidentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid update payload.",
        issues: parsed.error.issues
      },
      { status: 400 }
    );
  }

  const res = await updateIncidentRecord(id, {
    action: parsed.data.action,
    operatorId: auth.operator.email,
    reason: parsed.data.reason,
    expectedUpdatedAt: parsed.data.expectedUpdatedAt,
    fields: parsed.data.fields as never
  });

  if (!res.ok) {
    const status = res.code === "INVALID_TRANSITION" || res.code === "CONFLICT" ? 409 : 503;
    logEvent(status === 409 ? "warn" : "error", "api.incidents.patch_failed", {
      requestId,
      incidentId: id,
      code: res.code,
      status
    });
    return NextResponse.json(
      { error: res.error, code: res.code, requestId },
      { status, headers: { "x-request-id": requestId } }
    );
  }

  return NextResponse.json(res.data, { headers: { "x-request-id": requestId } });
}
