import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createIncidentWithLog,
  listIncidentsAndReports,
  saveLocationVerificationDb,
  updateIncidentRecord
} from "../lib/supabase/dbService";
import { filterVerifiedMapPoints } from "../components/map/mapHelpers";
import { isValidCoordinatePair } from "../lib/geocoding/nominatim";

type Row = Record<string, unknown>;

function createUnifiedMockSupabase() {
  const tables: Record<string, Row[]> = {
    incidents: [],
    verification_logs: [],
    incident_location_verifications: [],
    notifications: []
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
        return { data: wantSingle ? matched[0] : matched, error: null };
      };

      const b: Record<string, unknown> = {
        select: () => b,
        insert: (d: Row) => { op = "insert"; payload = d; return b; },
        update: (d: Row) => { op = "update"; payload = d; return b; },
        eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return b; },
        in: (c: string, vs: unknown[]) => { filters.push((r) => vs.includes(r[c])); return b; },
        order: () => b,
        limit: () => b,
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

describe("Unified Report, Incident & Map Data Integration", () => {
  it("1. submits a report with coordinates and marks location unverified initially", async () => {
    const sb = createUnifiedMockSupabase();
    const res = await createIncidentWithLog(
      {
        originalMessage: "Flood near Gandhi Maidan",
        detectedLanguage: "English",
        incidentType: "Flood",
        locationName: "Patna",
        latitude: 25.615,
        longitude: 85.141,
        peopleAffected: 10,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "high",
        aiConfidence: 0.9
      },
      sb
    );
    assert.equal(res.ok, true);
    assert.equal(res.data?.report.latitude, 25.615);
    assert.equal(res.data?.report.locationVerificationStatus, "unverified");
  });

  it("2. submits a report without coordinates and keeps them null", async () => {
    const sb = createUnifiedMockSupabase();
    const res = await createIncidentWithLog(
      {
        originalMessage: "Power outage in sector",
        detectedLanguage: "English",
        incidentType: "Power Outage",
        locationName: null,
        peopleAffected: null,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "low",
        aiConfidence: 0.6
      },
      sb
    );
    assert.equal(res.ok, true);
    assert.equal(res.data?.report.latitude, null);
    assert.equal(res.data?.report.longitude, null);
  });

  it("3. saves coordinates to Supabase on the same incident record", async () => {
    const sb = createUnifiedMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Fire in market",
        detectedLanguage: "English",
        incidentType: "Fire",
        locationName: "Kolkata",
        latitude: 22.5726,
        longitude: 88.3639,
        peopleAffected: 5,
        peopleInjured: 1,
        peopleTrapped: 0,
        resourcesNeeded: ["Fire Engine"],
        priority: "high",
        aiConfidence: 0.9
      },
      sb
    );
    const list = await listIncidentsAndReports(sb);
    assert.equal(list.data?.reports[0].id, created.data?.report.id);
    assert.equal(list.data?.reports[0].latitude, 22.5726);
  });

  it("4. edits location and verifies persistence without creating duplicate records", async () => {
    const sb = createUnifiedMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Flooding in Patna",
        detectedLanguage: "English",
        incidentType: "Flood",
        locationName: "Patna",
        peopleAffected: 5,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "medium",
        aiConfidence: 0.85
      },
      sb
    );
    const id = created.data!.report.id;
    await updateIncidentRecord(id, { action: "edited", fields: { location: "Patna Junction" } }, sb);
    assert.equal(sb.tables.incidents.length, 1);
    const list = await listIncidentsAndReports(sb);
    assert.equal(list.data?.reports[0].location, "Patna Junction");
  });

  it("5. confirms a location and displays its marker on the verified map", async () => {
    const sb = createUnifiedMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Bridge collapse",
        detectedLanguage: "English",
        incidentType: "Collapse",
        locationName: "Guwahati",
        peopleAffected: 12,
        peopleInjured: 2,
        peopleTrapped: 1,
        resourcesNeeded: ["Rescue Team"],
        priority: "critical",
        aiConfidence: 0.95
      },
      sb
    );
    const id = created.data!.report.id;
    await saveLocationVerificationDb(
      {
        incidentId: id,
        extractedLocation: "Guwahati",
        verifiedLatitude: 26.1445,
        verifiedLongitude: 91.7362,
        status: "verified"
      },
      sb
    );
    const list = await listIncidentsAndReports(sb);
    const markers = filterVerifiedMapPoints(list.data!.reports);
    assert.equal(markers.length, 1);
    assert.equal(markers[0].id, id);
  });

  it("6. rejects a location and hides its marker from the verified map", async () => {
    const sb = createUnifiedMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Flooding",
        detectedLanguage: "English",
        incidentType: "Flood",
        locationName: "Patna",
        latitude: 25.6,
        longitude: 85.1,
        peopleAffected: 3,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "medium",
        aiConfidence: 0.8
      },
      sb
    );
    const id = created.data!.report.id;
    await saveLocationVerificationDb(
      { incidentId: id, extractedLocation: "Patna", status: "rejected" },
      sb
    );
    const list = await listIncidentsAndReports(sb);
    assert.equal(filterVerifiedMapPoints(list.data!.reports).length, 0);
  });

  it("7. updates priority and status on the single canonical record", async () => {
    const sb = createUnifiedMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Gas leak",
        detectedLanguage: "English",
        incidentType: "Hazmat",
        locationName: "Vadodara",
        peopleAffected: 20,
        peopleInjured: 0,
        peopleTrapped: 0,
        resourcesNeeded: [],
        priority: "high",
        aiConfidence: 0.9
      },
      sb
    );
    const id = created.data!.report.id;
    await updateIncidentRecord(id, { action: "confirmed" }, sb);
    await updateIncidentRecord(id, { action: "status", fields: { incidentStatus: "resolved" } }, sb);
    const list = await listIncidentsAndReports(sb);
    assert.equal(list.data?.incidents[0].id, id);
    assert.equal(list.data?.incidents[0].status, "resolved");
  });

  it("8. prevents duplicate incident creation on location updates", async () => {
    const sb = createUnifiedMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Landslide",
        detectedLanguage: "English",
        incidentType: "Landslide",
        locationName: "Shimla",
        peopleAffected: 4,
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
      {
        incidentId: id,
        extractedLocation: "Shimla",
        verifiedLatitude: 31.1048,
        verifiedLongitude: 77.1734,
        status: "verified"
      },
      sb
    );
    assert.equal(sb.tables.incidents.length, 1);
  });

  it("9. prevents public submissions from defaulting to verified status", async () => {
    const sb = createUnifiedMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Citizen report",
        detectedLanguage: "English",
        incidentType: "Flood",
        locationName: "Patna",
        peopleAffected: 2,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "medium",
        aiConfidence: 0.8
      },
      sb
    );
    assert.equal(created.data?.report.status, "awaiting_verification");
    assert.equal(created.data?.report.locationVerificationStatus, "unverified");
  });

  it("10. rejects invalid coordinates", () => {
    assert.equal(isValidCoordinatePair(91, 85), false);
    assert.equal(isValidCoordinatePair(25, -181), false);
    assert.equal(isValidCoordinatePair(0, 0), false);
    assert.equal(isValidCoordinatePair(NaN, 85), false);
  });

  it("11. derives verified incidents with identical IDs for synchronized views", async () => {
    const sb = createUnifiedMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Cyclone alert",
        detectedLanguage: "English",
        incidentType: "Cyclone",
        locationName: "Puri",
        peopleAffected: 100,
        peopleInjured: 0,
        peopleTrapped: 0,
        resourcesNeeded: ["Shelters"],
        priority: "critical",
        aiConfidence: 0.95
      },
      sb
    );
    const id = created.data!.report.id;
    await updateIncidentRecord(id, { action: "confirmed" }, sb);
    const list = await listIncidentsAndReports(sb);
    assert.equal(list.data?.reports[0].id, list.data?.incidents[0].id);
  });

  it("12. preserves original citizen report verbatim after location edits", async () => {
    const sb = createUnifiedMockSupabase();
    const originalMsg = "पटना में बाढ़ आ गई है, मदद चाहिए";
    const created = await createIncidentWithLog(
      {
        originalMessage: originalMsg,
        detectedLanguage: "Hindi",
        incidentType: "Flood",
        locationName: "Patna",
        peopleAffected: null,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "low",
        aiConfidence: 0.85
      },
      sb
    );
    const id = created.data!.report.id;
    await saveLocationVerificationDb(
      {
        incidentId: id,
        extractedLocation: "Patna",
        verifiedLatitude: 25.5941,
        verifiedLongitude: 85.1376,
        status: "verified"
      },
      sb
    );
    const list = await listIncidentsAndReports(sb);
    assert.equal(list.data?.reports[0].originalMessage, originalMsg);
  });
});
