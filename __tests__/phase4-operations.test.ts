import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { findDuplicateCandidates } from "../lib/ai/pipeline/deduper";
import { runPlannerStage } from "../lib/ai/pipeline/planner";
import { runAuditorStage } from "../lib/ai/pipeline/auditor";
import { runMultiAgentPipeline } from "../lib/ai/pipeline/orchestrator";
import {
  clearGeocodeCacheForTest,
  isValidCoordinatePair,
  NominatimGeocodingProvider
} from "../lib/geocoding/nominatim";
import { checkRateLimit } from "../lib/rateLimit";
import { AnalyzeReportRequestSchema } from "../lib/ai/schema";
import type { Report } from "../types/emergency";

function makeReport(overrides: Partial<Report>): Report {
  return {
    id: "REP-BASE",
    originalMessage: "Flood in Patna, 5 people trapped",
    detectedLanguage: "English",
    incidentType: "Flood",
    location: "Patna, Bihar",
    affectedPeople: 5,
    injuredPeople: 0,
    trappedPeople: 5,
    requiredResources: ["Rescue Team"],
    priority: "critical",
    status: "awaiting_verification",
    confidenceScore: 0.9,
    isSimulated: false,
    createdAt: new Date().toISOString(),
    auditTrail: [],
    ...overrides
  };
}

