import { NextRequest, NextResponse } from "next/server";
import { checkSupabaseServerConfig } from "@/lib/supabase/server";
import { testSupabaseConnection } from "@/lib/supabase/dbService";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { getOrCreateRequestId, logEvent } from "@/lib/observability/logger";

export async function GET(request: NextRequest) {
  const requestId = getOrCreateRequestId(request.headers);
  const start = Date.now();
  const rl = checkRateLimit(`health:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many requests.", requestId },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds), "x-request-id": requestId } }
    );
  }

  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const config = checkSupabaseServerConfig();
  if (!config.configured) {
    logEvent("warn", "health.supabase_not_configured", { requestId });
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        geminiConfigured,
        latencyMs: Date.now() - start,
        requestId,
        error: config.error
      },
      { status: 503, headers: { "x-request-id": requestId } }
    );
  }

  const conn = await testSupabaseConnection();
  const latencyMs = Date.now() - start;
  if (!conn.ok) {
    logEvent("error", "health.supabase_unreachable", { requestId, latencyMs, code: conn.code });
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        connected: false,
        geminiConfigured,
        latencyMs,
        requestId,
        error: conn.error,
        code: conn.code
      },
      { status: 503, headers: { "x-request-id": requestId } }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      configured: true,
      connected: true,
      geminiConfigured,
      latencyMs,
      requestId
    },
    { headers: { "x-request-id": requestId } }
  );
}
