import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decideDuplicateCandidateDb } from "../lib/supabase/operationsRepo";
import { requireOperatorApi } from "../lib/auth/operatorAuth";

interface MockCandidateRow {
  id: string;
  incident_id: string;
  candidate_incident_id: string;
  decision: string;
  operator_id?: string | null;
  decided_at?: string | null;
}

interface MockIncidentRow {
  id: string;
  merged_into_id: string | null;
}

function createScopedDuplicateMockSupabase(
  initialCandidates: MockCandidateRow[],
  initialIncidents: MockIncidentRow[]
) {
  const candidates = initialCandidates.map((c) => ({ ...c }));
  const incidents = initialIncidents.map((i) => ({ ...i }));
  const logs: Array<Record<string, unknown>> = [];
  const recordedFilters: Array<{ op: "select" | "update"; eqs: Array<[string, unknown]> }> = [];

  const client = {
    from(table: string) {
      if (table === "verification_logs") {
        return {
          insert(payload: Record<string, unknown>) {
            logs.push(payload);
            return Promise.resolve({ data: [payload], error: null });
          }
        };
      }

      if (table === "incidents") {
        return {
          update(fields: Record<string, unknown>) {
            return {
              eq(col: string, val: unknown) {
                for (const inc of incidents) {
                  if ((inc as unknown as Record<string, unknown>)[col] === val) {
                    Object.assign(inc, fields);
                  }
                }
                return Promise.resolve({ data: null, error: null });
              }
            };
          }
        };
      }

      if (table === "incident_duplicate_candidates") {
        return {
          select() {
            const eqs: Array<[string, unknown]> = [];
            const chain = {
              eq(col: string, val: unknown) {
                eqs.push([col, val]);
                return chain;
              },
              maybeSingle() {
                recordedFilters.push({ op: "select", eqs: [...eqs] });
                const match = candidates.find((c) =>
                  eqs.every(([col, val]) => (c as unknown as Record<string, unknown>)[col] === val)
                );
                return Promise.resolve({ data: match ?? null, error: null });
              }
            };
            return chain;
          },
          update(fields: Record<string, unknown>) {
            const eqs: Array<[string, unknown]> = [];
            const chain = {
              eq(col: string, val: unknown) {
                eqs.push([col, val]);
                return chain;
              },
              select() {
                recordedFilters.push({ op: "update", eqs: [...eqs] });
                const matched = candidates.filter((c) =>
                  eqs.every(([col, val]) => (c as unknown as Record<string, unknown>)[col] === val)
                );
                for (const row of matched) {
                  Object.assign(row, fields);
                }
                return Promise.resolve({
                  data: matched.map((m) => ({
                    id: m.id,
                    candidate_incident_id: m.candidate_incident_id
                  })),
                  error: null
                });
              }
            };
            return chain;
          }
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    }
  } as unknown as SupabaseClient;

  return { client, candidates, incidents, logs, recordedFilters };
}

describe("Incident Duplicate Candidate Scoping & Security", () => {
  it("prevents modifying Incident A's duplicate candidate via Incident B's incidentId", async () => {
    const mock = createScopedDuplicateMockSupabase(
      [
        {
          id: "cand-a1",
          incident_id: "inc-A",
          candidate_incident_id: "inc-C",
          decision: "pending"
        }
      ],
      [
        { id: "inc-A", merged_into_id: null },
        { id: "inc-B", merged_into_id: null }
      ]
    );

    const res = await decideDuplicateCandidateDb(
      "cand-a1",
      "inc-B",
      "confirmed_duplicate",
      "op@bharatresponse.org",
      mock.client
    );

    assert.equal(res.ok, false);
    assert.equal(res.code, "NOT_FOUND");
    assert.equal(mock.candidates[0].decision, "pending");
    assert.equal(mock.incidents[0].merged_into_id, null);
    assert.equal(mock.incidents[1].merged_into_id, null);
    assert.equal(mock.logs.length, 0);
    assert.deepEqual(mock.recordedFilters[0], {
      op: "select",
      eqs: [
        ["id", "cand-a1"],
        ["incident_id", "inc-B"]
      ]
    });
  });

  it("allows valid scoped duplicate decision and updates merged_into_id on the owning incident", async () => {
    const mock = createScopedDuplicateMockSupabase(
      [
        {
          id: "cand-a1",
          incident_id: "inc-A",
          candidate_incident_id: "inc-C",
          decision: "pending"
        }
      ],
      [
        { id: "inc-A", merged_into_id: null },
        { id: "inc-B", merged_into_id: null }
      ]
    );

    const res = await decideDuplicateCandidateDb(
      "cand-a1",
      "inc-A",
      "confirmed_duplicate",
      "op@bharatresponse.org",
      mock.client
    );

    assert.equal(res.ok, true);
    assert.deepEqual(res.data, { updated: true });
    assert.equal(mock.candidates[0].decision, "confirmed_duplicate");
    assert.equal(mock.incidents[0].merged_into_id, "inc-C");
    assert.equal(mock.incidents[1].merged_into_id, null);
    assert.equal(mock.logs.length, 1);
    assert.equal(mock.logs[0].incident_id, "inc-A");
    assert.deepEqual(mock.recordedFilters[1], {
      op: "update",
      eqs: [
        ["id", "cand-a1"],
        ["incident_id", "inc-A"]
      ]
    });
  });

  it("returns NOT_FOUND when duplicate candidate does not exist", async () => {
    const mock = createScopedDuplicateMockSupabase([], [{ id: "inc-A", merged_into_id: null }]);

    const res = await decideDuplicateCandidateDb(
      "cand-missing",
      "inc-A",
      "rejected_duplicate",
      "op@bharatresponse.org",
      mock.client
    );

    assert.equal(res.ok, false);
    assert.equal(res.code, "NOT_FOUND");
    assert.equal(mock.logs.length, 0);
  });

  it("rejects unauthorized requests via requireOperatorApi", async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key";
    try {
      const req = new NextRequest("http://localhost:3000/api/incidents/inc-A/duplicates", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ candidateId: "cand-a1", decision: "kept_separate" })
      });
      const authRes = await requireOperatorApi(req);
      assert.equal(authRes.ok, false);
      if (!authRes.ok) {
        assert.equal(authRes.response.status, 401);
      }
    } finally {
      process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
    }
  });

  it("route handler validates IDs (400), maps NOT_FOUND (404), and passes trimmed incidentId", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "app", "api", "incidents", "[id]", "duplicates", "route.ts"),
      "utf8"
    );
    assert.match(src, /isValidIdentifier\(id\)/);
    assert.match(src, /isValidIdentifier\(bodyParsed\.data\.candidateId\)/);
    assert.match(src, /status:\s*400/);
    assert.match(src, /res\.code === "NOT_FOUND" \? 404 : 503/);
    assert.match(src, /id\.trim\(\)/);
  });
});
