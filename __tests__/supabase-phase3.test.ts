import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  checkSupabaseServerConfig,
  validateSupabaseUrl
} from "../lib/supabase/server";
import {
  createIncidentWithLog,
  createNotificationDb,
  listIncidentsAndReports,
  markNotificationReadDb,
  migrateLocalStorageData,
  testSupabaseConnection,
  updateIncidentRecord
} from "../lib/supabase/dbService";
import { analyzeCitizenReport } from "../lib/ai/geminiService";

type Row = Record<string, unknown>;

function createMockSupabase(options?: {
  failTable?: string;
  failCode?: string;
  failMessage?: string;
}) {
  const tables: Record<string, Row[]> = {
    incidents: [],
    verification_logs: [],
    notifications: [],
    simulation_sessions: []
  };

  let seq = 1;
  const nextUuid = () =>
    `00000000-0000-4000-8000-${String(seq++).padStart(12, "0")}`;

  const api = {
    tables,
    from(table: string) {
      const filters: Array<(row: Row) => boolean> = [];
      let op: "select" | "insert" | "update" | "delete" = "select";
      let payload: Row | null = null;
      let wantSingle = false;

      const exec = async (): Promise<{ data: unknown; error: unknown }> => {
        if (options?.failTable === table) {
          return {
            data: null,
            error: {
              code: options.failCode || "PGRST500",
              message: options.failMessage || "Simulated DB error"
            }
          };
        }

        const store = tables[table] ?? [];
        const matched = store.filter((r) => filters.every((fn) => fn(r)));

        if (op === "insert" && payload) {
          const extId = payload.external_id as string | null | undefined;
          if (extId && store.some((r) => r.external_id === extId)) {
            return {
              data: null,
              error: { code: "23505", message: "duplicate key value" }
            };
          }
          const now = new Date().toISOString();
          const row: Row = {
            id: nextUuid(),
            created_at: now,
            updated_at: now,
            ...payload
          };
          store.push(row);
          return { data: wantSingle ? row : [row], error: null };
        }

        if (op === "update" && payload) {
          const updatedRows: Row[] = [];
          for (const row of matched) {
            Object.assign(row, payload, { updated_at: new Date().toISOString() });
            updatedRows.push(row);
          }
          if (wantSingle && updatedRows.length === 0) {
            return { data: null, error: { code: "PGRST116", message: "Row not found" } };
          }
          return { data: wantSingle ? updatedRows[0] : updatedRows, error: null };
        }

        if (op === "delete") {
          tables[table] = store.filter((r) => !filters.every((fn) => fn(r)));
          return { data: matched, error: null };
        }

        if (wantSingle) {
          if (matched.length === 0) {
            return { data: null, error: { code: "PGRST116", message: "Row not found" } };
          }
          return { data: matched[0], error: null };
        }
        return { data: matched, error: null };
      };

      const builder: Record<string, unknown> = {
        select() {
          return builder;
        },
        insert(data: Row) {
          op = "insert";
          payload = data;
          return builder;
        },
        update(data: Row) {
          op = "update";
          payload = data;
          return builder;
        },
        delete() {
          op = "delete";
          return builder;
        },
        eq(col: string, val: unknown) {
          filters.push((r) => r[col] === val);
          return builder;
        },
        neq(col: string, val: unknown) {
          filters.push((r) => r[col] !== val);
          return builder;
        },
        not(col: string, _operator: string, val: unknown) {
          if (val === null) {
            filters.push((r) => r[col] !== null && r[col] !== undefined);
          }
          return builder;
        },
        in(col: string, vals: unknown[]) {
          filters.push((r) => vals.includes(r[col]));
          return builder;
        },
        order() {
          return builder;
        },
        limit() {
          return builder;
        },
        single() {
          wantSingle = true;
          return exec();
        },
        then(
          onFulfilled?: (v: unknown) => unknown,
          onRejected?: (e: unknown) => unknown
        ) {
          return exec().then(onFulfilled, onRejected);
        }
      };

      return builder;
    }
  };

  return api as unknown as import("@supabase/supabase-js").SupabaseClient & {
    tables: Record<string, Row[]>;
  };
}

