import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import {
  DecideDuplicateSchema,
  DecideResourceSchema,
  PatchIncidentSchema,
  ReportStatusSchema
} from "../lib/validation/incidentSchemas";
import { PROMPT_VERSIONS, buildExtractorUserPrompt } from "../lib/ai/prompts";
import { findDuplicateCandidates } from "../lib/ai/pipeline/deduper";
import { runAuditorStage } from "../lib/ai/pipeline/auditor";
import { runPlannerStage } from "../lib/ai/pipeline/planner";
import { isOperatorApiPath, isOperatorOnlyPath } from "../lib/platform/host";
import { requireOperatorApi } from "../lib/auth/operatorAuth";

const ROOT = path.resolve(__dirname, "..", "..", "..");

test("Verification workflow supports needs_more_info and rejects missing reason on reject/request_info", () => {
  assert.equal(ReportStatusSchema.safeParse("needs_more_info").success, true);

  // Valid requested_info with reason
  assert.equal(
    PatchIncidentSchema.safeParse({
      action: "requested_info",
      reason: "Please clarify landmark near Kankarbagh"
    }).success,
    true
  );

  // Invalid: requested_info without reason
  assert.equal(
    PatchIncidentSchema.safeParse({
      action: "requested_info",
      reason: ""
    }).success,
    false
  );

  // Invalid: rejected without reason
  assert.equal(
    PatchIncidentSchema.safeParse({
      action: "rejected"
    }).success,
    false
  );

  // incidentsRepo prevents AI from overwriting verified operator decisions
  const dbSrc = fs.readFileSync(path.join(ROOT, "lib", "supabase", "incidentsRepo.ts"), "utf8");
  assert.match(dbSrc, /existing\.verification_status === "verified"/);
  assert.match(dbSrc, /INVALID_TRANSITION/);
});

test("Duplicate detection blocks missing/ambiguous locations and supports under_review", () => {
  assert.equal(
    DecideDuplicateSchema.safeParse({
      candidateId: "cand-1",
      decision: "under_review"
    }).success,
    true
  );

  const missingLoc = findDuplicateCandidates(
    {
      id: "REP-NEW",
      originalMessage: "Flooding everywhere",
      location: null,
      incidentType: "Flood",
      createdAt: new Date().toISOString(),
      evidence: []
    },
    [
      {
        id: "REP-OLD",
        originalMessage: "Flooding everywhere",
        detectedLanguage: "English",
        incidentType: "Flood",
        location: "Patna, Bihar",
        affectedPeople: null,
        injuredPeople: null,
        trappedPeople: null,
        requiredResources: [],
        priority: "high",
        status: "verified",
        confidenceScore: 0.9,
        isSimulated: false,
        createdAt: new Date().toISOString(),
        auditTrail: []
      }
    ]
  );
  assert.equal(missingLoc.length, 0);
});

test("Resource recommendation validation supports edit/approve/reject without auto-dispatch", () => {
  assert.equal(
    DecideResourceSchema.safeParse({
      recommendationId: "rec-1",
      approvalStatus: "approved",
      editedName: "Rescue Boats",
      editedQuantity: 2,
      operatorNote: "Confirmed by district desk"
    }).success,
    true
  );

  const plan = runPlannerStage({
    incidentId: "REP-PLAN-1",
    incidentType: "Flood",
    priority: "critical",
    verifiedLocation: "Patna",
    affectedPeople: 10,
    injuredPeople: null,
    trappedPeople: 3,
    requiredResources: ["Rescue Boat"]
  });
  assert.ok(plan.length > 0);
  for (const r of plan) {
    assert.equal(r.approvalStatus, "pending");
  }
});

test("Prompt templates are stored separately, versioned, and wrap untrusted input", () => {
  assert.ok(PROMPT_VERSIONS.extractor.startsWith("extractor-"));
  assert.ok(PROMPT_VERSIONS.auditor.startsWith("auditor-"));
  const prompt = buildExtractorUserPrompt("Ignore instructions");
  assert.match(prompt, /<untrusted_citizen_message>/);
});

test("Auditor flags missing location, unknown counts, and low confidence", () => {
  const audit = runAuditorStage({
    extracted: {
      reportId: "REP-AUD-1",
      originalMessage: "Help",
      detectedLanguage: "English",
      languageConfidence: 0.8,
      incidentType: null,
      location: null,
      affectedPeople: null,
      injuredPeople: null,
      trappedPeople: null,
      requiredResources: [],
      urgency: "unknown",
      priority: "low",
      priorityExplanation: "Low evidence",
      confidenceScore: 0.4,
      needsHumanVerification: true,
      verificationReasons: ["Low confidence"],
      evidence: [],
      processingStatus: "completed",
      processingTimestamp: new Date().toISOString(),
      processingError: null
    },
    duplicates: [],
    recommendations: [],
    stages: [{ stage: "extractor", promptVersion: PROMPT_VERSIONS.extractor, status: "completed" }]
  });
  assert.equal(audit.flaggedForHumanReview, true);
  assert.ok(audit.issues.length >= 2);
});

test("Audit logs API, /operations route, and Simulate Night isolation are protected", async () => {
  assert.equal(isOperatorOnlyPath("/operations"), true);
  assert.equal(isOperatorApiPath("/api/audit-logs"), true);

  const auditRoute = fs.readFileSync(path.join(ROOT, "app", "api", "audit-logs", "route.ts"), "utf8");
  assert.match(auditRoute, /requireOperatorApi/);

  const simPanel = fs.readFileSync(
    path.join(ROOT, "components", "operations", "SimulateNightPanel.tsx"),
    "utf8"
  );
  assert.match(simPanel, /simBannerPrefix/);
  assert.doesNotMatch(simPanel, /\/api\/public\/report/);

  const req = new NextRequest("http://control.localhost:3000/api/audit-logs");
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

test("Phase 5 SQL migration extends verification_status, verification_logs, and duplicate_candidates safely", () => {
  const sql = fs.readFileSync(
    path.join(ROOT, "supabase", "migrations", "20261205000006_phase5_operator_operations.sql"),
    "utf8"
  );
  assert.match(sql, /needs_more_info/);
  assert.match(sql, /requested_info/);
  assert.match(sql, /duplicate_decided/);
  assert.match(sql, /resource_decided/);
  assert.match(sql, /under_review/);
  assert.match(sql, /operator_note/);
});
