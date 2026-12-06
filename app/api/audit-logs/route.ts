import { NextRequest, NextResponse } from "next/server";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { listAuditAndAiLogsDb } from "@/lib/supabase/dbService";

export async function GET(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`audit:get:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const limitParam = Number(request.nextUrl.searchParams.get("limit") || "100");
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 250) : 100;

  const res = await listAuditAndAiLogsDb(limit);
  if (!res.ok) {
    return NextResponse.json({ error: res.error, code: res.code }, { status: 503 });
  }

  return NextResponse.json(res.data);
}
