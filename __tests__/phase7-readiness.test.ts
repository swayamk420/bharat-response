import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { checkRateLimitDistributed, getClientIp } from "../lib/rateLimit";

const ROOT = path.resolve(__dirname, "..", "..", "..");

test("Shared Upstash Redis rate limiter enforces shared counters across independent calls", async () => {
  const sharedStore = new Map<string, { count: number; ttlMs: number }>();

  const makeMockFetch = (): typeof fetch =>
    (async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = String(url);
      if (urlStr.endsWith("/pipeline")) {
        const cmds = JSON.parse(String(init?.body || "[]")) as Array<[string, string]>;
        const key = cmds[0][1];
        const entry = sharedStore.get(key) ?? { count: 0, ttlMs: -1 };
        entry.count += 1;
        sharedStore.set(key, entry);
        return new Response(
          JSON.stringify([{ result: entry.count }, { result: entry.ttlMs }]),
          { status: 200 }
        );
      }
      if (urlStr.includes("/pexpire/")) {
        const parts = urlStr.split("/");
        const ttl = Number(parts[parts.length - 1]);
        const key = decodeURIComponent(parts[parts.length - 2]);
        const entry = sharedStore.get(key);
        if (entry) entry.ttlMs = ttl;
        return new Response(JSON.stringify({ result: 1 }), { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    }) as typeof fetch;

  const instanceA = makeMockFetch();
  const instanceB = makeMockFetch();
  const key = `shared-test-${Date.now()}`;

  const r1 = await checkRateLimitDistributed(key, 3, 60_000, {
    redisUrl: "https://mock-upstash.example.com",
    redisToken: "mock-token",
    fetchFn: instanceA
  });
  const r2 = await checkRateLimitDistributed(key, 3, 60_000, {
    redisUrl: "https://mock-upstash.example.com",
    redisToken: "mock-token",
    fetchFn: instanceB
  });
  const r3 = await checkRateLimitDistributed(key, 3, 60_000, {
    redisUrl: "https://mock-upstash.example.com",
    redisToken: "mock-token",
    fetchFn: instanceA
  });
  const r4 = await checkRateLimitDistributed(key, 3, 60_000, {
    redisUrl: "https://mock-upstash.example.com",
    redisToken: "mock-token",
    fetchFn: instanceB
  });

  assert.equal(r1.allowed, true);
  assert.equal(r1.backend, "upstash");
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, true);
  assert.equal(r4.allowed, false);
  assert.equal(r4.backend, "upstash");
  assert.ok(r4.retryAfterSeconds >= 1);
});

test("Redis outage falls back to strict in-memory limiter (never unlimited)", async () => {
  const failingFetch = (async () => {
    throw new Error("ECONNREFUSED");
  }) as unknown as typeof fetch;

  const key = `outage-test-${Date.now()}`;
  const r1 = await checkRateLimitDistributed(key, 4, 60_000, {
    redisUrl: "https://mock-upstash.example.com",
    redisToken: "mock-token",
    fetchFn: failingFetch
  });
  const r2 = await checkRateLimitDistributed(key, 4, 60_000, {
    redisUrl: "https://mock-upstash.example.com",
    redisToken: "mock-token",
    fetchFn: failingFetch
  });
  const r3 = await checkRateLimitDistributed(key, 4, 60_000, {
    redisUrl: "https://mock-upstash.example.com",
    redisToken: "mock-token",
    fetchFn: failingFetch
  });

  assert.equal(r1.allowed, true);
  assert.equal(r1.backend, "memory_fallback");
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.equal(r3.backend, "memory_fallback");
});

test("getClientIp rejects spoofed non-IP header values", () => {
  const badHeaders = new Headers({
    "x-real-ip": "127.0.0.1; DROP TABLE",
    "x-forwarded-for": "evil-header-value"
  });
  assert.equal(getClientIp(badHeaders), "local");

  const validHeaders = new Headers({
    "x-forwarded-for": "203.0.113.10, 10.0.0.1"
  });
  assert.equal(getClientIp(validHeaders), "203.0.113.10");
});

test("Hackathon readiness docs, .env.example, and disclaimer are present", () => {
  const envEx = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
  assert.match(envEx, /UPSTASH_REDIS_REST_URL=/);
  assert.match(envEx, /UPSTASH_REDIS_REST_TOKEN=/);
  assert.match(envEx, /CITIZEN_HOSTNAME=/);
  assert.match(envEx, /CONTROL_HOSTNAME=/);

  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  assert.match(readme, /experimental disaster-response decision-support prototype/i);
  assert.match(readme, /extractor-v1\.1/);

  const citizenShell = fs.readFileSync(path.join(ROOT, "components", "citizen-shell.tsx"), "utf8");
  assert.match(citizenShell, /experimental disaster-response decision-support prototype/i);
});
