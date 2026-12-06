export type PlatformKind = "citizen" | "operator" | "unknown";

export function normalizeHostname(hostHeader: string | null | undefined): string {
  if (!hostHeader) return "";
  return hostHeader.split(":")[0].trim().toLowerCase();
}

export function resolvePlatformFromHost(
  hostHeader: string | null | undefined,
  env: Record<string, string | undefined> = process.env
): PlatformKind {
  const host = normalizeHostname(hostHeader);
  if (!host) return "unknown";

  const citizenHost = env.CITIZEN_HOSTNAME?.trim().toLowerCase();
  const controlHost = env.CONTROL_HOSTNAME?.trim().toLowerCase();

  if (citizenHost && host === citizenHost) return "citizen";
  if (controlHost && host === controlHost) return "operator";

  // Standard subdomain conventions (e.g. report.yourdomain.com, report.localhost)
  if (host.startsWith("report.")) return "citizen";
  if (host.startsWith("control.")) return "operator";

  // Local development & LAN IP fallback (preserves localhost testing without domain setup)
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)
  ) {
    return "operator";
  }

  return "unknown";
}

export const OPERATOR_PAGE_PATHS = ["/", "/reports", "/incidents", "/operations", "/map", "/trust"];
export const CITIZEN_PAGE_PATHS = ["/report"];

export function isOperatorOnlyPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname.startsWith("/reports") ||
    pathname.startsWith("/incidents") ||
    pathname.startsWith("/operations") ||
    pathname.startsWith("/map") ||
    pathname.startsWith("/trust") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/auth")
  );
}

export function isOperatorApiPath(pathname: string): boolean {
  return (
    pathname.startsWith("/api/incidents") ||
    pathname.startsWith("/api/notifications") ||
    pathname.startsWith("/api/migrate") ||
    pathname.startsWith("/api/pipeline") ||
    pathname.startsWith("/api/reports") ||
    pathname.startsWith("/api/audit-logs")
  );
}
