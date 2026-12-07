import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseServerClient } from "./lib/supabase/server";
import { getOrCreateRequestId, logEvent } from "./lib/observability/logger";
import {
  isOperatorApiPath,
  isOperatorOnlyPath,
  isStrictControlHostname,
  resolvePlatformFromHost
} from "./lib/platform/host";

function buildCspHeader(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";
  let supabaseConnect = "https://*.supabase.co wss://*.supabase.co";
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const wsOrigin = parsed.origin.replace(/^http/, "ws");
      supabaseConnect = `${parsed.origin} ${wsOrigin}`;
    } catch {
      // Keep fallback if URL is unparseable
    }
  }

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'sha256-7mu4H06fwDCjmnxxr/xNHyuQC6pLTHr4M2E4jXw5WZs='${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.tile.openstreetmap.org",
    "font-src 'self' data:",
    `connect-src 'self' ${supabaseConnect} https://*.tile.openstreetmap.org`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join("; ");
}

function withSecurityHeaders(res: NextResponse, requestId: string, cspHeader?: string): NextResponse {
  res.headers.set("x-request-id", requestId);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=(self)");
  if (cspHeader) {
    res.headers.set("Content-Security-Policy", cspHeader);
  }
  return res;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestId = getOrCreateRequestId(request.headers);
  const nonce = btoa(crypto.randomUUID());
  const cspHeader = buildCspHeader(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const nextWithNonce = () =>
    NextResponse.next({
      request: {
        headers: requestHeaders
      }
    });

  // Always allow Next.js internals and static assets
  if (
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    pathname === "/api/health/supabase"
  ) {
    return NextResponse.next();
  }

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const platform = resolvePlatformFromHost(host);

  if (platform === "unknown") {
    logEvent("warn", "proxy.unknown_host", { requestId, host, pathname });
    return withSecurityHeaders(new NextResponse("Unknown host.", { status: 404 }), requestId, cspHeader);
  }

  // PLATFORM A: Citizen Reporting Portal (report.*)
  if (platform === "citizen") {
    // Public citizen submission endpoint is allowed
    if (pathname === "/api/public/report") {
      return withSecurityHeaders(nextWithNonce(), requestId, cspHeader);
    }

    // Block all operator APIs on citizen hostname
    if (isOperatorApiPath(pathname) || pathname.startsWith("/api/auth")) {
      logEvent("warn", "proxy.citizen_blocked_api", { requestId, pathname });
      return withSecurityHeaders(NextResponse.json({ error: "Not found" }, { status: 404 }), requestId, cspHeader);
    }

    // Root "/" on report.* serves the Citizen Reporting Portal
    if (pathname === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/report";
      return withSecurityHeaders(
        NextResponse.rewrite(url, { request: { headers: requestHeaders } }),
        requestId,
        cspHeader
      );
    }

    if (pathname === "/report") {
      return withSecurityHeaders(nextWithNonce(), requestId, cspHeader);
    }

    // Block direct URL access to operator pages on citizen hostname
    if (isOperatorOnlyPath(pathname)) {
      logEvent("warn", "proxy.citizen_blocked_page", { requestId, pathname });
      return withSecurityHeaders(new NextResponse("Not found", { status: 404 }), requestId, cspHeader);
    }

    return withSecurityHeaders(nextWithNonce(), requestId, cspHeader);
  }

  // PLATFORM B: Operator Control Room (control.* / control-bharat-response.vercel.app / localhost)
  // Allow /report on plain localhost for local testing convenience if not a strict control host
  if (isStrictControlHostname(host) && pathname === "/report") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Public auth endpoints and public submission endpoint
  if (
    pathname === "/report" ||
    pathname === "/api/public/report" ||
    pathname.startsWith("/api/auth")
  ) {
    return withSecurityHeaders(nextWithNonce(), requestId, cspHeader);
  }

  // Login and password recovery pages
  if (pathname === "/login" || pathname === "/auth/reset") {
    return withSecurityHeaders(nextWithNonce(), requestId, cspHeader);
  }

  // For operator pages, check Supabase Auth session in proxy (authorization is also verified server-side)
  if (isOperatorOnlyPath(pathname)) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

    if (!url || !publishableKey) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    const response = NextResponse.next({ request: { headers: requestHeaders } });
    const supabase = createServerClient(url, publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        }
      }
    });

    const {
      data: { user }
    } = await supabase.auth.getUser();

    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirectTo", pathname);
      const hadAuthCookie = request.cookies
        .getAll()
        .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
      if (hadAuthCookie) {
        loginUrl.searchParams.set("reason", "session_expired");
      }
      return NextResponse.redirect(loginUrl);
    }

    // Verify active operator role server-side on every operator page request
    try {
      const adminClient = getSupabaseServerClient();
      const { data: roleRow, error: roleErr } = await adminClient
        .from("operator_roles")
        .select("role, is_active")
        .eq("user_id", user.id)
        .single();

      if (roleErr || !roleRow || !roleRow.is_active) {
        logEvent("warn", "proxy.operator_access_denied", { requestId, pathname, userId: user.id });
        return withSecurityHeaders(
          new NextResponse(
            "Access Denied: Active operator role required for the Control Room.",
            {
              status: 403,
              headers: { "Content-Type": "text/plain; charset=utf-8" }
            }
          ),
          requestId,
          cspHeader
        );
      }
    } catch {
      return withSecurityHeaders(
        new NextResponse("Authorization verification unavailable.", { status: 503 }),
        requestId,
        cspHeader
      );
    }

    return withSecurityHeaders(response, requestId, cspHeader);
  }

  return withSecurityHeaders(nextWithNonce(), requestId, cspHeader);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};
