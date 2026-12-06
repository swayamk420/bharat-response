import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createIncidentWithLog } from "../lib/supabase/dbService";
import { isValidCoordinatePair } from "../lib/geocoding/nominatim";
import { AnalyzeReportRequestSchema } from "../lib/ai/schema";

type Row = Record<string, unknown>;

function createSubmissionMockSupabase() {
  const tables: Record<string, Row[]> = {
    incidents: [],
    verification_logs: []
  };
  let seq = 1;
  const nextUuid = () => `00000000-0000-4000-8000-${String(seq++).padStart(12, "0")}`;

  const api = {
    tables,
    from(table: string) {
      const filters: Array<(r: Row) => boolean> = [];
      let op: "select" | "insert" = "select";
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

        if (wantSingle) {
          return { data: matched[0] ?? null, error: matched[0] ? null : { code: "PGRST116" } };
        }
        return { data: matched, error: null };
      };

      const b: Record<string, unknown> = {
        select: () => b,
        insert: (d: Row) => { op = "insert"; payload = d; return b; },
        eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return b; },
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

describe("Phase 4 Task 1 — Citizen Report Submission with Map Pin", () => {
  it("1. submits a report with coordinates and saves to Supabase", async () => {
    const sb = createSubmissionMockSupabase();
    const res = await createIncidentWithLog(
      {
        externalId: "CIT-1",
        originalMessage: "Patna mein baadh aa gayi hai",
        detectedLanguage: "Romanized Hindi",
        incidentType: "Flood",
        locationName: "Patna",
        latitude: 25.5941,
        longitude: 85.1376,
        peopleAffected: 10,
        peopleInjured: null,
        peopleTrapped: 2,
        resourcesNeeded: ["Rescue Boat"],
        priority: "critical",
        aiConfidence: 0.9
      },
      sb
    );
    assert.equal(res.ok, true);
    assert.equal(res.data?.report.latitude, 25.5941);
    assert.equal(res.data?.report.longitude, 85.1376);
    assert.equal(sb.tables.incidents.length, 1);
  });

  it("2. allows submission without coordinates", async () => {
    const sb = createSubmissionMockSupabase();
    const res = await createIncidentWithLog(
      {
        externalId: "CIT-2",
        originalMessage: "কলকাতায় আগুন লেগেছে",
        detectedLanguage: "Bengali",
        incidentType: "Fire",
        locationName: "Kolkata",
        latitude: null,
        longitude: null,
        peopleAffected: null,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "medium",
        aiConfidence: 0.85
      },
      sb
    );
    assert.equal(res.ok, true);
    assert.equal(res.data?.report.latitude, null);
    assert.equal(res.data?.report.longitude, null);
  });

  it("3. rejects invalid coordinates", () => {
    assert.equal(isValidCoordinatePair(95, 85), false);
    assert.equal(isValidCoordinatePair(25, 200), false);
    assert.equal(isValidCoordinatePair(0, 0), false);
    assert.equal(isValidCoordinatePair(25.59, 85.13), true);
  });

  it("4. rejects missing required message", () => {
    const empty = AnalyzeReportRequestSchema.safeParse({ message: "   " });
    assert.equal(empty.success, false);
  });

  it("5. keeps unknown people counts as null", async () => {
    const sb = createSubmissionMockSupabase();
    const res = await createIncidentWithLog(
      {
        externalId: "CIT-5",
        originalMessage: "Waterlogging near bridge",
        detectedLanguage: "English",
        incidentType: "Flood",
        locationName: null,
        peopleAffected: null,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "low",
        aiConfidence: 0.7
      },
      sb
    );
    assert.equal(res.data?.report.affectedPeople, null);
    assert.equal(res.data?.report.injuredPeople, null);
    assert.equal(res.data?.report.trappedPeople, null);
  });

  it("6. prevents duplicate submission on repeated externalId", async () => {
    const sb = createSubmissionMockSupabase();
    const input = {
      externalId: "CIT-IDEMPOTENT-1",
      originalMessage: "Road blocked by landslide",
      detectedLanguage: "English" as const,
      incidentType: "Landslide",
      locationName: "Shimla",
      latitude: 31.1048,
      longitude: 77.1734,
      peopleAffected: null,
      peopleInjured: null,
      peopleTrapped: null,
      resourcesNeeded: [],
      priority: "medium" as const,
      aiConfidence: 0.88
    };
    const first = await createIncidentWithLog(input, sb);
    const second = await createIncidentWithLog(input, sb);
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    assert.equal(sb.tables.incidents.length, 1);
    assert.equal(first.data?.report.id, second.data?.report.id);
  });

  it("7. sets initial verification and location verification status to unverified/awaiting", async () => {
    const sb = createSubmissionMockSupabase();
    const res = await createIncidentWithLog(
      {
        externalId: "CIT-7",
        originalMessage: "Emergency report",
        detectedLanguage: "English",
        incidentType: "Flood",
        locationName: "Patna",
        latitude: 25.6,
        longitude: 85.1,
        peopleAffected: 4,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "medium",
        aiConfidence: 0.85
      },
      sb
    );
    assert.equal(res.data?.report.status, "awaiting_verification");
    assert.equal(res.data?.report.locationVerificationStatus, "unverified");
  });
});
