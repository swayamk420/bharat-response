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

function withSecurityHeaders(res: NextResponse, requestId: string): NextResponse {
  res.headers.set("x-request-id", requestId);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=(self)");
  return res;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestId = getOrCreateRequestId(request.headers);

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
    return withSecurityHeaders(new NextResponse("Unknown host.", { status: 404 }), requestId);
  }

  // PLATFORM A: Citizen Reporting Portal (report.*)
  if (platform === "citizen") {
    // Public citizen submission endpoint is allowed
    if (pathname === "/api/public/report") {
      return withSecurityHeaders(NextResponse.next(), requestId);
    }

    // Block all operator APIs on citizen hostname
    if (isOperatorApiPath(pathname) || pathname.startsWith("/api/auth")) {
      logEvent("warn", "proxy.citizen_blocked_api", { requestId, pathname });
      return withSecurityHeaders(NextResponse.json({ error: "Not found" }, { status: 404 }), requestId);
    }

    // Root "/" on report.* serves the Citizen Reporting Portal
    if (pathname === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/report";
      return withSecurityHeaders(NextResponse.rewrite(url), requestId);
    }

    if (pathname === "/report") {
      return withSecurityHeaders(NextResponse.next(), requestId);
    }

    // Block direct URL access to operator pages on citizen hostname
    if (isOperatorOnlyPath(pathname)) {
      logEvent("warn", "proxy.citizen_blocked_page", { requestId, pathname });
      return withSecurityHeaders(new NextResponse("Not found", { status: 404 }), requestId);
    }

    return withSecurityHeaders(NextResponse.next(), requestId);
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
    return withSecurityHeaders(NextResponse.next(), requestId);
  }

  // Login and password recovery pages
  if (pathname === "/login" || pathname === "/auth/reset") {
    return withSecurityHeaders(NextResponse.next(), requestId);
  }

  // For operator pages, check Supabase Auth session in proxy (authorization is also verified server-side)
  if (isOperatorOnlyPath(pathname)) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

    if (!url || !publishableKey) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    const response = NextResponse.next({ request });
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
          requestId
        );
      }
    } catch {
      return withSecurityHeaders(
        new NextResponse("Authorization verification unavailable.", { status: 503 }),
        requestId
      );
    }

    return withSecurityHeaders(response, requestId);
  }

  return withSecurityHeaders(NextResponse.next(), requestId);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};
