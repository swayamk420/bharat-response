import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createIncidentWithLog,
  listIncidentsAndReports,
  saveLocationVerificationDb
} from "../lib/supabase/dbService";
import { filterVerifiedMapPoints } from "../components/map/mapHelpers";

type Row = Record<string, unknown>;

function createLocationTestMockSupabase() {
  const tables: Record<string, Row[]> = {
    incidents: [],
    verification_logs: [],
    incident_location_verifications: []
  };
  let seq = 1;
  const nextUuid = () => `00000000-0000-4000-8000-${String(seq++).padStart(12, "0")}`;

  const api = {
    tables,
    from(table: string) {
      const filters: Array<(r: Row) => boolean> = [];
      let op: "select" | "insert" | "update" = "select";
      let payload: Row | null = null;
      let wantSingle = false;
      let limitCount: number | null = null;

      const exec = async (): Promise<{ data: unknown; error: unknown }> => {
        const store = tables[table] ?? [];
        const matched = store.filter((r) => filters.every((fn) => fn(r)));

        if (op === "insert" && payload) {
          const now = new Date().toISOString();
          const row: Row = { id: nextUuid(), created_at: now, updated_at: now, ...payload };
          store.push(row);
          return { data: wantSingle ? row : [row], error: null };
        }
        if (op === "update" && payload) {
          const updated: Row[] = [];
          for (const r of matched) {
            Object.assign(r, payload, { updated_at: new Date().toISOString() });
            updated.push(r);
          }
          return { data: wantSingle ? updated[0] : updated, error: null };
        }
        const sliced = limitCount !== null ? matched.slice(-limitCount).reverse() : matched;
        return { data: wantSingle ? sliced[0] ?? null : sliced, error: null };
      };

      const b: Record<string, unknown> = {
        select: () => b,
        insert: (d: Row) => { op = "insert"; payload = d; return b; },
        update: (d: Row) => { op = "update"; payload = d; return b; },
        eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return b; },
        in: (c: string, vs: unknown[]) => { filters.push((r) => vs.includes(r[c])); return b; },
        order: () => b,
        limit: (n: number) => { limitCount = n; return b; },
        single: () => { wantSingle = true; return exec(); },
        then: (f?: (v: unknown) => unknown, r?: (e: unknown) => unknown) => exec().then(f, r)
      };
      return b;
    }
  };

  return api as unknown as import("@supabase/supabase-js").SupabaseClient & {
    tables: Record<string, Row[]>;
  };
}

