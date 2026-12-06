import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { checkRateLimitDistributed } from "../lib/rateLimit";

describe("Stage B — Security Hardening Verification", () => {
  it("B1: All [id] operator mutation routes enforce server-verified operatorId and distributed rate limiting", () => {
    const root = process.cwd();
    const routes = [
      path.join(root, "app", "api", "incidents", "[id]", "route.ts"),
      path.join(root, "app", "api", "incidents", "[id]", "duplicates", "route.ts"),
      path.join(root, "app", "api", "incidents", "[id]", "location", "route.ts"),
      path.join(root, "app", "api", "incidents", "[id]", "resources", "route.ts")
    ];

    for (const file of routes) {
      const src = fs.readFileSync(file, "utf8");
      assert.match(src, /requireOperatorApi/, `Missing requireOperatorApi in ${file}`);
      assert.match(
        src,
        /checkRateLimitDistributed/,
        `Missing checkRateLimitDistributed in ${file}`
      );
      assert.equal(
        /parsed\.data\.operatorId\s*\|\|/.test(src),
        false,
        `Client-supplied operatorId override must not exist in ${file}`
      );
      assert.match(src, /auth\.operator\.email/, `Expected auth.operator.email in ${file}`);
    }
  });

  it("B2: Distributed rate limiter enforces Upstash threshold and strict memory_fallback on outage", async () => {
    let calls = 0;
    const mockFetch = (async () => {
      calls += 1;
      return new Response(
        JSON.stringify([{ result: calls }, { result: 55_000 }]),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }) as unknown as typeof fetch;

    const r1 = await checkRateLimitDistributed("stageb-rl", 2, 60_000, {
      redisUrl: "https://example.upstash.io",
      redisToken: "tok",
      fetchFn: mockFetch
    });
    assert.equal(r1.allowed, true);
    assert.equal(r1.backend, "upstash");

    const r2 = await checkRateLimitDistributed("stageb-rl", 2, 60_000, {
      redisUrl: "https://example.upstash.io",
      redisToken: "tok",
      fetchFn: mockFetch
    });
    assert.equal(r2.allowed, true);
    assert.equal(r2.backend, "upstash");

    const r3 = await checkRateLimitDistributed("stageb-rl", 2, 60_000, {
      redisUrl: "https://example.upstash.io",
      redisToken: "tok",
      fetchFn: mockFetch
    });
    assert.equal(r3.allowed, false);
    assert.equal(r3.backend, "upstash");

    // Outage fallback must not allow unlimited requests
    const failingFetch = (async () => {
      throw new Error("Redis down");
    }) as unknown as typeof fetch;
    const fb = await checkRateLimitDistributed(`stageb-outage-${Date.now()}`, 4, 60_000, {
      redisUrl: "https://example.upstash.io",
      redisToken: "tok",
      fetchFn: failingFetch
    });
    assert.equal(fb.allowed, true);
    assert.equal(fb.backend, "memory_fallback");
  });

  it("B3: RLS migrations enable RLS and revoke direct anon/authenticated access on all sensitive tables", () => {
    const root = process.cwd();
    const m1 = fs.readFileSync(
      path.join(root, "supabase", "migrations", "20261205000001_phase3_schema.sql"),
      "utf8"
    );
    const m2 = fs.readFileSync(
      path.join(root, "supabase", "migrations", "20261205000002_phase4_operations.sql"),
      "utf8"
    );
    const m4 = fs.readFileSync(
      path.join(root, "supabase", "migrations", "20261205000004_operator_auth.sql"),
      "utf8"
    );

    for (const tbl of [
      "incidents",
      "verification_logs",
      "notifications",
      "simulation_sessions"
    ]) {
      assert.match(m1, new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY`, "i"));
      assert.match(
        m1,
        new RegExp(`REVOKE ALL ON TABLE public\\.${tbl} FROM anon, authenticated`, "i")
      );
    }

    for (const tbl of [
      "incident_duplicate_candidates",
      "incident_location_verifications",
      "resource_recommendations",
      "ai_processing_logs"
    ]) {
      assert.match(m2, new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY`, "i"));
      assert.match(
        m2,
        new RegExp(`REVOKE ALL ON TABLE public\\.${tbl} FROM anon, authenticated`, "i")
      );
    }

    assert.match(m4, /ALTER TABLE public\.operator_roles ENABLE ROW LEVEL SECURITY/i);
    assert.match(m4, /REVOKE ALL ON TABLE public\.operator_roles FROM anon, authenticated/i);
  });
});
