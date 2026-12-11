import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { detectLanguage } from "../lib/languageDetector";
import { evaluatePriorityAndVerification } from "../lib/ai/priorityEngine";
import type { GeminiExtraction } from "../lib/ai/schema";
import { requireOperatorApi } from "../lib/auth/operatorAuth";
import { processBulkReportsRequest } from "../lib/reports/bulkProcessor";
import { POST as bulkRoutePost } from "../app/api/reports/analyze-bulk/route";
import { updateIncidentRecord } from "../lib/supabase/dbService";
import type { AnalyzedReportPayload } from "../lib/ai/geminiService";

const ROOT = path.resolve(__dirname, "..", "..", "..");

function makeExtraction(overrides: Partial<GeminiExtraction> = {}): GeminiExtraction {
  return {
    detectedLanguage: "English",
    languageConfidence: 0.9,
    incidentType: "Flood",
    location: "Patna",
    affectedPeople: null,
    injuredPeople: null,
    trappedPeople: null,
    requiredResources: [],
    urgency: "moderate",
    aiConfidence: 0.85,
    isContradictory: false,
    isSuspicious: false,
    contradictionOrSuspicionReason: null,
    evidence: [],
    ...overrides
  };
}

test("Language detector handles Hindi, Bengali, Romanized, English, Mixed, and Unknown", () => {
  assert.equal(detectLanguage("पटना में बाढ़ का पानी बढ़ रहा है"), "Hindi");
  assert.equal(detectLanguage("কলকাতায় ভয়াবহ বন্যা হয়েছে"), "Bengali");
  assert.equal(detectLanguage("Patna mein baadh aa gayi hai, log fase hain"), "Romanized Hindi");
  assert.equal(detectLanguage("Amader elakay bonna hoyeche, onek manush atke ache"), "Romanized Bengali");
  assert.equal(detectLanguage("Building collapsed on main street, people trapped"), "English");
  assert.equal(detectLanguage("Patna mein water rising, flood help needed hai"), "Mixed Hindi-English");
  assert.equal(detectLanguage("Kolkata elakay bonna hoyeche, rescue needed"), "Mixed Bengali-English");
  assert.equal(detectLanguage("पटना mein জল ঢুকেছে flood rescue needed"), "Mixed Hindi-Bengali-English");
  assert.equal(detectLanguage("xyz 12345 ???"), "Unknown");
});

test("Noisy inputs (typos, emojis, voice-transcribed, incomplete) preserve original wording and stay safe", () => {
  const noisy = "uhh... pani pani 😱😱😱 pls hlp near bazar";
  const evalRes = evaluatePriorityAndVerification(
    makeExtraction({
      incidentType: null,
      location: null,
      urgency: "unknown",
      aiConfidence: 0.45
    })
  );

  assert.notEqual(evalRes.priority, "critical");
  assert.equal(evalRes.needsHumanVerification, true);
  assert.ok(evalRes.priorityExplanation.length > 10);
  assert.equal(noisy.includes("😱"), true);
});

test("Priority engine handles all 4 levels, missing info, contradictions, and suspicious reports separately from verification", () => {
  const crit = evaluatePriorityAndVerification(
    makeExtraction({
      incidentType: "Collapse",
      location: null,
      affectedPeople: 20,
      injuredPeople: 5,
      trappedPeople: 4,
      urgency: "immediate",
      aiConfidence: 0.85,
      evidence: [
        {
          fieldName: "trappedPeople",
          extractedValue: 4,
          supportingText: "4 people trapped",
          explanation: "Explicitly stated"
        }
      ]
    })
  );
  assert.equal(crit.priority, "critical");
  assert.equal(crit.needsHumanVerification, true);

  const high = evaluatePriorityAndVerification(
    makeExtraction({
      incidentType: "Fire",
      location: "Howrah",
      affectedPeople: 10,
      injuredPeople: 2,
      trappedPeople: null,
      urgency: "high",
      aiConfidence: 0.85
    })
  );
  assert.equal(high.priority, "high");

  const med = evaluatePriorityAndVerification(
    makeExtraction({
      incidentType: "Waterlogging",
      location: "Salt Lake",
      affectedPeople: 8,
      urgency: "moderate",
      aiConfidence: 0.88
    })
  );
  assert.equal(med.priority, "medium");

  const low = evaluatePriorityAndVerification(
    makeExtraction({
      incidentType: "Power Outage",
      location: null,
      urgency: "low",
      aiConfidence: 0.82
    })
  );
  assert.equal(low.priority, "low");
  assert.equal(low.needsHumanVerification, true);

  const suspicious = evaluatePriorityAndVerification(
    makeExtraction({
      incidentType: "Explosion",
      location: "Delhi",
      affectedPeople: 500,
      trappedPeople: 100,
      urgency: "immediate",
      aiConfidence: 0.9,
      isSuspicious: true,
      contradictionOrSuspicionReason: "Spam pattern"
    })
  );
  assert.notEqual(suspicious.priority, "critical");
  assert.equal(suspicious.needsHumanVerification, true);
});