describe("Phase 3 — Supabase Database Integration, Security & Migration", () => {
  it("1. validates Supabase connection and URL configuration", async () => {
    assert.equal(validateSupabaseUrl("https://example.supabase.co"), true);
    assert.equal(validateSupabaseUrl("not-a-url"), false);
    assert.equal(
      checkSupabaseServerConfig({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_SECRET_KEY: "sb_secret_test"
      }).configured,
      true
    );

    const sb = createMockSupabase();
    const res = await testSupabaseConnection(sb);
    assert.equal(res.ok, true);
    assert.equal(res.data?.connected, true);
  });

  it("2. creates an incident and records a creation verification log", async () => {
    const sb = createMockSupabase();
    const res = await createIncidentWithLog(
      {
        externalId: "REP-101",
        originalMessage: "Flood in Patna, 3 trapped",
        detectedLanguage: "English",
        incidentType: "Flood",
        locationName: "Patna",
        peopleAffected: null,
        peopleInjured: null,
        peopleTrapped: 3,
        resourcesNeeded: ["Rescue Team"],
        priority: "critical",
        aiConfidence: 0.92
      },
      sb
    );
    assert.equal(res.ok, true);
    assert.equal(res.data?.report.priority, "critical");
    assert.equal(sb.tables.incidents.length, 1);
    assert.equal(sb.tables.verification_logs.length, 1);
  });

  it("3. retrieves incidents and verification logs", async () => {
    const sb = createMockSupabase();
    await createIncidentWithLog(
      {
        originalMessage: "Fire in Kolkata",
        detectedLanguage: "English",
        incidentType: "Fire",
        locationName: "Kolkata",
        peopleAffected: 4,
        peopleInjured: 1,
        peopleTrapped: 0,
        resourcesNeeded: [],
        priority: "high",
        aiConfidence: 0.88
      },
      sb
    );
    const listRes = await listIncidentsAndReports(sb);
    assert.equal(listRes.ok, true);
    assert.equal(listRes.data?.reports.length, 1);
    assert.equal(listRes.data?.reports[0].auditTrail.length, 1);
  });

  it("4. edits incident fields and saves an edited verification log", async () => {
    const sb = createMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Waterlogging",
        detectedLanguage: "English",
        incidentType: null,
        locationName: null,
        peopleAffected: null,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "low",
        aiConfidence: 0.5
      },
      sb
    );
    const id = created.data!.report.id;
    const edited = await updateIncidentRecord(
      id,
      {
        action: "edited",
        reason: "Operator added location",
        fields: { location: "Guwahati", incidentType: "Flood" }
      },
      sb
    );
    assert.equal(edited.ok, true);
    assert.equal(edited.data?.report.location, "Guwahati");
    assert.equal(sb.tables.verification_logs.length, 2);
  });

  it("5. updates incident status", async () => {
    const sb = createMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Landslide",
        detectedLanguage: "English",
        incidentType: "Landslide",
        locationName: "Shimla",
        peopleAffected: 5,
        peopleInjured: 0,
        peopleTrapped: 0,
        resourcesNeeded: [],
        priority: "medium",
        aiConfidence: 0.9,
        verificationStatus: "verified"
      },
      sb
    );
    const updated = await updateIncidentRecord(
      created.data!.report.id,
      { action: "status", fields: { incidentStatus: "resolved" } },
      sb
    );
    assert.equal(updated.ok, true);
    assert.equal(updated.data?.incident?.status, "resolved");
  });

  it("6. confirms verification and produces verified incident", async () => {
    const sb = createMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Flood in Patna",
        detectedLanguage: "English",
        incidentType: "Flood",
        locationName: "Patna",
        peopleAffected: 5,
        peopleInjured: 0,
        peopleTrapped: 0,
        resourcesNeeded: [],
        priority: "high",
        aiConfidence: 0.9
      },
      sb
    );
    const confirmed = await updateIncidentRecord(
      created.data!.report.id,
      { action: "confirmed", operatorId: "OP-01" },
      sb
    );
    assert.equal(confirmed.ok, true);
    assert.equal(confirmed.data?.report.status, "verified");
    assert.ok(confirmed.data?.incident);
  });

  it("7. rejects verification and retains audit log", async () => {
    const sb = createMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Spam message",
        detectedLanguage: "English",
        incidentType: null,
        locationName: null,
        peopleAffected: null,
        peopleInjured: null,
        peopleTrapped: null,
        resourcesNeeded: [],
        priority: "low",
        aiConfidence: 0.2
      },
      sb
    );
    const rejected = await updateIncidentRecord(
      created.data!.report.id,
      { action: "rejected", reason: "False alarm" },
      sb
    );
    assert.equal(rejected.ok, true);
    assert.equal(rejected.data?.report.status, "rejected");
    assert.equal(rejected.data?.incident, null);
  });

  it("8. persists verification logs with previous and updated data", async () => {
    const sb = createMockSupabase();
    const created = await createIncidentWithLog(
      {
        originalMessage: "Collapse",
        detectedLanguage: "English",
        incidentType: "Collapse",
        locationName: "Delhi",
        peopleAffected: 2,
        peopleInjured: 0,
        peopleTrapped: 0,
        resourcesNeeded: [],
        priority: "medium",
        aiConfidence: 0.85
      },
      sb
    );
    await updateIncidentRecord(
      created.data!.report.id,
      { action: "confirmed" },
      sb
    );
    assert.equal(sb.tables.verification_logs.length, 2);
    assert.equal(sb.tables.verification_logs[1].action, "confirmed");
  });

  it("9. creates notifications in Supabase", async () => {
    const sb = createMockSupabase();
    const res = await createNotificationDb(
      {
        title: "New report received",
        message: "Test notification",
        notificationType: "new_report",
        level: "info"
      },
      sb
    );
    assert.equal(res.ok, true);
    assert.equal(res.data?.read, false);
  });

  it("10. updates notification read status", async () => {
    const sb = createMockSupabase();
    const created = await createNotificationDb(
      {
        title: "Alert",
        message: "Unread alert",
        notificationType: "critical_report",
        level: "critical"
      },
      sb
    );
    const marked = await markNotificationReadDb(created.data!.id, sb);
    assert.equal(marked.ok, true);
    assert.equal(sb.tables.notifications[0].is_read, true);
  });

  it("11. migrates localStorage reports and notifications preserving external_id", async () => {
    const sb = createMockSupabase();
    const res = await migrateLocalStorageData(
      {
        reports: [
          { id: "REP-001", originalMessage: "Flood in Patna", priority: "critical" }
        ],
        notifications: [
          { id: "NOT-001", title: "Alert", description: "Patna flood", kind: "new_report" }
        ]
      },
      sb
    );
    assert.equal(res.ok, true);
    assert.equal(res.data?.reports.imported, 1);
    assert.equal(res.data?.notifications.imported, 1);
    assert.equal(sb.tables.incidents[0].external_id, "REP-001");
  });

  it("12. prevents duplicate imports on repeated migration", async () => {
    const sb = createMockSupabase();
    const payload = {
      reports: [{ id: "REP-001", originalMessage: "Flood in Patna", priority: "critical" as const }],
      notifications: [{ id: "NOT-001", title: "Alert", description: "Patna flood" }]
    };
    await migrateLocalStorageData(payload, sb);
    const second = await migrateLocalStorageData(payload, sb);
    assert.equal(second.ok, true);
    assert.equal(second.data?.reports.imported, 0);
    assert.equal(second.data?.reports.skipped, 1);
    assert.equal(second.data?.notifications.skipped, 1);
    assert.equal(sb.tables.incidents.length, 1);
  });

  it("13. supports Gemini-to-Supabase workflow end-to-end", async () => {
    const sb = createMockSupabase();
    const ai = await analyzeCitizenReport("Flood in Patna, 2 trapped", "REP-AI-1", {
      generateFn: async () =>
        JSON.stringify({
          detectedLanguage: "English",
          languageConfidence: 0.95,
          incidentType: "Flood",
          location: "Patna",
          affectedPeople: 2,
          injuredPeople: null,
          trappedPeople: 2,
          requiredResources: ["Rescue Team"],
          urgency: "immediate",
          aiConfidence: 0.92,
          isContradictory: false,
          isSuspicious: false,
          contradictionOrSuspicionReason: null,
          evidence: [
            { fieldName: "location", extractedValue: "Patna", supportingText: "Patna", explanation: "Named" },
            { fieldName: "trappedPeople", extractedValue: "2", supportingText: "2 trapped", explanation: "Named" }
          ]
        })
    });
    const saved = await createIncidentWithLog(
      {
        externalId: ai.reportId,
        originalMessage: ai.originalMessage,
        detectedLanguage: ai.detectedLanguage,
        incidentType: ai.incidentType,
        locationName: ai.location,
        peopleAffected: ai.affectedPeople,
        peopleInjured: ai.injuredPeople,
        peopleTrapped: ai.trappedPeople,
        resourcesNeeded: ai.requiredResources,
        priority: ai.priority,
        priorityReason: ai.priorityExplanation,
        aiConfidence: ai.confidenceScore,
        processingStatus: ai.processingStatus
      },
      sb
    );
    assert.equal(saved.ok, true);
    assert.equal(saved.data?.report.priority, "critical");
  });

  it("14. handles database failures gracefully without throwing", async () => {
    const sb = createMockSupabase({
      failTable: "incidents",
      failCode: "PGRST205",
      failMessage: "Could not find the table 'public.incidents' in the schema cache"
    });
    const res = await listIncidentsAndReports(sb);
    assert.equal(res.ok, false);
    assert.ok(res.error?.includes("migration"));
  });

  it("15. rejects invalid Supabase configuration and URLs", () => {
    const missing = checkSupabaseServerConfig({});
    assert.equal(missing.configured, false);
    const badUrl = checkSupabaseServerConfig({
      NEXT_PUBLIC_SUPABASE_URL: "invalid-url",
      SUPABASE_SECRET_KEY: "sb_secret_test"
    });
    assert.equal(badUrl.configured, false);
  });

  it("16. migration SQL enables RLS and denies anon/authenticated direct access on all tables", () => {
    const sqlPath = path.resolve(
      process.cwd(),
      "supabase/migrations/20261205000001_phase3_schema.sql"
    );
    const sql = fs.readFileSync(sqlPath, "utf8");
    for (const table of [
      "incidents",
      "verification_logs",
      "notifications",
      "simulation_sessions"
    ]) {
      assert.ok(sql.includes(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`));
      assert.ok(sql.includes(`REVOKE ALL ON TABLE public.${table} FROM anon, authenticated`));
      assert.ok(sql.includes(`deny_anon_${table}`));
      assert.ok(sql.includes(`deny_auth_${table}`));
    }
  });

  it("17. prevents SUPABASE_SECRET_KEY exposure in client/app/components", () => {
    const clientDirs = ["components", "context", "hooks", "lib/supabase/client.ts"];
    for (const target of clientDirs) {
      const full = path.resolve(process.cwd(), target);
      if (!fs.existsSync(full)) continue;
      const stat = fs.statSync(full);
      const files = stat.isDirectory()
        ? fs
            .readdirSync(full, { recursive: true })
            .map((f) => path.join(full, String(f)))
            .filter((f) => /\.(ts|tsx)$/.test(f))
        : [full];
      for (const file of files) {
        const content = fs.readFileSync(file, "utf8");
        assert.equal(
          content.includes("SUPABASE_SECRET_KEY"),
          false,
          `SUPABASE_SECRET_KEY found in ${file}`
        );
        assert.equal(
          content.includes("NEXT_PUBLIC_SUPABASE_SECRET"),
          false,
          `NEXT_PUBLIC_SUPABASE_SECRET found in ${file}`
        );
      }
    }
  });
});
