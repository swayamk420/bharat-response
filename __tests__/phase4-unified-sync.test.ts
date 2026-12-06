import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CreateIncidentSchema,
  DecideDuplicateSchema,
  DecideResourceSchema,
  PatchIncidentSchema,
  PublicReportSubmissionSchema,
  VerifyLocationSchema,
  validateCoordinatePairInput
} from "../lib/validation/incidentSchemas";
import {
  mapIncidentRowToIncident,
  mapIncidentRowToReport
} from "../lib/supabase/dbService";

const ROOT = path.resolve(__dirname, "..", "..", "..");

test("PublicReportSubmissionSchema preserves null counts and strips privileged fields", () => {
  const parsed = PublicReportSubmissionSchema.safeParse({
    reportId: "REP-PHASE4-1",
    message: "Water rising near Kankarbagh",
    locationName: "Kankarbagh, Patna",
    affectedPeople: null,
    injuredPeople: null,
    trappedPeople: null,
    verificationStatus: "verified",
    priority: "critical",
    isSimulated: true
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.affectedPeople, null);
    assert.equal(parsed.data.injuredPeople, null);
    assert.equal(parsed.data.trappedPeople, null);
    assert.equal("verificationStatus" in parsed.data, false);
    assert.equal("priority" in parsed.data, false);
    assert.equal("isSimulated" in parsed.data, false);
  }
});

test("PublicReportSubmissionSchema rejects negative counts and blank messages", () => {
  assert.equal(
    PublicReportSubmissionSchema.safeParse({ message: "   " }).success,
    false
  );
  assert.equal(
    PublicReportSubmissionSchema.safeParse({
      message: "Flood report",
      locationName: "Patna",
      affectedPeople: -1
    }).success,
    false
  );
});

test("validateCoordinatePairInput rejects half-null and out-of-bounds coordinates", () => {
  assert.deepEqual(validateCoordinatePairInput(null, null), {
    valid: true,
    hasCoords: false
  });
  assert.deepEqual(validateCoordinatePairInput(25.5941, 85.1376), {
    valid: true,
    hasCoords: true
  });
  assert.equal(validateCoordinatePairInput(25.5941, null).valid, false);
  assert.equal(validateCoordinatePairInput(null, 85.1376).valid, false);
  assert.equal(validateCoordinatePairInput(95, 85.1376).valid, false);
  assert.equal(validateCoordinatePairInput(25.5941, 200).valid, false);
});

test("Operator mutation schemas validate statuses, priorities, and decisions", () => {
  assert.equal(
    CreateIncidentSchema.safeParse({
      originalMessage: "Bridge damaged",
      priority: "high",
      verificationStatus: "awaiting_verification"
    }).success,
    true
  );
  assert.equal(
    PatchIncidentSchema.safeParse({
      action: "confirmed",
      fields: { incidentStatus: "in_progress" }
    }).success,
    true
  );
  assert.equal(
    VerifyLocationSchema.safeParse({
      status: "verified",
      latitude: 25.5941,
      longitude: 85.1376
    }).success,
    true
  );
  assert.equal(
    DecideDuplicateSchema.safeParse({
      candidateId: "cand-1",
      decision: "kept_separate"
    }).success,
    true
  );
  assert.equal(
    DecideResourceSchema.safeParse({
      recommendationId: "rec-1",
      approvalStatus: "approved"
    }).success,
    true
  );
});

test("mapIncidentRowToReport and mapIncidentRowToIncident preserve externalId and null counts", () => {
  const row = {
    id: "11111111-1111-1111-1111-111111111111",
    external_id: "REP-PHASE4-MAP",
    original_message: "Test message",
    detected_language: "English",
    language_confidence: 0.95,
    incident_type: "Flood",
    location_name: "Patna, Bihar",
    latitude: null,
    longitude: null,
    people_affected: null,
    people_injured: null,
    people_trapped: null,
    resources_needed: [],
    urgency: "moderate",
    priority: "medium",
    priority_reason: null,
    ai_confidence: 0.9,
    verification_status: "awaiting_verification",
    verification_reasons: [],
    evidence: [],
    incident_status: "active",
    processing_status: "completed",
    processing_error: null,
    location_verification_status: "unverified" as const,
    location_verified_at: null,
    is_simulated: false,
    created_at: "2026-12-05T10:00:00.000Z",
    updated_at: "2026-12-05T10:00:00.000Z"
  };

  const report = mapIncidentRowToReport(row, []);
  const incident = mapIncidentRowToIncident(row);

  assert.equal(report.externalId, "REP-PHASE4-MAP");
  assert.equal(report.affectedPeople, null);
  assert.equal(report.injuredPeople, null);
  assert.equal(report.trappedPeople, null);
  assert.equal(report.locationVerificationStatus, "unverified");
  assert.equal(report.isSimulated, false);
  assert.equal(incident.externalId, "REP-PHASE4-MAP");
  assert.equal(incident.locationVerificationStatus, "unverified");
});

test("Phase 4 SQL migration adds coordinate pairing and non-empty message constraints", () => {
  const sql = fs.readFileSync(
    path.join(ROOT, "supabase", "migrations", "20261205000005_phase4_unified_sync_hardening.sql"),
    "utf8"
  );
  assert.match(sql, /chk_incidents_coords_paired/);
  assert.match(sql, /chk_incidents_nonempty_message/);
  assert.match(sql, /idx_incidents_external_id/);
  assert.match(sql, /idx_notifications_related_external_id/);
  assert.doesNotMatch(sql, /CREATE TABLE/i);
});

test("API routes use shared incidentSchemas and record authenticated operator identity", () => {
  const routes = [
    "app/api/public/report/route.ts",
    "app/api/incidents/route.ts",
    "app/api/incidents/[id]/route.ts",
    "app/api/incidents/[id]/location/route.ts",
    "app/api/incidents/[id]/duplicates/route.ts",
    "app/api/incidents/[id]/resources/route.ts"
  ];
  for (const rel of routes) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.match(content, /@\/lib\/validation\/incidentSchemas/, `${rel} must use shared schemas`);
  }

  for (const rel of routes.slice(2)) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.match(content, /auth\.operator\.email/, `${rel} must record authenticated operator email`);
  }
});
