import { bn } from "./bn";
import { en } from "./en";
import { hi } from "./hi";
import type { UiLanguage, UiTranslations } from "./types";

export { UI_LANGUAGE_STORAGE_KEY, type UiLanguage, type UiTranslations } from "./types";
export { translateSystemExplanation } from "./explanations";

export const TRANSLATIONS: Record<UiLanguage, UiTranslations> = {
  en,
  hi,
  bn
};

export function translateRole(t: UiTranslations, role?: string | null): string {
  switch ((role || "").toLowerCase()) {
    case "admin":
      return t.roleAdmin;
    case "operator":
    default:
      return t.roleOperator;
  }
}

export function translatePriority(t: UiTranslations, priority: string): string {
  switch (priority) {
    case "critical":
      return t.priorityCritical;
    case "high":
      return t.priorityHigh;
    case "medium":
      return t.priorityMedium;
    case "low":
      return t.priorityLow;
    default:
      return priority;
  }
}

export function translateReportStatus(t: UiTranslations, status: string): string {
  switch (status) {
    case "awaiting_verification":
      return t.statusAwaitingVerification;
    case "needs_more_info":
      return t.statusNeedsMoreInfo;
    case "verified":
      return t.statusVerified;
    case "rejected":
      return t.statusRejected;
    default:
      return status.replace(/_/g, " ");
  }
}

export function translateIncidentStatus(t: UiTranslations, status: string): string {
  switch (status) {
    case "active":
      return t.incidentStatusActive;
    case "in_progress":
      return t.incidentStatusInProgress;
    case "resolved":
      return t.incidentStatusResolved;
    default:
      return status.replace(/_/g, " ");
  }
}

export function translateLocationStatus(t: UiTranslations, status?: string | null): string {
  switch (status) {
    case "verified":
      return t.locationVerified;
    case "rejected":
      return t.locationRejected;
    case "unverified":
    default:
      return t.locationUnverified;
  }
}

