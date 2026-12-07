import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { updateIncidentRecord } from "../lib/supabase/incidentsRepo";
import {
  buildIncidentPatchBody,
  FOCUS_SYNC_COOLDOWN_MS,
  INCIDENTS_PAGE_LIMIT,
  parseApiErrorMessage,
  shouldSkipRefresh
} from "../context/emergencyHelpers";

const ROOT = process.cwd();

function createMockSupabase(initialUpdatedAt: string) {
  let currentRow = {
    id: "inc-conc-1",
    external_id: "EXT-1",
    original_message: "Flooding near Bridge Road",
    detected_language: "English",
    language_confidence: 0.95,
    incident_type: "Flooding",
    location_name: "Bridge Road",
    latitude: null,
    longitude: null,
    people_affected: 12,
    people_injured: 0,
    people_trapped: 0,
    resources_needed: ["Rescue boat"],
    urgency: "high",
    priority: "high",
    priority_reason: "Active flooding",
    ai_confidence: 0.9,
    verification_status: "awaiting_verification",
    verification_reasons: [],
    evidence: [],
    incident_status: "active",
    processing_status: "completed",
    processing_error: null,
    is_simulated: false,
    created_at: "2026-01-01T10:00:00.000Z",
    updated_at: initialUpdatedAt
  };

  let updateCalls = 0;

  const client = {
    from(table: string) {
      if (table === "incidents") {
        return {
          select() {
            return {
              eq() {
                return {
                  async single() {
                    return { data: { ...currentRow }, error: null };
                  }
                };
              }
            };
          },
          update(payload: Record<string, unknown>) {
            updateCalls += 1;
            currentRow = {
              ...currentRow,
              ...payload,
              updated_at: "2026-01-01T10:05:00.000Z"
            };
            return {
              eq() {
                return {
                  select() {
                    return {
                      async single() {
                        return { data: { ...currentRow }, error: null };
                      }
                    };
                  }
                };
              }
            };
          }
        };
      }
      if (table === "verification_logs") {
        return {
          async insert() {
            return { data: null, error: null };
          },
          select() {
            return {
              eq() {
                return {
                  async order() {
                    return { data: [], error: null };
                  }
                };
              }
            };
          }
        };
      }
      throw new Error(`Unexpected table ${table}`);
    }
  } as unknown as SupabaseClient;

  return {
    client,
    getUpdateCalls: () => updateCalls
  };
}

test("Two-operator optimistic concurrency: matching expectedUpdatedAt succeeds, stale version returns CONFLICT", async () => {
  const initialVersion = "2026-01-01T10:00:00.000Z";
  const mock = createMockSupabase(initialVersion);

  // Operator A succeeds with current expectedUpdatedAt
  const opA = await updateIncidentRecord(
    "inc-conc-1",
    {
      action: "confirmed",
      operatorId: "OP-A",
      expectedUpdatedAt: initialVersion
    },
    mock.client
  );
  assert.equal(opA.ok, true);
  assert.equal(opA.data?.report.status, "verified");
  assert.equal(opA.data?.report.updatedAt, "2026-01-01T10:05:00.000Z");
  assert.equal(mock.getUpdateCalls(), 1);

  // Operator B sends stale expectedUpdatedAt -> must be rejected with CONFLICT without calling update
  const opB = await updateIncidentRecord(
    "inc-conc-1",
    {
      action: "rejected",
      operatorId: "OP-B",
      reason: "Duplicate",
      expectedUpdatedAt: initialVersion
    },
    mock.client
  );
  assert.equal(opB.ok, false);
  assert.equal(opB.code, "CONFLICT");
  assert.equal(mock.getUpdateCalls(), 1);
});

test("emergencyHelpers attaches expectedUpdatedAt, formats 409 messages, and throttles focus refreshes", () => {
  const body = buildIncidentPatchBody(
    "confirmed",
    { operatorId: "OP-1" },
    { updatedAt: "2026-01-01T10:00:00.000Z", processingTimestamp: "2026-01-01T09:59:00.000Z" }
  );
  assert.equal(body.expectedUpdatedAt, "2026-01-01T10:00:00.000Z");

  const fallbackBody = buildIncidentPatchBody(
    "edited",
    { reason: "fix" },
    { processingTimestamp: "2026-01-01T09:59:00.000Z" }
  );
  assert.equal(fallbackBody.expectedUpdatedAt, "2026-01-01T09:59:00.000Z");

  const conflictMsg = parseApiErrorMessage(409, { code: "CONFLICT" }, "Fallback");
  assert.match(conflictMsg, /conflict/i);

  const now = 100_000;
  assert.equal(shouldSkipRefresh(now - 2_000, now, false), true);
  assert.equal(shouldSkipRefresh(now - FOCUS_SYNC_COOLDOWN_MS - 1, now, false), false);
  assert.equal(shouldSkipRefresh(now - 100, now, true), false);
  assert.equal(INCIDENTS_PAGE_LIMIT, 100);
});

test("EmergencyContext uses paginated incidents, removes client pipeline imports, and avoids silent mutation catches", () => {
  const ctxSrc = fs.readFileSync(path.join(ROOT, "context", "EmergencyContext.tsx"), "utf8");
  assert.match(ctxSrc, /\/api\/incidents\?limit=\$\{INCIDENTS_PAGE_LIMIT\}/);
  assert.doesNotMatch(ctxSrc, /lib\/ai\/pipeline\/(deduper|planner|auditor)/);
  assert.doesNotMatch(ctxSrc, /\.catch\(\(\)\s*=>\s*\{\s*\}\)/);

  const dbBarrel = fs.readFileSync(path.join(ROOT, "lib", "supabase", "dbService.ts"), "utf8");
  const i18nBarrel = fs.readFileSync(path.join(ROOT, "lib", "i18n", "translations.ts"), "utf8");
  assert.ok(dbBarrel.split(/\r?\n/).length < 100);
  assert.ok(i18nBarrel.split(/\r?\n/).length < 100);
});
