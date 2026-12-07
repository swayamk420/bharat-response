import type { AppNotification, Report } from "@/types/emergency";

export const OPERATOR_SYNC_CHANNEL = "bharat-response-operator-sync";
export const OPERATOR_SYNC_POLL_MS = 15_000;
export const FOCUS_SYNC_COOLDOWN_MS = 10_000;
export const INCIDENTS_PAGE_LIMIT = 100;

export function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item || typeof item.id !== "string" || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export function loadStoredNotifications(): AppNotification[] {
  if (typeof window === "undefined") return [];
  const saved = localStorage.getItem("bharat_response_notifications");
  if (saved === null) {
    return [];
  }
  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? dedupeById(parsed) : [];
  } catch (e) {
    console.error("Failed to parse saved notifications", e);
    return [];
  }
}

export function shouldSkipRefresh(
  lastSyncAt: number,
  now: number,
  force = false,
  cooldownMs = FOCUS_SYNC_COOLDOWN_MS
): boolean {
  if (force || lastSyncAt <= 0) return false;
  return now - lastSyncAt < cooldownMs;
}

export function buildIncidentPatchBody(
  action: "confirmed" | "edited" | "rejected" | "requested_info" | "status",
  payload: Record<string, unknown>,
  targetReport?: Pick<Report, "updatedAt" | "processingTimestamp">
): Record<string, unknown> {
  const expectedUpdatedAt =
    targetReport?.updatedAt || targetReport?.processingTimestamp || undefined;
  return {
    action,
    ...payload,
    ...(expectedUpdatedAt ? { expectedUpdatedAt } : {})
  };
}

export function parseApiErrorMessage(
  status: number,
  body: unknown,
  fallback: string
): string {
  const errObj =
    body && typeof body === "object" ? (body as { error?: unknown; code?: unknown }) : null;
  const serverMsg = typeof errObj?.error === "string" ? errObj.error : null;

  if (status === 409 || errObj?.code === "CONFLICT") {
    return (
      serverMsg ||
      "Concurrent update conflict: this incident was modified by another operator. Latest state has been restored."
    );
  }
  return serverMsg || fallback;
}