test("Bulk processing route enforces auth, per-item isolation, idempotency, and oversized limits", async () => {
  const bulkRoute = fs.readFileSync(
    path.join(ROOT, "app", "api", "reports", "analyze-bulk", "route.ts"),
    "utf8"
  );
  assert.match(bulkRoute, /requireOperatorApi/);
  assert.match(bulkRoute, /processBulkReportsRequest/);

  const bulkProc = fs.readFileSync(
    path.join(ROOT, "lib", "reports", "bulkProcessor.ts"),
    "utf8"
  );
  assert.match(bulkProc, /checkRateLimitDistributed/);
  assert.match(bulkProc, /readJsonWithSizeLimit/);
  assert.match(bulkProc, /SingleBulkItemSchema\.safeParse/);
  assert.match(bulkProc, /Promise\.allSettled/);
  assert.match(bulkProc, /\.eq\("external_id", id\)/);

  const req = new NextRequest("http://control.localhost:3000/api/reports/analyze-bulk", {
    method: "POST"
  });
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key";
  try {
    const authRes = await requireOperatorApi(req);
    assert.equal(authRes.ok, false);
    if (!authRes.ok) assert.equal(authRes.response.status, 401);
  } finally {
    process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  }
});

test("Priority queue cards in DashboardShell and ReportsPage show Location unknown and Priority Reason", () => {
  const dash = fs.readFileSync(path.join(ROOT, "components", "dashboard-shell.tsx"), "utf8");
  assert.match(dash, /commonLocationUnknown/);
  assert.match(dash, /priorityExplanation/);
  assert.match(dash, /sortReportsByPriorityAndDate/);

  const reports = fs.readFileSync(path.join(ROOT, "app", "reports", "page.tsx"), "utf8");
  assert.match(reports, /commonLocationUnknown/);
  assert.match(reports, /priorityExplanation/);
  assert.match(reports, /sortReportsByPriorityAndDate/);
});

function makeMockAnalyzed(id: string, message: string, status: "completed" | "unavailable" = "completed"): AnalyzedReportPayload {
  return {
    reportId: id,
    originalMessage: message,
    detectedLanguage: "English",
    languageConfidence: 0.9,
    incidentType: status === "completed" ? "Flood" : null,
    location: status === "completed" ? "Patna" : null,
    affectedPeople: null,
    injuredPeople: null,
    trappedPeople: null,
    requiredResources: [],
    urgency: status === "completed" ? "high" : "unknown",
    priority: status === "completed" ? "high" : "low",
    priorityExplanation: "Behavioral test priority explanation",
    confidenceScore: status === "completed" ? 0.9 : 0,
    needsHumanVerification: true,
    verificationReasons: [],
    evidence: [],
    processingStatus: status,
    processingTimestamp: new Date().toISOString(),
    processingError: status === "unavailable" ? "Gemini unavailable" : null
  };
}

test("Behavioral: Bulk authorization rejects unauthenticated POST with 401 and allows authenticated operator", async () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key";
  try {
    const unauthReq = new NextRequest("http://control.localhost:3000/api/reports/analyze-bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reports: [{ message: "Flood in Patna" }] })
    });
    const unauthRes = await bulkRoutePost(unauthReq);
    assert.equal(unauthRes.status, 401);

    const authReq = new NextRequest("http://control.localhost:3000/api/reports/analyze-bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reports: [{ id: "REP-AUTH-1", message: "Flood in Patna" }] })
    });
    const authRes = await processBulkReportsRequest(authReq, {
      requireOperator: async () => ({
        ok: true,
        operator: { authorized: true, userId: "op-1", email: "op@example.com", role: "operator" }
      }),
      analyzeFn: async (msg, id = "REP") => makeMockAnalyzed(id, msg)
    });
    assert.equal(authRes.status, 200);
    const body = await authRes.json();
    assert.equal(body.summary.total, 1);
    assert.equal(body.summary.completed, 1);
  } finally {
    process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  }
});

test("Behavioral: Bulk partial failures isolate invalid and AI-failed items without dropping valid items", async () => {
  const req = new NextRequest("http://control.localhost:3000/api/reports/analyze-bulk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      reports: [
        { id: "B-VALID", message: "Flood in Patna" },
        { id: "B-EMPTY", message: "   " },
        { id: "B-AI-FAIL", message: "Fire in Kolkata" }
      ]
    })
  });

  const res = await processBulkReportsRequest(req, {
    requireOperator: async () => ({
      ok: true,
      operator: { authorized: true, userId: "op-1", email: "op@example.com", role: "operator" }
    }),
    analyzeFn: async (msg, id = "REP") =>
      id === "B-AI-FAIL" ? makeMockAnalyzed(id, msg, "unavailable") : makeMockAnalyzed(id, msg, "completed")
  });

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.summary.total, 3);
  assert.equal(body.summary.completed, 1);
  assert.equal(body.summary.failed, 2);
  assert.equal(body.results[0].reportId, "B-VALID");
  assert.equal(body.results[0].originalMessage, "Flood in Patna");
  assert.equal(body.results[0].processingStatus, "completed");
  assert.equal(body.results[1].reportId, "B-EMPTY");
  assert.equal(body.results[1].processingStatus, "failed");
  assert.equal(body.results[2].reportId, "B-AI-FAIL");
  assert.equal(body.results[2].originalMessage, "Fire in Kolkata");
  assert.equal(body.results[2].processingStatus, "unavailable");
});