describe("Phase 4 Task 3 — Complete Location Verification Workflow", () => {
  it("1. confirms location, persists verified timestamp and verification log", async () => {
    const sb = createLocationTestMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Flood in Patna",
        detectedLanguage: "English",
        incidentType: "Flood",
        locationName: "Patna",
        latitude: 25.5941,
        longitude: 85.1376,
        peopleAffected: 10,
        peopleInjured: null,
        peopleTrapped: 2,
        resourcesNeeded: [],
        priority: "critical",
        aiConfidence: 0.9
      },
      sb
    );
    const id = created.data!.report.id;
    const verif = await saveLocationVerificationDb(
      {
        incidentId: id,
        extractedLocation: "Patna",
        verifiedLatitude: 25.5941,
        verifiedLongitude: 85.1376,
        status: "verified",
        operatorDecision: "Operator verified coordinates (25.5941, 85.1376)"
      },
      sb
    );
    assert.equal(verif.ok, true);
    const list = await listIncidentsAndReports(sb);
    assert.equal(list.data?.reports[0].locationVerificationStatus, "verified");
    assert.ok(list.data?.reports[0].locationVerifiedAt);
    assert.equal(sb.tables.verification_logs.length, 2);
  });

  it("2. rejects location, clears coordinates, preserves report & audit log", async () => {
    const sb = createLocationTestMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Fire near market",
        detectedLanguage: "English",
        incidentType: "Fire",
        locationName: "Kolkata",
        latitude: 22.5726,
        longitude: 88.3639,
        peopleAffected: 5,
        peopleInjured: 1,
        peopleTrapped: 0,
        resourcesNeeded: [],
        priority: "high",
        aiConfidence: 0.85
      },
      sb
    );
    const id = created.data!.report.id;
    await saveLocationVerificationDb(
      { incidentId: id, extractedLocation: "Kolkata", status: "rejected", operatorDecision: "Incorrect coordinates" },
      sb
    );
    const list = await listIncidentsAndReports(sb);
    assert.equal(list.data?.reports[0].locationVerificationStatus, "rejected");
    assert.equal(list.data?.reports[0].latitude, null);
    assert.equal(list.data?.reports[0].longitude, null);
    assert.equal(filterVerifiedMapPoints(list.data!.reports).length, 0);
    assert.equal(list.data?.reports[0].auditTrail.length, 2);
  });

  it("3. edits coordinates on the same incident record and preserves original message", async () => {
    const sb = createLocationTestMockSupabase();
    const originalMsg = "पटना में बाढ़ आ गई है";
    const created = await createIncidentWithLog(
      {
        originalMessage: originalMsg,
        detectedLanguage: "Hindi",
        incidentType: "Flood",
        locationName: "Patna",
        latitude: 25.5,
        longitude: 85.1,
        peopleAffected: null,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "medium",
        aiConfidence: 0.85
      },
      sb
    );
    const id = created.data!.report.id;
    await saveLocationVerificationDb(
      {
        incidentId: id,
        extractedLocation: "Patna",
        verifiedLatitude: 25.615,
        verifiedLongitude: 85.141,
        status: "verified"
      },
      sb
    );
    assert.equal(sb.tables.incidents.length, 1);
    const list = await listIncidentsAndReports(sb);
    assert.equal(list.data?.reports[0].latitude, 25.615);
    assert.equal(list.data?.reports[0].longitude, 85.141);
    assert.equal(list.data?.reports[0].originalMessage, originalMsg);
  });

  it("4. prevents duplicate verification logs on repeated identical confirmation", async () => {
    const sb = createLocationTestMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Landslide",
        detectedLanguage: "English",
        incidentType: "Landslide",
        locationName: "Shimla",
        peopleAffected: 3,
        peopleInjured: 0,
        peopleTrapped: 0,
        resourcesNeeded: [],
        priority: "medium",
        aiConfidence: 0.85
      },
      sb
    );
    const id = created.data!.report.id;
    await saveLocationVerificationDb(
      { incidentId: id, extractedLocation: "Shimla", verifiedLatitude: 31.1048, verifiedLongitude: 77.1734, status: "verified" },
      sb
    );
    await saveLocationVerificationDb(
      { incidentId: id, extractedLocation: "Shimla", verifiedLatitude: 31.1048, verifiedLongitude: 77.1734, status: "verified" },
      sb
    );
    assert.equal(sb.tables.verification_logs.length, 2);
  });

  it("5. marker filter excludes pending, rejected, missing, and invalid coordinates", () => {
    const filtered = filterVerifiedMapPoints([
      { id: "1", status: "awaiting_verification", locationVerificationStatus: "verified", latitude: 25.6, longitude: 85.1 },
      { id: "2", status: "awaiting_verification", locationVerificationStatus: "unverified", latitude: 25.6, longitude: 85.1 },
      { id: "3", status: "rejected", locationVerificationStatus: "verified", latitude: 25.6, longitude: 85.1 },
      { id: "4", status: "verified", locationVerificationStatus: "rejected", latitude: 25.6, longitude: 85.1 },
      { id: "5", status: "verified", locationVerificationStatus: "verified", latitude: null, longitude: null },
      { id: "6", status: "verified", locationVerificationStatus: "verified", latitude: 95, longitude: 85.1 }
    ]);
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].id, "1");
  });
});
