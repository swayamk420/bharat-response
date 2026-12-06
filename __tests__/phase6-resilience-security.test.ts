import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { analyzeCitizenReport } from "../lib/ai/geminiService";
import { checkRateLimit } from "../lib/rateLimit";
import { readJsonWithSizeLimit } from "../lib/security";
import { getOrCreateRequestId, logEvent } from "../lib/observability/logger";
import { validateCoordinatePairInput } from "../lib/validation/incidentSchemas";
import { listIncidentsAndReports, updateIncidentRecord } from "../lib/supabase/dbService";
import { requireOperatorApi } from "../lib/auth/operatorAuth";

const ROOT = path.resolve(__dirname, "..", "..", "..");

test("1 & 3 & 6. Gemini unavailable, network interruption, and malformed AI output preserve original message", async () => {
  const msg = "Flood in Patna, 2 trapped";
  const unavailable = await analyzeCitizenReport(msg, "REP-SIM-1", { apiKey: "" });
  assert.equal(unavailable.originalMessage, msg);
  assert.equal(unavailable.processingStatus, "unavailable");

  const netErr = await analyzeCitizenReport(msg, "REP-SIM-2", {
    apiKey: "fake-key",
    generateFn: async () => {
      throw new Error("ECONNRESET");
    }
  });
  assert.equal(netErr.originalMessage, msg);
  assert.equal(netErr.processingStatus, "unavailable");

  const malformed = await analyzeCitizenReport(msg, "REP-SIM-3", {
    apiKey: "fake-key",
    generateFn: async () => "NOT VALID JSON AT ALL"
  });
  assert.equal(malformed.originalMessage, msg);
  assert.equal(malformed.processingStatus, "failed");
});

test("2. Supabase unavailable returns structured error without throwing", async () => {
  const failingClient = {
    from() {
      return {
        select() {
          return {
            order: async () => ({ data: null, error: { message: "Connection refused", code: "503" } })
          };
        }
      };
    }
  } as unknown as Parameters<typeof listIncidentsAndReports>[0];

  const res = await listIncidentsAndReports(failingClient);
  assert.equal(res.ok, false);
  assert.ok(res.error);
});

test("4. Expired or missing operator session is rejected with 401", async () => {
  const req = new NextRequest("http://control.localhost:3000/api/incidents");
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key";
  try {
    const res = await requireOperatorApi(req);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.response.status, 401);
  } finally {
    process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  }
});

test("7 & 8. Invalid coordinates and oversized payloads are rejected", async () => {
  assert.equal(validateCoordinatePairInput(25.5, null).valid, false);
  assert.equal(validateCoordinatePairInput(95, 85).valid, false);

  const oversizedReq = new Request("http://report.localhost:3000/api/public/report", {
    method: "POST",
    body: JSON.stringify({ message: "x".repeat(20_000) })
  });
  const sizeRes = await readJsonWithSizeLimit(oversizedReq, 16_384);
  assert.equal(sizeRes.ok, false);
  if (!sizeRes.ok) assert.equal(sizeRes.status, 413);
});

test("9. High-volume submissions trigger rate limit with Retry-After", () => {
  const key = `phase6-rl-test-${Date.now()}`;
  for (let i = 0; i < 5; i++) {
    assert.equal(checkRateLimit(key, 5, 60_000).allowed, true);
  }
  const blocked = checkRateLimit(key, 5, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
});

test("10. Concurrent operator update detects stale expectedUpdatedAt and returns CONFLICT", async () => {
  const mockSb = {
    from() {
      return {
        select() {
          return {
            eq() {
              return {
                single: async () => ({
                  data: {
                    id: "inc-1",
                    updated_at: "2026-12-05T12:00:05.000Z",
                    verification_status: "awaiting_verification"
                  },
                  error: null
                })
              };
            }
          };
        }
      };
    }
  } as unknown as Parameters<typeof updateIncidentRecord>[2];

  const res = await updateIncidentRecord(
    "inc-1",
    {
      action: "confirmed",
      expectedUpdatedAt: "2026-12-05T12:00:00.000Z"
    },
    mockSb
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, "CONFLICT");
});

test("11 & 12. Security headers, tile fallback, correlation IDs, and PII log redaction", () => {
  const proxySrc = fs.readFileSync(path.join(ROOT, "proxy.ts"), "utf8");
  assert.match(proxySrc, /X-Content-Type-Options/);
  assert.match(proxySrc, /X-Frame-Options/);
  assert.match(proxySrc, /Referrer-Policy/);
  assert.match(proxySrc, /Permissions-Policy/);
  assert.match(proxySrc, /x-request-id/);

  const pickerSrc = fs.readFileSync(
    path.join(ROOT, "components", "map", "LocationPickerMap.tsx"),
    "utf8"
  );
  assert.match(pickerSrc, /tileerror/);
  assert.match(pickerSrc, /Map tiles are temporarily unavailable/);

  const reqId = getOrCreateRequestId();
  assert.match(reqId, /^req-/);

  let loggedLine = "";
  const origLog = console.log;
  console.log = (s: string) => {
    loggedLine = s;
  };
  try {
    logEvent("info", "test.redaction", {
      requestId: reqId,
      password: "secret-password",
      originalMessage: "Sensitive citizen PII"
    });
  } finally {
    console.log = origLog;
  }
  assert.match(loggedLine, /\[REDACTED\]/);
  assert.doesNotMatch(loggedLine, /secret-password/);
  assert.doesNotMatch(loggedLine, /Sensitive citizen PII/);
});
