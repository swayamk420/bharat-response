import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import {
  isOperatorApiPath,
  isOperatorOnlyPath,
  isStrictControlHostname,
  normalizeHostname,
  resolvePlatformFromHost
} from "../lib/platform/host";
import { proxy } from "../proxy";
import { isValidCoordinatePair } from "../lib/geocoding/nominatim";
import { isTrustedGeolocationOrigin } from "../lib/geolocation";
import { requireOperatorApi } from "../lib/auth/operatorAuth";

const ROOT = path.resolve(__dirname, "..", "..", "..");

test("normalizeHostname strips port and lowercases host", () => {
  assert.equal(normalizeHostname("Report.Localhost:3000"), "report.localhost");
  assert.equal(normalizeHostname("CONTROL.EXAMPLE.COM:443"), "control.example.com");
  assert.equal(normalizeHostname(null), "");
});

test("resolvePlatformFromHost classifies citizen, operator, and unknown hosts", () => {
  assert.equal(resolvePlatformFromHost("report.localhost:3000", {}), "citizen");
  assert.equal(resolvePlatformFromHost("report.bharatresponse.in", {}), "citizen");
  assert.equal(resolvePlatformFromHost("bharat-response-31kw.vercel.app", {}), "citizen");
  assert.equal(resolvePlatformFromHost("control.localhost:3000", {}), "operator");
  assert.equal(resolvePlatformFromHost("control.bharatresponse.in", {}), "operator");
  assert.equal(resolvePlatformFromHost("control-bharat-response-31kw.vercel.app", {}), "operator");
  assert.equal(resolvePlatformFromHost("localhost:3000", {}), "operator");
  assert.equal(resolvePlatformFromHost("127.0.0.1:3000", {}), "operator");
  assert.equal(resolvePlatformFromHost("192.168.29.60:3000", {}), "operator");
  assert.equal(resolvePlatformFromHost("other-app.vercel.app", {}), "unknown");
  assert.equal(resolvePlatformFromHost("evil.example.com", {}), "unknown");
  assert.equal(resolvePlatformFromHost("", {}), "unknown");
  assert.equal(isStrictControlHostname("control-bharat-response-31kw.vercel.app", {}), true);
  assert.equal(isStrictControlHostname("control.localhost:3000", {}), true);
  assert.equal(isStrictControlHostname("localhost:3000", {}), false);
});

test("proxy enforces citizen/operator isolation for production Vercel hostnames and rejects unknown hosts", async () => {
  const citizenRoot = await proxy(
    new NextRequest("https://bharat-response-31kw.vercel.app/", {
      headers: { host: "bharat-response-31kw.vercel.app" }
    })
  );
  assert.equal(citizenRoot.status, 200);
  assert.equal(citizenRoot.headers.get("x-middleware-rewrite"), "https://bharat-response-31kw.vercel.app/report");

  const citizenBlockedPage = await proxy(
    new NextRequest("https://bharat-response-31kw.vercel.app/login", {
      headers: { host: "bharat-response-31kw.vercel.app" }
    })
  );
  assert.equal(citizenBlockedPage.status, 404);

  const citizenBlockedApi = await proxy(
    new NextRequest("https://bharat-response-31kw.vercel.app/api/incidents", {
      headers: { host: "bharat-response-31kw.vercel.app" }
    })
  );
  assert.equal(citizenBlockedApi.status, 404);

  const citizenBlockedAuth = await proxy(
    new NextRequest("https://bharat-response-31kw.vercel.app/api/auth/login", {
      method: "POST",
      headers: { host: "bharat-response-31kw.vercel.app" }
    })
  );
  assert.equal(citizenBlockedAuth.status, 404);

  const operatorReportRedirect = await proxy(
    new NextRequest("https://control-bharat-response-31kw.vercel.app/report", {
      headers: { host: "control-bharat-response-31kw.vercel.app" }
    })
  );
  assert.equal(operatorReportRedirect.status, 307);
  assert.equal(operatorReportRedirect.headers.get("location"), "https://control-bharat-response-31kw.vercel.app/");

  const operatorUnauthRoot = await proxy(
    new NextRequest("https://control-bharat-response-31kw.vercel.app/", {
      headers: { host: "control-bharat-response-31kw.vercel.app" }
    })
  );
  assert.equal(operatorUnauthRoot.status, 307);
  assert.match(operatorUnauthRoot.headers.get("location") || "", /^https:\/\/control-bharat-response-31kw\.vercel\.app\/login/);

  const unknownHost = await proxy(
    new NextRequest("https://unknown-site.vercel.app/", {
      headers: { host: "unknown-site.vercel.app" }
    })
  );
  assert.equal(unknownHost.status, 404);
  assert.equal(await unknownHost.text(), "Unknown host.");
});

test("resolvePlatformFromHost honors CITIZEN_HOSTNAME and CONTROL_HOSTNAME env vars", () => {
  const env = {
    CITIZEN_HOSTNAME: "intake.example.org",
    CONTROL_HOSTNAME: "ops.example.org"
  };
  assert.equal(resolvePlatformFromHost("intake.example.org:3000", env), "citizen");
  assert.equal(resolvePlatformFromHost("ops.example.org", env), "operator");
});

