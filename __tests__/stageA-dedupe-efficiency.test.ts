import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DEDUPE_CANDIDATE_COLUMNS,
  listRecentDedupeCandidates
} from "../lib/supabase/dbService";
import { findDuplicateCandidates } from "../lib/ai/pipeline/deduper";

describe("Stage A — Bounded Deduplication Query & Safeguards", () => {
  it("A1: Selects only required columns, applies 24h time bound, and skips child tables", async () => {
    const queriedTables: string[] = [];
    let selectedColumns = "";
    let gteField = "";
    let gteValue = "";
    let neqField = "";
    let neqValue = "";
    let isNullField = "";
    let limitVal = 0;

    const now = Date.now();
    const recentIso = new Date(now - 2 * 60 * 60 * 1000).toISOString();

    const mockSb = {
      from(table: string) {
        queriedTables.push(table);
        const chain = {
          select(cols: string) {
            selectedColumns = cols;
            return chain;
          },
          gte(field: string, val: string) {
            gteField = field;
            gteValue = val;
            return chain;
          },
          neq(field: string, val: string) {
            neqField = field;
            neqValue = val;
            return chain;
          },
          is(field: string, val: null) {
            assert.equal(val, null);
            isNullField = field;
            return chain;
          },
          order() {
            return chain;
          },
          limit(n: number) {
            limitVal = n;
            return Promise.resolve({
              data: [
                {
                  id: "INC-RECENT-1",
                  original_message: "Flood water rising in Kankarbagh Patna, need boats",
                  location_name: "Kankarbagh, Patna",
                  incident_type: "Flood",
                  verification_status: "awaiting_verification",
                  merged_into_id: null,
                  latitude: 25.5941,
                  longitude: 85.1376,
                  created_at: recentIso
                }
              ],
              error: null
            });
          }
        };
        return chain;
      }
    } as unknown as Parameters<typeof listRecentDedupeCandidates>[1];

    const res = await listRecentDedupeCandidates(24, mockSb, 250);
    assert.equal(res.ok, true);
    assert.deepEqual(queriedTables, ["incidents"]);
    assert.equal(selectedColumns, DEDUPE_CANDIDATE_COLUMNS);
    assert.equal(selectedColumns.includes("*"), false);
    assert.equal(gteField, "created_at");
    const cutoffMs = new Date(gteValue).getTime();
    assert.ok(Number.isFinite(cutoffMs));
    assert.ok(now - cutoffMs >= 23.9 * 60 * 60 * 1000 && now - cutoffMs <= 24.1 * 60 * 60 * 1000);
    assert.equal(neqField, "verification_status");
    assert.equal(neqValue, "rejected");
    assert.equal(isNullField, "merged_into_id");
    assert.equal(limitVal, 250);

    // Deduplication decisions & missing-location safeguards remain intact
    const candidates = findDuplicateCandidates(
      {
        id: "INC-NEW-1",
        originalMessage: "Flood water rising in Kankarbagh Patna, need boats",
        location: "Kankarbagh, Patna",
        incidentType: "Flood",
        createdAt: new Date(now).toISOString(),
        evidence: [],
        latitude: 25.595,
        longitude: 85.138
      },
      res.data || []
    );
    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].decision, "pending");

    const missingLoc = findDuplicateCandidates(
      {
        id: "INC-NOLOC",
        originalMessage: "Flood water rising, need boats",
        location: null,
        incidentType: "Flood",
        createdAt: new Date(now).toISOString(),
        evidence: [],
        latitude: 25.595,
        longitude: 85.138
      },
      res.data || []
    );
    assert.equal(missingLoc.length, 0);
  });

  it("A2: Database errors return safe failure result without throwing", async () => {
    const failingSb = {
      from() {
        const chain = {
          select: () => chain,
          gte: () => chain,
          neq: () => chain,
          is: () => chain,
          order: () => chain,
          limit: async () => ({
            data: null,
            error: { message: "Connection timeout", code: "57014" }
          })
        };
        return chain;
      }
    } as unknown as Parameters<typeof listRecentDedupeCandidates>[1];

    const res = await listRecentDedupeCandidates(24, failingSb);
    assert.equal(res.ok, false);
    assert.ok(res.error);
  });

  it("A3: Public report and pipeline analyze routes use listRecentDedupeCandidates", () => {
    const root = process.cwd();
    const publicSrc = fs.readFileSync(
      path.join(root, "app", "api", "public", "report", "route.ts"),
      "utf8"
    );
    const pipelineSrc = fs.readFileSync(
      path.join(root, "app", "api", "pipeline", "analyze", "route.ts"),
      "utf8"
    );
    assert.match(publicSrc, /listRecentDedupeCandidates\s*\(\s*24\s*\)/);
    assert.equal(/listIncidentsAndReports/.test(publicSrc), false);
    assert.match(pipelineSrc, /listRecentDedupeCandidates\s*\(\s*24\s*\)/);
    assert.equal(/listIncidentsAndReports/.test(pipelineSrc), false);
  });

  it("A4: Orders by created_at DESC before limit(250) and selects the latest 250 of 300 eligible records", async () => {
    const baseMs = Date.now();
    // Create 300 eligible records in ascending/unsorted order
    const allRows = Array.from({ length: 300 }, (_, i) => ({
      id: `INC-${String(i + 1).padStart(3, "0")}`,
      original_message:
        i === 299
          ? "Flood in Kankarbagh Patna, 3 people trapped on roof"
          : `Synthetic incident #${i + 1} in Patna`,
      location_name: i === 299 ? "Kankarbagh, Patna" : "Boring Road, Patna",
      incident_type: i === 299 ? "Flood" : "Fire",
      verification_status: "awaiting_verification",
      merged_into_id: null,
      latitude: 25.5941,
      longitude: 85.1376,
      created_at: new Date(baseMs - (300 - i) * 60_000).toISOString()
    }));

    const callOrder: string[] = [];
    const mockSb = {
      from() {
        let working = [...allRows];
        const chain = {
          select() {
            callOrder.push("select");
            return chain;
          },
          gte() {
            callOrder.push("gte");
            return chain;
          },
          neq(field: string, val: string) {
            callOrder.push("neq");
            working = working.filter((r) => (r as Record<string, unknown>)[field] !== val);
            return chain;
          },
          is(field: string, val: null) {
            callOrder.push("is");
            working = working.filter((r) => (r as Record<string, unknown>)[field] === val);
            return chain;
          },
          order(field: string, opts: { ascending: boolean }) {
            callOrder.push(`order:${field}:${opts.ascending ? "asc" : "desc"}`);
            working.sort((a, b) => {
              const ta = new Date(a.created_at).getTime();
              const tb = new Date(b.created_at).getTime();
              return opts.ascending ? ta - tb : tb - ta;
            });
            return chain;
          },
          limit(n: number) {
            callOrder.push(`limit:${n}`);
            return Promise.resolve({ data: working.slice(0, n), error: null });
          }
        };
        return chain;
      }
    } as unknown as Parameters<typeof listRecentDedupeCandidates>[1];

    const res = await listRecentDedupeCandidates(24, mockSb, 250);
    assert.equal(res.ok, true);
    const reports = res.data || [];
    assert.equal(reports.length, 250);

    // Verify order() ran strictly before limit(250)
    const orderIdx = callOrder.indexOf("order:created_at:desc");
    const limitIdx = callOrder.indexOf("limit:250");
    assert.ok(orderIdx >= 0 && limitIdx > orderIdx);

    // Newest record is INC-300; 250th newest is INC-051; older INC-001..INC-050 excluded
    assert.equal(reports[0].id, "INC-300");
    assert.equal(reports[249].id, "INC-051");
    assert.equal(reports.some((r) => r.id === "INC-050"), false);

    // Duplicate detection still matches the newest bounded record
    const cands = findDuplicateCandidates(
      {
        id: "INC-NEW-CHECK",
        originalMessage: "Flood in Kankarbagh Patna, 3 people trapped on roof",
        location: "Kankarbagh, Patna",
        incidentType: "Flood",
        createdAt: new Date(baseMs).toISOString(),
        evidence: [],
        latitude: 25.5945,
        longitude: 85.138
      },
      reports
    );
    assert.equal(cands.length, 1);
    assert.equal(cands[0].candidateIncidentId, "INC-300");
    assert.equal(cands[0].decision, "pending");

    // Verify DB schema enforces verification_status NOT NULL
    const schemaSql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "20261205000001_phase3_schema.sql"),
      "utf8"
    );
    assert.match(schemaSql, /verification_status\s+TEXT\s+NOT\s+NULL/i);
  });
});
