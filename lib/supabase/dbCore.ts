import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "./server";
import type {
  AppNotification,
  AuditLog,
  ExtractionEvidence,
  Incident,
  Language,
  LocationVerificationStatus,
  NotificationKind,
  NotificationLevel,
  PipelineAuditSummary,
  Priority,
  ProcessingStatus,
  Report,
  ReportStatus,
  UrgencyLevel
} from "@/types/emergency";

export interface DbResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export interface IncidentRow {
  id: string;
  external_id: string | null;
  original_message: string;
  detected_language: string;
  language_confidence: number;
  incident_type: string | null;
  location_name: string | null;
  latitude: number | null;
  longitude: number | null;
  people_affected: number | null;
  people_injured: number | null;
  people_trapped: number | null;
  resources_needed: string[] | null;
  urgency: string;
  priority: string;
  priority_reason: string | null;
  ai_confidence: number;
  verification_status: string;
  verification_reasons: string[] | null;
  evidence: ExtractionEvidence[] | null;
  incident_status: string;
  processing_status: string;
  processing_error: string | null;
  merged_into_id?: string | null;
  location_verification_status?: LocationVerificationStatus | null;
  location_verified_at?: string | null;
  pipeline_audit?: PipelineAuditSummary | null;
  is_simulated: boolean;
  created_at: string;
  updated_at: string;
}

export interface VerificationLogRow {
  id: string;
  incident_id: string;
  action: string;
  operator_id: string;
  previous_data: Record<string, unknown> | null;
  updated_data: Record<string, unknown> | null;
  reason: string | null;
  created_at: string;
}

export interface NotificationRow {
  id: string;
  external_id: string | null;
  incident_id: string | null;
  related_external_id: string | null;
  related_type: "report" | "incident" | null;
  title: string;
  message: string;
  notification_type: string;
  level: NotificationLevel;
  is_read: boolean;
  is_demo: boolean;
  created_at: string;
}

export function normalizeDbError(err: unknown): { message: string; code?: string } {
  if (!err || typeof err !== "object") {
    return { message: "Database operation failed." };
  }
  const e = err as { code?: string; message?: string };
  const code = e.code;
  const raw = (e.message || "").toLowerCase();

  if (code === "23505" || raw.includes("duplicate")) {
    return { code, message: "A record with this identifier already exists." };
  }
  if (code === "23503") {
    return { code, message: "Referenced record does not exist." };
  }
  if (code === "23514") {
    return { code, message: "Input violates database constraints." };
  }
  if (code === "42501" || raw.includes("row-level security")) {
    return { code, message: "Database access denied by security policy." };
  }
  if (code === "PGRST205" || raw.includes("schema cache") || raw.includes("does not exist")) {
    return {
      code,
      message: "Supabase schema is not initialized yet. Run the Phase 3 SQL migration."
    };
  }
  if (raw.includes("timeout") || raw.includes("fetch") || raw.includes("enotfound")) {
    return { code, message: "Unable to reach Supabase database. Please retry." };
  }
  if (raw.includes("invalid api key") || raw.includes("jwt") || raw.includes("unauthorized")) {
    return { code, message: "Supabase server credentials are invalid." };
  }
  if (raw.includes("not configured") || raw.includes("not a valid url")) {
    return { code, message: e.message || "Supabase configuration error." };
  }

  return { code, message: "Database operation failed. Please try again." };
}

export function getClient(injected?: SupabaseClient): SupabaseClient {
  return injected ?? getSupabaseServerClient();
}

export function mapIncidentRowToReport(
  row: IncidentRow,
  logs: VerificationLogRow[] = []
): Report {
  const verificationReasons = Array.isArray(row.verification_reasons)
    ? row.verification_reasons
    : [];

  return {
    id: row.id,
    externalId: row.external_id ?? undefined,
    originalMessage: row.original_message,
    detectedLanguage: (row.detected_language as Language) || "Unknown",
    languageConfidence: Number(row.language_confidence ?? 0),
    incidentType: row.incident_type,
    location: row.location_name,
    affectedPeople: row.people_affected,
    injuredPeople: row.people_injured,
    trappedPeople: row.people_trapped,
    requiredResources: Array.isArray(row.resources_needed) ? row.resources_needed : [],
    urgency: (row.urgency as UrgencyLevel) || "unknown",
    priority: (row.priority as Priority) || "low",
    priorityExplanation: row.priority_reason ?? undefined,
    status: (row.verification_status as ReportStatus) || "awaiting_verification",
    incidentStatus: (row.incident_status as Incident["status"]) || "active",
    confidenceScore: Number(row.ai_confidence ?? 0),
    needsHumanVerification:
      row.verification_status === "awaiting_verification" &&
      (verificationReasons.length > 0 || row.processing_status !== "completed"),
    verificationReasons,
    evidence: Array.isArray(row.evidence) ? row.evidence : [],
    processingStatus: (row.processing_status as ProcessingStatus) || "completed",
    processingTimestamp: row.updated_at,
    processingError: row.processing_error,
    updatedAt: row.updated_at,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    locationVerificationStatus: row.location_verification_status || "unverified",
    locationVerifiedAt: row.location_verified_at ?? null,
    mergedIntoId: row.merged_into_id ?? null,
    pipelineAudit:
      row.pipeline_audit && Array.isArray(row.pipeline_audit.stages)
        ? row.pipeline_audit
        : null,
    isSimulated: Boolean(row.is_simulated),
    createdAt: row.created_at,
    auditTrail: logs.map((l): AuditLog => ({
      timestamp: l.created_at,
      operatorId: l.operator_id,
      action: (l.action as AuditLog["action"]) || "edited",
      previousValues: l.previous_data ?? undefined,
      updatedValues: l.updated_data ?? undefined,
      reason: l.reason ?? undefined
    }))
  };
}

export function mapIncidentRowToIncident(row: IncidentRow): Incident {
  return {
    id: row.id,
    externalId: row.external_id ?? undefined,
    reportId: row.id,
    incidentType: row.incident_type || "Unclassified",
    priority: (row.priority as Priority) || "low",
    verifiedLocation: row.location_name || "Location not specified",
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    locationVerificationStatus: row.location_verification_status || "unverified",
    locationVerifiedAt: row.location_verified_at ?? null,
    status: (row.incident_status as Incident["status"]) || "active",
    affectedCount: (row.people_affected || 0) + (row.people_trapped || 0),
    reportedAt: row.created_at,
    updatedAt: row.updated_at,
    summary: row.original_message
  };
}

export function mapNotificationRow(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    title: row.title,
    description: row.message,
    timestamp: row.created_at,
    read: Boolean(row.is_read),
    level: row.level || "info",
    kind: (row.notification_type as NotificationKind) || "new_report",
    relatedId: row.incident_id || row.related_external_id || undefined,
    relatedType: row.related_type || undefined,
    isDemo: Boolean(row.is_demo)
  };
}

export async function testSupabaseConnection(
  injectedClient?: SupabaseClient
): Promise<DbResult<{ connected: boolean }>> {
  try {
    const sb = getClient(injectedClient);
    const { error } = await sb.from("incidents").select("id").limit(1);
    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }
    return { ok: true, data: { connected: true } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export const DEDUPE_CANDIDATE_COLUMNS =
  "id, original_message, location_name, incident_type, verification_status, merged_into_id, latitude, longitude, created_at";