test("1 & 7. unauthenticated operator page access & citizen cannot access operator APIs", () => {
  for (const p of ["/", "/reports", "/incidents", "/map", "/trust", "/login", "/auth/reset"]) {
    assert.equal(isOperatorOnlyPath(p), true, `Expected ${p} to be operator-only`);
  }
  assert.equal(isOperatorOnlyPath("/report"), false);

  for (const api of [
    "/api/incidents",
    "/api/incidents/123/location",
    "/api/notifications",
    "/api/migrate",
    "/api/pipeline/analyze",
    "/api/reports/analyze",
    "/api/reports/analyze-bulk"
  ]) {
    assert.equal(isOperatorApiPath(api), true, `Expected ${api} to be operator API`);
  }
  assert.equal(isOperatorApiPath("/api/public/report"), false);
  assert.equal(isOperatorApiPath("/api/auth/login"), false);

  const proxySrc = fs.readFileSync(path.join(ROOT, "proxy.ts"), "utf8");
  assert.match(proxySrc, /NextResponse\.redirect\(loginUrl\)/);
  assert.match(proxySrc, /isOperatorApiPath\(pathname\)[\s\S]*status:\s*404/);
});

test("2 & 3. authenticated operator vs authenticated non-operator access enforcement", () => {
  const proxySrc = fs.readFileSync(path.join(ROOT, "proxy.ts"), "utf8");
  assert.match(proxySrc, /from\("operator_roles"\)/);
  assert.match(proxySrc, /status:\s*403/);

  const shellSrc = fs.readFileSync(path.join(ROOT, "components", "app-shell.tsx"), "utf8");
  assert.match(shellSrc, /authState === "loading"/);
  assert.match(shellSrc, /authState === "denied"/);
  assert.match(shellSrc, /shellAccessDeniedCode/);

  const loginSrc = fs.readFileSync(path.join(ROOT, "app", "login", "page.tsx"), "utf8");
  assert.match(loginSrc, /loginShowPassword/);
  assert.match(loginSrc, /session_expired/);
  assert.match(loginSrc, /access_denied/);
});

test("4. invalid or unauthenticated session is rejected by requireOperatorApi", async () => {
  const req = new NextRequest("http://control.localhost:3000/api/incidents");
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key";

  try {
    const res = await requireOperatorApi(req);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.response.status, 401);
    }
  } finally {
    process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  }

  const proxySrc = fs.readFileSync(path.join(ROOT, "proxy.ts"), "utf8");
  assert.match(proxySrc, /reason.*session_expired/);
});

test("5 & 8. every operator API route enforces requireOperatorApi and citizen cannot read all incidents", () => {
  const operatorRoutes = [
    "app/api/incidents/route.ts",
    "app/api/incidents/[id]/route.ts",
    "app/api/incidents/[id]/duplicates/route.ts",
    "app/api/incidents/[id]/location/route.ts",
    "app/api/incidents/[id]/resources/route.ts",
    "app/api/notifications/route.ts",
    "app/api/migrate/route.ts",
    "app/api/pipeline/analyze/route.ts",
    "app/api/reports/analyze/route.ts",
    "app/api/reports/analyze-bulk/route.ts"
  ];

  for (const rel of operatorRoutes) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.match(content, /requireOperatorApi/, `${rel} must import/call requireOperatorApi`);
    assert.match(content, /if \(!auth\.ok\) return auth\.response;/, `${rel} must return 401/403 response`);
  }

  const publicRoute = fs.readFileSync(
    path.join(ROOT, "app", "api", "public", "report", "route.ts"),
    "utf8"
  );
  assert.doesNotMatch(publicRoute, /export async function GET/);
});

test("6. public citizen submission without login enforces rate limit, size limit, validation, and forced unverified status", () => {
  const route = fs.readFileSync(
    path.join(ROOT, "app", "api", "public", "report", "route.ts"),
    "utf8"
  );
  assert.match(route, /checkRateLimit/);
  assert.match(route, /MAX_PUBLIC_BODY_BYTES\s*=\s*16_384/);
  assert.match(route, /validateCoordinatePairInput/);
  assert.match(route, /isSpamLikeMessage/);
  assert.match(route, /verificationStatus:\s*"awaiting_verification"/);
  assert.match(route, /isSimulated:\s*false/);
  assert.match(route, /locationVerificationStatus:\s*"unverified"/);
  assert.match(route, /\.eq\("external_id", reportId\)/);
  assert.match(route, /status:\s*413/);
  assert.match(route, /status:\s*429/);

  assert.equal(isValidCoordinatePair(28.6139, 77.209), true);
  assert.equal(isValidCoordinatePair(95, 77.209), false);
  assert.equal(isValidCoordinatePair(28.6139, 200), false);
  assert.equal(isTrustedGeolocationOrigin(false, "report.localhost"), true);

  const reportPage = fs.readFileSync(path.join(ROOT, "app", "report", "page.tsx"), "utf8");
  assert.match(reportPage, /CitizenShell/);
  assert.match(reportPage, /\/api\/public\/report/);
  assert.doesNotMatch(reportPage, /AppShell/);
  assert.doesNotMatch(reportPage, /useEmergency/);
});

test("9. user cannot elevate their own role (RLS revokes client writes on operator_roles)", () => {
  const sql = fs.readFileSync(
    path.join(ROOT, "supabase", "migrations", "20261205000004_operator_auth.sql"),
    "utf8"
  );
  assert.match(sql, /ALTER TABLE public\.operator_roles ENABLE ROW LEVEL SECURITY;/);
  assert.match(
    sql,
    /REVOKE ALL ON TABLE public\.operator_roles FROM anon, authenticated;/
  );
  assert.match(sql, /GRANT SELECT ON TABLE public\.operator_roles TO authenticated;/);
  assert.match(sql, /USING \(\(select auth\.uid\(\)\) = user_id\)/);
});

test("10. logout invalidates Supabase session and clears auth cookies", () => {
  const logoutSrc = fs.readFileSync(
    path.join(ROOT, "app", "api", "auth", "logout", "route.ts"),
    "utf8"
  );
  assert.match(logoutSrc, /supabase\.auth\.signOut\(\)/);
  assert.match(logoutSrc, /response\.cookies\.set/);
});