describe("Phase 4 — Deduplication, Resource Planner, Map, Pipeline & Security", () => {
  // --- Deduplication ---
  it("D1. detects duplicate candidate for same incident and verified location", () => {
    const existing = [makeReport({ id: "REP-1", location: "Patna, Bihar", incidentType: "Flood" })];
    const target = makeReport({
      id: "REP-2",
      originalMessage: "Patna flood water rising, people trapped in house",
      location: "Patna, Bihar",
      incidentType: "Flood"
    });
    const cands = findDuplicateCandidates(target, existing);
    assert.equal(cands.length, 1);
    assert.equal(cands[0].decision, "pending");
    assert.ok(cands[0].matchConfidence >= 0.55);
  });

  it("D2. does NOT match similar message at a different location", () => {
    const existing = [makeReport({ id: "REP-1", location: "Mumbai", incidentType: "Flood" })];
    const target = makeReport({
      id: "REP-2",
      originalMessage: "Flood in Patna, 5 people trapped",
      location: "Patna",
      incidentType: "Flood"
    });
    assert.equal(findDuplicateCandidates(target, existing).length, 0);
  });

  it("D3. never matches when location is missing", () => {
    const existing = [makeReport({ id: "REP-1", location: "Patna" })];
    const target = makeReport({ id: "REP-2", location: null });
    assert.equal(findDuplicateCandidates(target, existing).length, 0);
  });

  it("D4. never matches when location is ambiguous (e.g. 'area' or 'main road')", () => {
    const existing = [makeReport({ id: "REP-1", location: "main road" })];
    const target = makeReport({ id: "REP-2", location: "main road" });
    assert.equal(findDuplicateCandidates(target, existing).length, 0);
  });

  it("D5. does NOT match different incident types at same location", () => {
    const existing = [makeReport({ id: "REP-1", location: "Kolkata", incidentType: "Fire" })];
    const target = makeReport({ id: "REP-2", location: "Kolkata", incidentType: "Flood" });
    assert.equal(findDuplicateCandidates(target, existing).length, 0);
  });

  // --- Resource Planning ---
  it("R1. recommends rescue resources for critical flood without claiming dispatch", () => {
    const recs = runPlannerStage({
      incidentId: "INC-1",
      incidentType: "Flood",
      priority: "critical",
      verifiedLocation: "Patna",
      affectedPeople: 30,
      injuredPeople: 2,
      trappedPeople: 4,
      requiredResources: ["Rescue boat"]
    });
    assert.ok(recs.some((r) => r.resourceName === "Rescue boats"));
    assert.ok(recs.some((r) => r.resourceName === "Ambulances"));
    assert.ok(recs.every((r) => r.approvalStatus === "pending"));
    assert.ok(recs.every((r) => r.availabilityStatus === "Availability unknown"));
  });

  it("R2. reports unknown availability when no inventory is provided and flags missing info", () => {
    const recs = runPlannerStage({
      incidentId: "INC-2",
      incidentType: "Medical",
      priority: "high",
      verifiedLocation: null,
      affectedPeople: null,
      injuredPeople: 3,
      trappedPeople: null,
      requiredResources: []
    });
    assert.ok(recs.length > 0);
    assert.equal(recs[0].availabilityStatus, "Availability unknown");
    assert.ok(recs[0].missingInfo.includes("Verified location is missing"));
  });

  // --- Map & Geocoding ---
  it("M1. validates coordinates and rejects invalid or (0,0) coordinates", () => {
    assert.equal(isValidCoordinatePair(25.5941, 85.1376), true);
    assert.equal(isValidCoordinatePair(95, 85), false);
    assert.equal(isValidCoordinatePair(0, 0), false);
    assert.equal(isValidCoordinatePair(null, 85), false);
  });

  it("M2. Nominatim provider returns suggestion on valid response and handles failure safely", async () => {
    clearGeocodeCacheForTest();
    const okProvider = new NominatimGeocodingProvider(async () =>
      new Response(JSON.stringify([{ lat: "25.5941", lon: "85.1376", display_name: "Patna, Bihar" }]), { status: 200 })
    );
    const sug = await okProvider.geocode("Patna");
    assert.ok(sug);
    assert.equal(sug!.suggestedLatitude, 25.5941);

    clearGeocodeCacheForTest();
    const failProvider = new NominatimGeocodingProvider(async () => {
      throw new Error("Network failure");
    });
    const failed = await failProvider.geocode("Patna");
    assert.equal(failed, null);
  });

  // --- Multi-Agent Pipeline ---
  it("P1. runs all 5 pipeline stages successfully with mocked Gemini", async () => {
    const result = await runMultiAgentPipeline(
      "Flood in Patna, 3 trapped",
      "REP-P1",
      [makeReport({ id: "REP-OLD", location: "Patna", incidentType: "Flood" })],
      {
        generateFn: async () =>
          JSON.stringify({
            detectedLanguage: "English",
            languageConfidence: 0.95,
            incidentType: "Flood",
            location: "Patna",
            affectedPeople: 10,
            injuredPeople: 0,
            trappedPeople: 3,
            requiredResources: ["Rescue boat"],
            urgency: "immediate",
            aiConfidence: 0.92,
            isContradictory: false,
            isSuspicious: false,
            contradictionOrSuspicionReason: null,
            evidence: [
              { fieldName: "location", extractedValue: "Patna", supportingText: "Patna", explanation: "Named" },
              { fieldName: "trappedPeople", extractedValue: "3", supportingText: "3 trapped", explanation: "Named" }
            ]
          })
      }
    );
    assert.equal(result.extracted.processingStatus, "completed");
    assert.equal(result.extracted.priority, "critical");
    assert.equal(result.duplicates.length, 1);
    assert.ok(result.recommendations.length > 0);
    assert.equal(result.audit.stages.length, 5);
  });

  it("P2. handles Gemini unavailable without crashing pipeline or losing original message", async () => {
    const msg = "Building collapsed in Surat";
    const result = await runMultiAgentPipeline(msg, "REP-P2", [], { apiKey: "" });
    assert.equal(result.extracted.originalMessage, msg);
    assert.equal(result.extracted.processingStatus, "unavailable");
    assert.equal(result.audit.flaggedForHumanReview, true);
  });

  it("P3. Auditor flags unsupported claims and unverified coordinates", () => {
    const audit = runAuditorStage({
      extracted: {
        reportId: "REP-A1",
        originalMessage: "Help",
        detectedLanguage: "English",
        languageConfidence: 0.9,
        incidentType: "Flood",
        location: "Patna",
        affectedPeople: 5,
        injuredPeople: null,
        trappedPeople: null,
        requiredResources: [],
        urgency: "high",
        priority: "medium",
        priorityExplanation: "Test",
        confidenceScore: 0.85,
        needsHumanVerification: false,
        verificationReasons: [],
        evidence: [],
        processingStatus: "completed",
        processingTimestamp: new Date().toISOString(),
        processingError: null
      },
      duplicates: [],
      recommendations: [],
      stages: [],
      latitude: 25.59,
      longitude: 85.13,
      locationVerificationStatus: "unverified"
    });
    assert.equal(audit.passed, false);
    assert.equal(audit.flaggedForHumanReview, true);
    assert.ok(audit.issues.some((i) => i.includes("Unverified coordinates")));
  });

  // --- Security ---
  it("S1. rejects oversized input and enforces rate limiting", () => {
    const oversized = AnalyzeReportRequestSchema.safeParse({ message: "a".repeat(2500) });
    assert.equal(oversized.success, false);

    const key = `test-rl-${Date.now()}`;
    assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 60_000).allowed, false);
  });

  it("S2. Phase 4 SQL migration enables RLS and denies anon/authenticated on all 4 new tables", () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/20261205000002_phase4_operations.sql"),
      "utf8"
    );
    for (const table of [
      "incident_duplicate_candidates",
      "incident_location_verifications",
      "resource_recommendations",
      "ai_processing_logs"
    ]) {
      assert.ok(sql.includes(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`));
      assert.ok(sql.includes(`REVOKE ALL ON TABLE public.${table} FROM anon, authenticated`));
    }
  });
});
