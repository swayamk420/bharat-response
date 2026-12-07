import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCitizenReport } from "../lib/ai/geminiService";
import { findDuplicateCandidates } from "../lib/ai/pipeline/deduper";
import { runPlannerStage } from "../lib/ai/pipeline/planner";
import { runTrustBenchmark } from "../lib/ai/trustBenchmark";
import { translateSystemExplanation } from "../lib/i18n/translations";
import type { Report } from "../types/emergency";

test("API failure fallback preserves original multilingual message, keeps unknowns null, and flags verification", async () => {
  const messyBengali = "Rajarhat er kache agun lagse 🔥🔥 pls help urgent!!";
  const res = await analyzeCitizenReport(messyBengali, "P3-TEST-1", {
    apiKey: ""
  });

  assert.equal(res.originalMessage, messyBengali);
  assert.equal(res.processingStatus, "unavailable");
  assert.equal(res.needsHumanVerification, true);
  assert.equal(res.affectedPeople, null);
  assert.equal(res.injuredPeople, null);
  assert.equal(res.trappedPeople, null);
  assert.equal(res.location, null);
});

test("Deduper matches clear word-reordered locations and blocks ambiguous landmarks", () => {
  const base: Report = {
    id: "P3-DUP-1",
    originalMessage: "Kankarbagh Patna mein baadh aa gayi hai.",
    detectedLanguage: "Romanized Hindi",
    incidentType: "Flood",
    location: "Patna Kankarbagh",
    affectedPeople: 10,
    injuredPeople: null,
    trappedPeople: null,
    requiredResources: [],
    priority: "high",
    status: "awaiting_verification",
    confidenceScore: 0.85,
    isSimulated: false,
    createdAt: "2026-12-05T01:00:00.000Z",
    auditTrail: []
  };

  const matched = findDuplicateCandidates(
    {
      id: "P3-DUP-2",
      originalMessage: "Flooding in Kankarbagh, Patna.",
      location: "Kankarbagh, Patna",
      incidentType: "Flood",
      createdAt: "2026-12-05T02:00:00.000Z",
      evidence: []
    },
    [base]
  );
  assert.equal(matched.length, 1);
  assert.equal(matched[0].decision, "pending");

  for (const ambiguousLoc of ["Railway Station", "Near hospital", "Main market", ""]) {
    const blocked = findDuplicateCandidates(
      {
        id: "P3-DUP-3",
        originalMessage: "Incident reported",
        location: ambiguousLoc,
        incidentType: "Fire",
        createdAt: "2026-12-05T02:00:00.000Z",
        evidence: []
      },
      [{ ...base, location: ambiguousLoc, incidentType: "Fire" }]
    );
    assert.equal(blocked.length, 0, `Expected 0 candidates for ambiguous location "${ambiguousLoc}"`);
  }
});

test("Resource Planner uses live inventory when provided and states 'Availability unknown' otherwise", () => {
  const noInventory = runPlannerStage({
    incidentId: "P3-PLAN-1",
    incidentType: "Flood",
    priority: "critical",
    verifiedLocation: "Kankarbagh, Patna",
    affectedPeople: 20,
    injuredPeople: 2,
    trappedPeople: 4,
    requiredResources: ["Rescue boats", "Ambulances"]
  });

  assert.ok(noInventory.length > 0);
  for (const rec of noInventory) {
    assert.equal(rec.availabilityStatus, "Availability unknown");
    assert.equal(rec.approvalStatus, "pending");
  }

  const withInventory = runPlannerStage({
    incidentId: "P3-PLAN-2",
    incidentType: "Flood",
    priority: "critical",
    verifiedLocation: "Kankarbagh, Patna",
    affectedPeople: 20,
    injuredPeople: 2,
    trappedPeople: 4,
    requiredResources: ["Rescue boats", "Ambulances"],
    availableResources: {
      "Rescue boat": 3,
      Ambulances: 0
    }
  });

  const boatRec = withInventory.find((r) => r.resourceName === "Rescue boats");
  const ambRec = withInventory.find((r) => r.resourceName === "Ambulances");
  const medRec = withInventory.find((r) => r.resourceName === "Medical teams");
  assert.equal(boatRec?.availabilityStatus, "3 unit(s) reported available");
  assert.equal(ambRec?.availabilityStatus, "0 units available");
  assert.equal(medRec?.availabilityStatus, "Availability unknown");
});

test("Trust benchmark computes location accuracy, duplicate metrics, false-positive rate, and limitations", () => {
  const summary = runTrustBenchmark();
  assert.equal(summary.sampleSize, 24);
  assert.equal(summary.duplicatePairCount, 6);
  assert.equal(summary.locationAccuracyRate, 95.8);
  assert.equal(summary.duplicateAccuracyRate, 100);
  assert.equal(summary.duplicatePrecisionRate, 100);
  assert.equal(summary.duplicateRecallRate, 100);
  assert.equal(summary.falsePositiveRate, 11.1);
  assert.ok(summary.limitations.length >= 3);
});

test("translateSystemExplanation localizes deterministic explanations into Hindi and Bengali without mutating custom text", () => {
  const enMsg = "Location is unclear or missing.";
  const hiMsg = translateSystemExplanation(enMsg, "hi");
  const bnMsg = translateSystemExplanation(enMsg, "bn");
  assert.match(hiMsg, /[\u0900-\u097F]/);
  assert.match(bnMsg, /[\u0980-\u09FF]/);

  const customEvidence = "Custom Gemini note: caller mentioned smoke";
  assert.equal(translateSystemExplanation(customEvidence, "hi"), customEvidence);
  assert.equal(translateSystemExplanation(customEvidence, "bn"), customEvidence);
});