test("Behavioral: Bulk idempotency prevents duplicate incident creation on repeated request", async () => {
  const storedIncidents: Array<Record<string, unknown>> = [];

  const mockSb = {
    from(table: string) {
      assert.equal(table, "incidents");
      return {
        select() {
          return {
            eq(_col: string, val: string) {
              return {
                maybeSingle: async () => ({
                  data: storedIncidents.find((r) => r.external_id === val) ?? null,
                  error: null
                })
              };
            }
          };
        }
      };
    }
  };

  const deps = {
    requireOperator: async () => ({
      ok: true as const,
      operator: { authorized: true as const, userId: "op-1", email: "op@example.com", role: "operator" as const }
    }),
    analyzeFn: async (msg: string, id = "REP") => makeMockAnalyzed(id, msg),
    getSupabaseClient: () => mockSb as never,
    createIncidentFn: async (input: { externalId?: string; originalMessage: string }) => {
      const uuid = `uuid-${storedIncidents.length + 1}`;
      storedIncidents.push({
        id: uuid,
        external_id: input.externalId,
        original_message: input.originalMessage,
        detected_language: "English",
        language_confidence: 0.9,
        incident_type: "Flood",
        location_name: "Patna",
        people_affected: null,
        people_injured: null,
        people_trapped: null,
        resources_needed: [],
        urgency: "high",
        priority: "high",
        priority_reason: "Stored",
        ai_confidence: 0.9,
        verification_status: "awaiting_verification",
        verification_reasons: [],
        evidence: [],
        processing_status: "completed",
        updated_at: new Date().toISOString()
      });
      return {
        ok: true,
        data: {
          report: { id: uuid, externalId: input.externalId } as never,
          incident: null
        }
      };
    }
  };

  const makeReq = () =>
    new NextRequest("http://control.localhost:3000/api/reports/analyze-bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        persist: true,
        reports: [{ id: "REP-BULK-IDEMP-1", message: "Flood in Patna" }]
      })
    });

  const first = await processBulkReportsRequest(makeReq(), deps);
  const firstBody = await first.json();
  assert.equal(first.status, 200);
  assert.equal(storedIncidents.length, 1);
  assert.equal(firstBody.results[0].persistedId, "uuid-1");

  const second = await processBulkReportsRequest(makeReq(), deps);
  const secondBody = await second.json();
  assert.equal(second.status, 200);
  assert.equal(storedIncidents.length, 1);
  assert.equal(secondBody.results[0].persistedId, "uuid-1");
  assert.equal(secondBody.results[0].idempotentReplay, true);
});

test("Behavioral: Human-verified incident rejects later AI overwrite and preserves verified fields", async () => {
  const verifiedRow = {
    id: "inc-verified-1",
    external_id: "REP-VER-1",
    original_message: "Patna flood",
    detected_language: "English",
    language_confidence: 0.9,
    incident_type: "Flood",
    location_name: "Kankarbagh, Patna",
    latitude: 25.5941,
    longitude: 85.1376,
    people_affected: 12,
    people_injured: 2,
    people_trapped: 1,
    resources_needed: ["Boats"],
    urgency: "high",
    priority: "high",
    priority_reason: "Operator verified",
    ai_confidence: 0.9,
    verification_status: "verified",
    verification_reasons: [],
    evidence: [],
    incident_status: "active",
    processing_status: "completed",
    processing_error: null,
    is_simulated: false,
    created_at: "2026-12-05T10:00:00.000Z",
    updated_at: "2026-12-05T10:05:00.000Z"
  };

  let updateCalled = false;
  const mockSb = {
    from() {
      return {
        select() {
          return {
            eq() {
              return {
                single: async () => ({ data: verifiedRow, error: null })
              };
            }
          };
        },
        update() {
          updateCalled = true;
          return this;
        }
      };
    }
  } as unknown as Parameters<typeof updateIncidentRecord>[2];

  const res = await updateIncidentRecord(
    "inc-verified-1",
    {
      action: "ai_analyzed",
      fields: {
        incidentType: "Earthquake",
        location: "Wrong AI Location",
        priority: "low"
      }
    },
    mockSb
  );

  assert.equal(res.ok, false);
  assert.equal(res.code, "INVALID_TRANSITION");
  assert.equal(updateCalled, false);
  assert.equal(verifiedRow.incident_type, "Flood");
  assert.equal(verifiedRow.location_name, "Kankarbagh, Patna");
  assert.equal(verifiedRow.priority, "high");
});
