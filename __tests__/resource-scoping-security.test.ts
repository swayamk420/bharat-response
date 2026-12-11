import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decideResourceRecommendationDb } from "../lib/supabase/operationsRepo";
import { isValidIdentifier } from "../lib/validation/incidentSchemas";
import { requireOperatorApi } from "../lib/auth/operatorAuth";

interface MockRecommendationRow {
  id: string;
  incident_id: string;
  resource_name: string;
  required_quantity: number | null;
  approval_status: string;
  operator_note: string | null;
  operator_id?: string | null;
  decided_at?: string | null;
}

function createScopedMockSupabase(initialRecs: MockRecommendationRow[]) {
  const recs = initialRecs.map((r) => ({ ...r }));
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

      if (table === "resource_recommendations") {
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
                const match = recs.find((r) =>
                  eqs.every(([c, v]) => (r as unknown as Record<string, unknown>)[c] === v)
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
                const matched = recs.filter((r) =>
                  eqs.every(([c, v]) => (r as unknown as Record<string, unknown>)[c] === v)
                );
                for (const row of matched) {
                  Object.assign(row, fields);
                }
                return Promise.resolve({ data: matched.map((m) => ({ id: m.id })), error: null });
              }
            };
            return chain;
          }
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    }
  } as unknown as SupabaseClient;

  return { client, recs, logs, recordedFilters };
}

describe("Incident Resource Recommendation Scoping & Security", () => {
  it("prevents modifying Incident A's recommendation via Incident B's incidentId", async () => {
    const mock = createScopedMockSupabase([
      {
        id: "rec-a1",
        incident_id: "inc-A",
        resource_name: "Rescue Boat",
        required_quantity: 2,
        approval_status: "pending",
        operator_note: null
      }
    ]);

    const res = await decideResourceRecommendationDb(
      "rec-a1",
      {
        incidentId: "inc-B",
        approvalStatus: "approved",
        operatorId: "op@bharatresponse.org"
      },
      mock.client
    );

    assert.equal(res.ok, false);
    assert.equal(res.code, "NOT_FOUND");
    assert.equal(mock.recs[0].approval_status, "pending");
    assert.equal(mock.logs.length, 0);
    assert.deepEqual(mock.recordedFilters[0], {
      op: "select",
      eqs: [
        ["id", "rec-a1"],
        ["incident_id", "inc-B"]
      ]
    });
  });

  it("allows valid scoped update when recommendation belongs to the target incident", async () => {
    const mock = createScopedMockSupabase([
      {
        id: "rec-a1",
        incident_id: "inc-A",
        resource_name: "Rescue Boat",
        required_quantity: 2,
        approval_status: "pending",
        operator_note: null
      }
    ]);

    const res = await decideResourceRecommendationDb(
      "rec-a1",
      {
        incidentId: "inc-A",
        approvalStatus: "approved",
        editedQuantity: 4,
        operatorNote: "Verified by ops",
        operatorId: "op@bharatresponse.org"
      },
      mock.client
    );

    assert.equal(res.ok, true);
    assert.deepEqual(res.data, { updated: true });
    assert.equal(mock.recs[0].approval_status, "approved");
    assert.equal(mock.recs[0].required_quantity, 4);
    assert.equal(mock.logs.length, 1);
    assert.equal(mock.logs[0].incident_id, "inc-A");
    assert.deepEqual(mock.recordedFilters[1], {
      op: "update",
      eqs: [
        ["id", "rec-a1"],
        ["incident_id", "inc-A"]
      ]
    });
  });

  it("returns NOT_FOUND when recommendation does not exist", async () => {
    const mock = createScopedMockSupabase([]);
    const res = await decideResourceRecommendationDb(
      "rec-missing",
      {
        incidentId: "inc-A",
        approvalStatus: "rejected",
        operatorId: "op@bharatresponse.org"
      },
      mock.client
    );

    assert.equal(res.ok, false);
    assert.equal(res.code, "NOT_FOUND");
    assert.equal(mock.logs.length, 0);
  });

  it("rejects invalid incident and recommendation identifiers", () => {
    assert.equal(isValidIdentifier(""), false);
    assert.equal(isValidIdentifier("   "), false);
    assert.equal(isValidIdentifier("../etc/passwd"), false);
    assert.equal(isValidIdentifier("id with spaces"), false);
    assert.equal(isValidIdentifier("a".repeat(65)), false);
    assert.equal(isValidIdentifier("550e8400-e29b-41d4-a716-446655440000"), true);
    assert.equal(isValidIdentifier("inc_123-abc"), true);
  });

  it("rejects unauthorized operator requests via requireOperatorApi", async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key";
    try {
      const req = new NextRequest("http://localhost:3000/api/incidents/inc-A/resources", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recommendationId: "rec-a1", approvalStatus: "approved" })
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

  it("route handler enforces auth, validates IDs (400), maps NOT_FOUND (404), and passes incidentId", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "app", "api", "incidents", "[id]", "resources", "route.ts"),
      "utf8"
    );
    assert.match(src, /requireOperatorApi\(request\)/);
    assert.match(src, /context:\s*\{\s*params:\s*Promise<\{\s*id:\s*string\s*\}>\s*\}/);
    assert.match(src, /isValidIdentifier\(id\)/);
    assert.match(src, /isValidIdentifier\(bodyParsed\.data\.recommendationId\)/);
    assert.match(src, /status:\s*400/);
    assert.match(src, /res\.code === "NOT_FOUND" \? 404 : 503/);
    assert.match(src, /incidentId:\s*id\.trim\(\)/);
  });
});
