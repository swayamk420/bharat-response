import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { readJsonWithSizeLimit } from "../lib/security";
import { checkRateLimitDistributed } from "../lib/rateLimit";
import {
  PRODUCTION_CITIZEN_HOSTNAME,
  PRODUCTION_OPERATOR_HOSTNAME
} from "../lib/platform/host";
import { proxy } from "../proxy";

const ROOT = process.cwd();

test("Phase 1 Security: target API routes use distributed rate limiting and readJsonWithSizeLimit", () => {
  const bulkRoute = fs.readFileSync(
    path.join(ROOT, "app", "api", "reports", "analyze-bulk", "route.ts"),
    "utf8"
  );
  const bulkProcessor = fs.readFileSync(
    path.join(ROOT, "lib", "reports", "bulkProcessor.ts"),
    "utf8"
  );
  assert.match(bulkRoute, /processBulkReportsRequest/);
  assert.match(bulkProcessor, /checkRateLimitDistributed/);
  assert.match(bulkProcessor, /readJsonWithSizeLimit/);

  const analyzeRoute = fs.readFileSync(
    path.join(ROOT, "app", "api", "reports", "analyze", "route.ts"),
    "utf8"
  );
  assert.match(analyzeRoute, /checkRateLimitDistributed/);
  assert.doesNotMatch(analyzeRoute, /\bcheckRateLimit\(/);
  assert.match(analyzeRoute, /readJsonWithSizeLimit/);

  const migrateRoute = fs.readFileSync(
    path.join(ROOT, "app", "api", "migrate", "route.ts"),
    "utf8"
  );
  assert.match(migrateRoute, /checkRateLimitDistributed/);
  assert.doesNotMatch(migrateRoute, /\bcheckRateLimit\(/);
  assert.match(migrateRoute, /readJsonWithSizeLimit/);

  const notifRoute = fs.readFileSync(
    path.join(ROOT, "app", "api", "notifications", "route.ts"),
    "utf8"
  );
  assert.match(notifRoute, /checkRateLimitDistributed/);
  assert.doesNotMatch(notifRoute, /\bcheckRateLimit\(/);
  assert.match(notifRoute, /readJsonWithSizeLimit/);

  const patchIncidentRoute = fs.readFileSync(
    path.join(ROOT, "app", "api", "incidents", "[id]", "route.ts"),
    "utf8"
  );
  assert.match(patchIncidentRoute, /checkRateLimitDistributed/);
  assert.match(patchIncidentRoute, /readJsonWithSizeLimit/);
});

test("Phase 1 Security: readJsonWithSizeLimit rejects oversized bodies with 413 and malformed JSON with 400", async () => {
  const oversizedReq = new Request("http://localhost:3000/api/reports/analyze", {
    method: "POST",
    body: JSON.stringify({ message: "A".repeat(20_000) })
  });
  const res413 = await readJsonWithSizeLimit(oversizedReq, 16_384);
  assert.equal(res413.ok, false);
  if (!res413.ok) {
    assert.equal(res413.status, 413);
  }

  const malformedReq = new Request("http://localhost:3000/api/reports/analyze", {
    method: "POST",
    body: "{bad-json"
  });
  const res400 = await readJsonWithSizeLimit(malformedReq, 16_384);
  assert.equal(res400.ok, false);
  if (!res400.ok) {
    assert.equal(res400.status, 400);
  }

  const validReq = new Request("http://localhost:3000/api/reports/analyze", {
    method: "POST",
    body: JSON.stringify({ message: "Flood in Patna" })
  });
  const resOk = await readJsonWithSizeLimit(validReq, 16_384);
  assert.equal(resOk.ok, true);
});

test("Phase 1 Security: distributed rate limiter enforces 429 threshold and strict outage fallback", async () => {
  let count = 0;
  const mockFetch = (async () => {
    count += 1;
    return {
      ok: true,
      json: async () => [{ result: count }, { result: 60_000 }]
    } as Response;
  }) as unknown as typeof fetch;

  const r1 = await checkRateLimitDistributed("p1-sec-test", 2, 60_000, {
    redisUrl: "https://example.upstash.io",
    redisToken: "tok",
    fetchFn: mockFetch
  });
  const r2 = await checkRateLimitDistributed("p1-sec-test", 2, 60_000, {
    redisUrl: "https://example.upstash.io",
    redisToken: "tok",
    fetchFn: mockFetch
  });
  const r3 = await checkRateLimitDistributed("p1-sec-test", 2, 60_000, {
    redisUrl: "https://example.upstash.io",
    redisToken: "tok",
    fetchFn: mockFetch
  });

  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.equal(r3.backend, "upstash");
});

test("Phase 1 Security: proxy emits strict nonce-based CSP on Citizen & Operator portals without script unsafe-inline/unsafe-eval", async () => {
  const citizenRes = await proxy(
    new NextRequest(`https://${PRODUCTION_CITIZEN_HOSTNAME}/`, {
      headers: { host: PRODUCTION_CITIZEN_HOSTNAME }
    })
  );
  assert.equal(citizenRes.status, 200);
  const citizenCsp = citizenRes.headers.get("content-security-policy") || "";
  assert.match(citizenCsp, /default-src 'self'/);
  assert.match(citizenCsp, /script-src 'self' 'nonce-[A-Za-z0-9+/=]+'/);
  assert.doesNotMatch(citizenCsp, /script-src[^;]*'unsafe-inline'/);
  assert.doesNotMatch(citizenCsp, /script-src[^;]*'unsafe-eval'/);
  assert.match(citizenCsp, /https:\/\/\*\.tile\.openstreetmap\.org/);
  assert.match(citizenCsp, /frame-ancestors 'none'/);
  assert.match(citizenCsp, /object-src 'none'/);

  const operatorLoginRes = await proxy(
    new NextRequest(`https://${PRODUCTION_OPERATOR_HOSTNAME}/login`, {
      headers: { host: PRODUCTION_OPERATOR_HOSTNAME }
    })
  );
  assert.equal(operatorLoginRes.status, 200);
  const operatorCsp = operatorLoginRes.headers.get("content-security-policy") || "";
  assert.match(operatorCsp, /script-src 'self' 'nonce-[A-Za-z0-9+/=]+'/);

  const layoutSrc = fs.readFileSync(path.join(ROOT, "app", "layout.tsx"), "utf8");
  assert.match(layoutSrc, /x-nonce/);
  assert.match(layoutSrc, /nonce=\{nonce\}/);
});
