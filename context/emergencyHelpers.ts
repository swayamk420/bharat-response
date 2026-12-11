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

export function clearOperatorLocalStorage(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem("bharat_response_reports");
    localStorage.removeItem("bharat_response_notifications");
  } catch {
    // Ignore storage errors in restricted browser contexts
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

export function buildUnavailableReport(
  id: string,
  originalMessage: string,
  errorMessage: string,
  priorityExplanation: string
): Report {
  const now = new Date().toISOString();
  return {
    id,
    originalMessage,
    detectedLanguage: "Unknown",
    languageConfidence: 0,
    incidentType: null,
    location: null,
    affectedPeople: null,
    injuredPeople: null,
    trappedPeople: null,
    requiredResources: [],
    urgency: "unknown",
    priority: "low",
    priorityExplanation,
    status: "awaiting_verification",
    confidenceScore: 0,
    needsHumanVerification: true,
    verificationReasons: [errorMessage],
    evidence: [],
    processingStatus: "unavailable",
    processingTimestamp: now,
    processingError: errorMessage,
    isSimulated: false,
    createdAt: now,
    auditTrail: [{ timestamp: now, operatorId: "OP-01", action: "created" }]
  };
}

export interface OperatorSnapshotResult {
  reports: Report[] | null;
  notifications: AppNotification[] | null;
  incidentsOk: boolean;
  incidentsError?: string;
}

export async function fetchOperatorSnapshot(
  incidentsUrl = `/api/incidents?limit=${INCIDENTS_PAGE_LIMIT}`
): Promise<OperatorSnapshotResult> {
  const [incRes, notifRes] = await Promise.all([
    fetch(incidentsUrl),
    fetch("/api/notifications")
  ]);

  let reports: Report[] | null = null;
  let incidentsError: string | undefined;
  if (incRes.ok) {
    const incData = await incRes.json();
    if (Array.isArray(incData.reports)) {
      reports = dedupeById(incData.reports);
    }
  } else {
    const err = await incRes.json().catch(() => ({}));
    incidentsError =
      err && typeof err.error === "string" ? err.error : "Supabase database unavailable.";
  }

  let notifications: AppNotification[] | null = null;
  if (notifRes.ok) {
    const notifData = await notifRes.json();
    if (Array.isArray(notifData.notifications)) {
      notifications = dedupeById(notifData.notifications);
    }
  }

  return {
    reports,
    notifications,
    incidentsOk: incRes.ok,
    incidentsError
  };
}
