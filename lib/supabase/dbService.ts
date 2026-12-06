import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerClient } from "./server";
import type {
  AppNotification,
  AuditLog,
  DuplicateCandidate,
  DuplicateDecision,
  ExtractionEvidence,
  Incident,
  Language,
  LocationVerificationStatus,
  NotificationKind,
  NotificationLevel,
  PipelineAuditSummary,
  PipelineStageLog,
  Priority,
  ProcessingStatus,
  Report,
  ReportStatus,
  ResourceApprovalStatus,
  ResourceRecommendation,
  UrgencyLevel
} from "@/types/emergency";

export interface DbResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}

interface IncidentRow {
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

interface VerificationLogRow {
  id: string;
  incident_id: string;
  action: string;
  operator_id: string;
  previous_data: Record<string, unknown> | null;
  updated_data: Record<string, unknown> | null;
  reason: string | null;
  created_at: string;
}

interface NotificationRow {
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

function getClient(injected?: SupabaseClient): SupabaseClient {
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

/**
 * Lightweight bounded query for Stage 3 duplicate detection.
 * Fetches only the minimal columns from the recent time window (default 24h)
 * without loading unrelated child tables.
 */
export async function listRecentDedupeCandidates(
  windowHours = 24,
  injectedClient?: SupabaseClient,
  limit = 250
): Promise<DbResult<Report[]>> {
  try {
    const sb = getClient(injectedClient);
    const safeHours = Number.isFinite(windowHours) && windowHours > 0 ? windowHours : 24;
    const cutoffIso = new Date(Date.now() - safeHours * 60 * 60 * 1000).toISOString();

    const { data: rows, error } = await sb
      .from("incidents")
      .select(DEDUPE_CANDIDATE_COLUMNS)
      .gte("created_at", cutoffIso)
      .neq("verification_status", "rejected")
      .is("merged_into_id", null)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }

    const reports: Report[] = ((rows || []) as Array<{
      id: string;
      original_message: string;
      location_name: string | null;
      incident_type: string | null;
      verification_status: Report["status"];
      merged_into_id: string | null;
      latitude: number | null;
      longitude: number | null;
      created_at: string;
    }>).map((row) => ({
      id: row.id,
      originalMessage: row.original_message,
      detectedLanguage: "Unknown",
      incidentType: row.incident_type,
      location: row.location_name,
      affectedPeople: null,
      injuredPeople: null,
      trappedPeople: null,
      requiredResources: [],
      priority: "low",
      status: row.verification_status,
      confidenceScore: 0,
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      mergedIntoId: row.merged_into_id ?? null,
      isSimulated: false,
      createdAt: row.created_at,
      auditTrail: []
    }));

    return { ok: true, data: reports };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function listIncidentsAndReports(
  injectedClient?: SupabaseClient,
  options?: { limit?: number; offset?: number }
): Promise<DbResult<{ reports: Report[]; incidents: Incident[] }>> {
  try {
    const sb = getClient(injectedClient);
    let query = sb
      .from("incidents")
      .select("*")
      .order("created_at", { ascending: false });

    if (options?.limit && options.limit > 0) {
      const offset = Math.max(0, options.offset ?? 0);
      query = query.range(offset, offset + options.limit - 1);
    }

    const { data: rows, error } = await query;

    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }

    const incidentRows = (rows || []) as IncidentRow[];
    const ids = incidentRows.map((r) => r.id);

    const logsByIncident = new Map<string, VerificationLogRow[]>();
    const dupesByIncident = new Map<string, DuplicateCandidate[]>();
    const recsByIncident = new Map<string, ResourceRecommendation[]>();

    if (ids.length > 0) {
      const [logRes, dupeRes, recRes] = await Promise.all([
        sb
          .from("verification_logs")
          .select("*")
          .in("incident_id", ids)
          .order("created_at", { ascending: true }),
        sb
          .from("incident_duplicate_candidates")
          .select("*")
          .in("incident_id", ids)
          .order("match_confidence", { ascending: false }),
        sb
          .from("resource_recommendations")
          .select("*")
          .in("incident_id", ids)
          .order("created_at", { ascending: true })
      ]);

      if (!logRes.error && Array.isArray(logRes.data)) {
        for (const log of logRes.data as VerificationLogRow[]) {
          const existing = logsByIncident.get(log.incident_id) ?? [];
          existing.push(log);
          logsByIncident.set(log.incident_id, existing);
        }
      }

      if (!dupeRes.error && Array.isArray(dupeRes.data)) {
        for (const d of dupeRes.data as Array<Record<string, unknown>>) {
          const incId = String(d.incident_id);
          const list = dupesByIncident.get(incId) ?? [];
          list.push({
            id: String(d.id),
            incidentId: incId,
            candidateIncidentId: String(d.candidate_incident_id),
            matchConfidence: Number(d.match_confidence ?? 0),
            matchingEvidence: Array.isArray(d.matching_evidence)
              ? (d.matching_evidence as string[])
              : [],
            explanation: String(d.explanation ?? ""),
            decision: (d.decision as DuplicateDecision) || "pending",
            operatorId: d.operator_id ? String(d.operator_id) : null,
            decidedAt: d.decided_at ? String(d.decided_at) : null,
            createdAt: d.created_at ? String(d.created_at) : undefined
          });
          dupesByIncident.set(incId, list);
        }
      }

      if (!recRes.error && Array.isArray(recRes.data)) {
        for (const r of recRes.data as Array<Record<string, unknown>>) {
          const incId = String(r.incident_id);
          const list = recsByIncident.get(incId) ?? [];
          list.push({
            id: String(r.id),
            incidentId: incId,
            resourceName: String(r.resource_name),
            reason: String(r.reason),
            requiredQuantity:
              typeof r.required_quantity === "number" ? r.required_quantity : null,
            availabilityStatus: String(r.availability_status || "Availability unknown"),
            confidence: Number(r.confidence ?? 0),
            approvalStatus: (r.approval_status as ResourceApprovalStatus) || "pending",
            missingInfo: Array.isArray(r.missing_info) ? (r.missing_info as string[]) : [],
            operatorNote: r.operator_note ? String(r.operator_note) : null,
            operatorId: r.operator_id ? String(r.operator_id) : null,
            decidedAt: r.decided_at ? String(r.decided_at) : null,
            createdAt: r.created_at ? String(r.created_at) : undefined
          });
          recsByIncident.set(incId, list);
        }
      }
    }

    const reports = incidentRows.map((row) => ({
      ...mapIncidentRowToReport(row, logsByIncident.get(row.id) ?? []),
      duplicateCandidates: dupesByIncident.get(row.id) ?? [],
      resourceRecommendations: recsByIncident.get(row.id) ?? []
    }));
    const incidents = incidentRows
      .filter((r) => r.verification_status === "verified")
      .map(mapIncidentRowToIncident);

    return { ok: true, data: { reports, incidents } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export interface CreateIncidentInput {
  externalId?: string;
  originalMessage: string;
  detectedLanguage: Language;
  languageConfidence?: number;
  incidentType: string | null;
  locationName: string | null;
  latitude?: number | null;
  longitude?: number | null;
  peopleAffected: number | null;
  peopleInjured: number | null;
  peopleTrapped: number | null;
  resourcesNeeded: string[];
  urgency?: UrgencyLevel;
  priority: Priority;
  priorityReason?: string;
  aiConfidence: number;
  verificationStatus?: ReportStatus;
  verificationReasons?: string[];
  evidence?: ExtractionEvidence[];
  incidentStatus?: Incident["status"];
  processingStatus?: ProcessingStatus;
  processingError?: string | null;
  isSimulated?: boolean;
  operatorId?: string;
}

export async function createIncidentWithLog(
  input: CreateIncidentInput,
  injectedClient?: SupabaseClient
): Promise<DbResult<{ report: Report; incident: Incident | null }>> {
  try {
    const sb = getClient(injectedClient);

    // Idempotency check: prevent duplicate submissions on repeated clicks or retries
    if (input.externalId) {
      const { data: existingRow } = await sb
        .from("incidents")
        .select("*")
        .eq("external_id", input.externalId)
        .single();
      if (existingRow) {
        const row = existingRow as IncidentRow;
        const report = mapIncidentRowToReport(row, []);
        const incident =
          row.verification_status === "verified" ? mapIncidentRowToIncident(row) : null;
        return { ok: true, data: { report, incident } };
      }
    }

    const insertPayload = {
      external_id: input.externalId ?? null,
      original_message: input.originalMessage,
      detected_language: input.detectedLanguage || "Unknown",
      language_confidence: input.languageConfidence ?? 0,
      incident_type: input.incidentType,
      location_name: input.locationName,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      people_affected: input.peopleAffected,
      people_injured: input.peopleInjured,
      people_trapped: input.peopleTrapped,
      resources_needed: input.resourcesNeeded ?? [],
      urgency: input.urgency ?? "unknown",
      priority: input.priority,
      priority_reason: input.priorityReason ?? null,
      ai_confidence: input.aiConfidence ?? 0,
      verification_status: input.verificationStatus ?? "awaiting_verification",
      verification_reasons: input.verificationReasons ?? [],
      evidence: input.evidence ?? [],
      incident_status: input.incidentStatus ?? "active",
      processing_status: input.processingStatus ?? "completed",
      processing_error: input.processingError ?? null,
      is_simulated: Boolean(input.isSimulated)
    };

    const { data, error } = await sb
      .from("incidents")
      .insert(insertPayload)
      .select("*")
      .single();

    if (error || !data) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }

    const row = data as IncidentRow;
    const logPayload = {
      incident_id: row.id,
      action: input.isSimulated ? "simulated" : "created",
      operator_id: input.operatorId || "OP-01",
      reason:
        input.processingStatus === "failed" || input.processingStatus === "unavailable"
          ? input.processingError || "AI processing failed; preserved for manual review."
          : "Report created"
    };

    const { data: logData } = await sb
      .from("verification_logs")
      .insert(logPayload)
      .select("*")
      .single();

    const logs = logData ? [logData as VerificationLogRow] : [];
    const report = mapIncidentRowToReport(row, logs);
    const incident =
      row.verification_status === "verified" ? mapIncidentRowToIncident(row) : null;

    return { ok: true, data: { report, incident } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function updateIncidentRecord(
  id: string,
  patch: {
    action: "confirmed" | "edited" | "rejected" | "requested_info" | "status" | "ai_analyzed";
    operatorId?: string;
    reason?: string;
    expectedUpdatedAt?: string;
    fields?: Partial<{
      detectedLanguage: Language;
      languageConfidence: number;
      incidentType: string | null;
      location: string | null;
      affectedPeople: number | null;
      injuredPeople: number | null;
      trappedPeople: number | null;
      requiredResources: string[];
      urgency: UrgencyLevel;
      priority: Priority;
      priorityExplanation: string;
      confidenceScore: number;
      verificationReasons: string[];
      evidence: ExtractionEvidence[];
      processingStatus: ProcessingStatus;
      processingError: string | null;
      incidentStatus: Incident["status"];
    }>;
  },
  injectedClient?: SupabaseClient
): Promise<DbResult<{ report: Report; incident: Incident | null }>> {
  try {
    const sb = getClient(injectedClient);
    const { data: existingData, error: fetchErr } = await sb
      .from("incidents")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchErr || !existingData) {
      const norm = normalizeDbError(fetchErr);
      return { ok: false, error: norm.message, code: norm.code };
    }

    const existing = existingData as IncidentRow;
    if (
      patch.expectedUpdatedAt &&
      existing.updated_at &&
      existing.updated_at !== patch.expectedUpdatedAt
    ) {
      return {
        ok: false,
        error: "Concurrent update conflict: record was modified by another operator.",
        code: "CONFLICT"
      };
    }
    if (patch.action === "ai_analyzed" && existing.verification_status === "verified") {
      return {
        ok: false,
        error: "AI pipeline cannot overwrite an operator-verified incident.",
        code: "INVALID_TRANSITION"
      };
    }

    const updatePayload: Record<string, unknown> = {};
    const previousData: Record<string, unknown> = {};
    const updatedData: Record<string, unknown> = {};

    if (patch.action === "confirmed") {
      updatePayload.verification_status = "verified";
      updatePayload.incident_status = "active";
      previousData.verification_status = existing.verification_status;
      updatedData.verification_status = "verified";
    } else if (patch.action === "rejected") {
      updatePayload.verification_status = "rejected";
      updatePayload.latitude = null;
      updatePayload.longitude = null;
      previousData.verification_status = existing.verification_status;
      updatedData.verification_status = "rejected";
    } else if (patch.action === "requested_info") {
      updatePayload.verification_status = "needs_more_info";
      previousData.verification_status = existing.verification_status;
      updatedData.verification_status = "needs_more_info";
    } else if (patch.action === "status" && patch.fields?.incidentStatus) {
      updatePayload.incident_status = patch.fields.incidentStatus;
      previousData.incident_status = existing.incident_status;
      updatedData.incident_status = patch.fields.incidentStatus;
    } else if (patch.fields) {
      const f = patch.fields;
      if (f.incidentType !== undefined) {
        updatePayload.incident_type = f.incidentType;
        previousData.incident_type = existing.incident_type;
        updatedData.incident_type = f.incidentType;
      }
      if (f.location !== undefined) {
        updatePayload.location_name = f.location;
        previousData.location_name = existing.location_name;
        updatedData.location_name = f.location;
      }
      if (f.affectedPeople !== undefined) {
        updatePayload.people_affected = f.affectedPeople;
        previousData.people_affected = existing.people_affected;
        updatedData.people_affected = f.affectedPeople;
      }
      if (f.injuredPeople !== undefined) {
        updatePayload.people_injured = f.injuredPeople;
        previousData.people_injured = existing.people_injured;
        updatedData.people_injured = f.injuredPeople;
      }
      if (f.trappedPeople !== undefined) {
        updatePayload.people_trapped = f.trappedPeople;
        previousData.people_trapped = existing.people_trapped;
        updatedData.people_trapped = f.trappedPeople;
      }
      if (f.requiredResources !== undefined) {
        updatePayload.resources_needed = f.requiredResources;
        previousData.resources_needed = existing.resources_needed;
        updatedData.resources_needed = f.requiredResources;
      }
      if (f.priority !== undefined) {
        updatePayload.priority = f.priority;
        previousData.priority = existing.priority;
        updatedData.priority = f.priority;
      }
      if (f.priorityExplanation !== undefined) {
        updatePayload.priority_reason = f.priorityExplanation;
      }
      if (f.detectedLanguage !== undefined) {
        updatePayload.detected_language = f.detectedLanguage;
      }
      if (f.languageConfidence !== undefined) {
        updatePayload.language_confidence = f.languageConfidence;
      }
      if (f.urgency !== undefined) {
        updatePayload.urgency = f.urgency;
      }
      if (f.confidenceScore !== undefined) {
        updatePayload.ai_confidence = f.confidenceScore;
      }
      if (f.verificationReasons !== undefined) {
        updatePayload.verification_reasons = f.verificationReasons;
      }
      if (f.evidence !== undefined) {
        updatePayload.evidence = f.evidence;
      }
      if (f.processingStatus !== undefined) {
        updatePayload.processing_status = f.processingStatus;
      }
      if (f.processingError !== undefined) {
        updatePayload.processing_error = f.processingError;
      }
    }

    const { data: updatedRowData, error: updateErr } = await sb
      .from("incidents")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .single();

    if (updateErr || !updatedRowData) {
      const norm = normalizeDbError(updateErr);
      return { ok: false, error: norm.message, code: norm.code };
    }

    const logAction =
      patch.action === "status"
        ? "edited"
        : patch.action === "edited" &&
          Object.keys(previousData).length === 1 &&
          "priority" in previousData
        ? "priority_changed"
        : patch.action;

    await sb.from("verification_logs").insert({
      incident_id: id,
      action: logAction,
      operator_id: patch.operatorId || "OP-01",
      previous_data: Object.keys(previousData).length > 0 ? previousData : null,
      updated_data: Object.keys(updatedData).length > 0 ? updatedData : null,
      reason: patch.reason ?? null
    });

    const { data: logsData } = await sb
      .from("verification_logs")
      .select("*")
      .eq("incident_id", id)
      .order("created_at", { ascending: true });

    const row = updatedRowData as IncidentRow;
    const report = mapIncidentRowToReport(row, (logsData as VerificationLogRow[]) ?? []);
    const incident =
      row.verification_status === "verified" ? mapIncidentRowToIncident(row) : null;

    return { ok: true, data: { report, incident } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function listNotificationsDb(
  injectedClient?: SupabaseClient
): Promise<DbResult<AppNotification[]>> {
  try {
    const sb = getClient(injectedClient);
    const { data, error } = await sb
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }

    return {
      ok: true,
      data: ((data || []) as NotificationRow[]).map(mapNotificationRow)
    };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function createNotificationDb(
  input: {
    externalId?: string;
    incidentId?: string | null;
    relatedExternalId?: string | null;
    relatedType?: "report" | "incident" | null;
    title: string;
    message: string;
    notificationType: NotificationKind;
    level?: NotificationLevel;
    isRead?: boolean;
    isDemo?: boolean;
  },
  injectedClient?: SupabaseClient
): Promise<DbResult<AppNotification>> {
  try {
    const sb = getClient(injectedClient);
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const validIncidentId =
      input.incidentId && uuidRegex.test(input.incidentId) ? input.incidentId : null;

    const { data, error } = await sb
      .from("notifications")
      .insert({
        external_id: input.externalId ?? null,
        incident_id: validIncidentId,
        related_external_id: input.relatedExternalId ?? null,
        related_type: input.relatedType ?? null,
        title: input.title,
        message: input.message,
        notification_type: input.notificationType,
        level: input.level ?? "info",
        is_read: Boolean(input.isRead),
        is_demo: Boolean(input.isDemo)
      })
      .select("*")
      .single();

    if (error || !data) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }

    return { ok: true, data: mapNotificationRow(data as NotificationRow) };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function markNotificationReadDb(
  id: string,
  injectedClient?: SupabaseClient
): Promise<DbResult<{ updated: boolean }>> {
  try {
    const sb = getClient(injectedClient);
    const { error } = await sb
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);

    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }
    return { ok: true, data: { updated: true } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function markAllNotificationsReadDb(
  injectedClient?: SupabaseClient
): Promise<DbResult<{ updated: boolean }>> {
  try {
    const sb = getClient(injectedClient);
    const { error } = await sb
      .from("notifications")
      .update({ is_read: true })
      .eq("is_read", false);

    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }
    return { ok: true, data: { updated: true } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function deleteNotificationDb(
  options: { id?: string; onlyDemo?: boolean; clearAll?: boolean },
  injectedClient?: SupabaseClient
): Promise<DbResult<{ deleted: boolean }>> {
  try {
    const sb = getClient(injectedClient);
    let query = sb.from("notifications").delete();

    if (options.id) {
      query = query.eq("id", options.id);
    } else if (options.onlyDemo) {
      query = query.eq("is_demo", true);
    } else if (options.clearAll) {
      query = query.neq("id", "00000000-0000-0000-0000-000000000000");
    }

    const { error } = await query;
    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }
    return { ok: true, data: { deleted: true } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export interface MigrationReportInput {
  id: string;
  originalMessage: string;
  detectedLanguage?: string;
  languageConfidence?: number;
  incidentType?: string | null;
  location?: string | null;
  affectedPeople?: number | null;
  injuredPeople?: number | null;
  trappedPeople?: number | null;
  requiredResources?: string[];
  urgency?: string;
  priority?: Priority;
  priorityExplanation?: string;
  confidenceScore?: number;
  status?: ReportStatus;
  verificationReasons?: string[];
  evidence?: ExtractionEvidence[];
  processingStatus?: ProcessingStatus;
  isSimulated?: boolean;
}

export interface MigrationNotificationInput {
  id: string;
  title: string;
  description: string;
  read?: boolean;
  level?: NotificationLevel;
  kind?: string;
  relatedId?: string;
  relatedType?: "report" | "incident";
  isDemo?: boolean;
}

export interface MigrationSummary {
  reports: { total: number; imported: number; skipped: number; failed: number };
  notifications: { total: number; imported: number; skipped: number; failed: number };
  errors: string[];
}

export async function migrateLocalStorageData(
  payload: {
    reports: MigrationReportInput[];
    notifications: MigrationNotificationInput[];
  },
  injectedClient?: SupabaseClient
): Promise<DbResult<MigrationSummary>> {
  try {
    const sb = getClient(injectedClient);
    const summary: MigrationSummary = {
      reports: { total: payload.reports.length, imported: 0, skipped: 0, failed: 0 },
      notifications: {
        total: payload.notifications.length,
        imported: 0,
        skipped: 0,
        failed: 0
      },
      errors: []
    };

    const { data: existingIncidents, error: existingIncErr } = await sb
      .from("incidents")
      .select("external_id")
      .not("external_id", "is", null);

    if (existingIncErr) {
      const norm = normalizeDbError(existingIncErr);
      return { ok: false, error: norm.message, code: norm.code };
    }

    const existingReportIds = new Set(
      ((existingIncidents || []) as Array<{ external_id: string | null }>)
        .map((r) => r.external_id)
        .filter((v): v is string => Boolean(v))
    );

    for (const r of payload.reports) {
      if (existingReportIds.has(r.id)) {
        summary.reports.skipped += 1;
        continue;
      }

      const res = await createIncidentWithLog(
        {
          externalId: r.id,
          originalMessage: r.originalMessage,
          detectedLanguage: (r.detectedLanguage as Language) || "Unknown",
          languageConfidence: r.languageConfidence ?? 0,
          incidentType: r.incidentType ?? null,
          locationName: r.location ?? null,
          peopleAffected: r.affectedPeople ?? null,
          peopleInjured: r.injuredPeople ?? null,
          peopleTrapped: r.trappedPeople ?? null,
          resourcesNeeded: r.requiredResources ?? [],
          urgency: (r.urgency as UrgencyLevel) || "unknown",
          priority: r.priority || "low",
          priorityReason: r.priorityExplanation,
          aiConfidence: r.confidenceScore ?? 0,
          verificationStatus: r.status || "awaiting_verification",
          verificationReasons: r.verificationReasons ?? [],
          evidence: r.evidence ?? [],
          processingStatus: r.processingStatus || "completed",
          isSimulated: Boolean(r.isSimulated)
        },
        sb
      );

      if (res.ok) {
        summary.reports.imported += 1;
        existingReportIds.add(r.id);
      } else {
        summary.reports.failed += 1;
        summary.errors.push(`Report ${r.id}: ${res.error || "Import failed"}`);
      }
    }

    const { data: existingNotifs, error: existingNotifErr } = await sb
      .from("notifications")
      .select("external_id")
      .not("external_id", "is", null);

    if (existingNotifErr) {
      const norm = normalizeDbError(existingNotifErr);
      return { ok: false, error: norm.message, code: norm.code };
    }

    const existingNotifIds = new Set(
      ((existingNotifs || []) as Array<{ external_id: string | null }>)
        .map((n) => n.external_id)
        .filter((v): v is string => Boolean(v))
    );

    for (const n of payload.notifications) {
      if (existingNotifIds.has(n.id)) {
        summary.notifications.skipped += 1;
        continue;
      }

      const res = await createNotificationDb(
        {
          externalId: n.id,
          relatedExternalId: n.relatedId ?? null,
          relatedType: n.relatedType ?? null,
          title: n.title,
          message: n.description,
          notificationType: (n.kind as NotificationKind) || "new_report",
          level: n.level || "info",
          isRead: Boolean(n.read),
          isDemo: Boolean(n.isDemo)
        },
        sb
      );

      if (res.ok) {
        summary.notifications.imported += 1;
        existingNotifIds.add(n.id);
      } else {
        summary.notifications.failed += 1;
        summary.errors.push(`Notification ${n.id}: ${res.error || "Import failed"}`);
      }
    }

    return { ok: true, data: summary };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

// --- Phase 4 DB Service Extensions ---

export async function saveDuplicateCandidatesDb(
  incidentId: string,
  candidates: DuplicateCandidate[],
  injectedClient?: SupabaseClient
): Promise<DbResult<DuplicateCandidate[]>> {
  if (candidates.length === 0) return { ok: true, data: [] };
  try {
    const sb = getClient(injectedClient);
    const rows = candidates.map((c) => ({
      incident_id: incidentId,
      candidate_incident_id: c.candidateIncidentId,
      match_confidence: c.matchConfidence,
      matching_evidence: c.matchingEvidence,
      explanation: c.explanation,
      decision: c.decision || "pending"
    }));
    const { data, error } = await sb
      .from("incident_duplicate_candidates")
      .insert(rows)
      .select("*");
    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }
    const mapped: DuplicateCandidate[] = ((data || []) as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      incidentId: String(r.incident_id),
      candidateIncidentId: String(r.candidate_incident_id),
      matchConfidence: Number(r.match_confidence),
      matchingEvidence: Array.isArray(r.matching_evidence) ? (r.matching_evidence as string[]) : [],
      explanation: String(r.explanation),
      decision: r.decision as DuplicateDecision,
      operatorId: (r.operator_id as string | null) ?? null,
      decidedAt: (r.decided_at as string | null) ?? null,
      createdAt: String(r.created_at)
    }));
    return { ok: true, data: mapped };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function decideDuplicateCandidateDb(
  candidateId: string,
  incidentId: string,
  decision: DuplicateDecision,
  operatorId = "OP-01",
  injectedClient?: SupabaseClient
): Promise<DbResult<{ updated: boolean }>> {
  try {
    const sb = getClient(injectedClient);
    const now = new Date().toISOString();
    const { data: candData, error } = await sb
      .from("incident_duplicate_candidates")
      .update({ decision, operator_id: operatorId, decided_at: now })
      .eq("id", candidateId)
      .select("*")
      .single();
    if (error || !candData) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }

    if (decision === "confirmed_duplicate") {
      const targetCandId = (candData as { candidate_incident_id?: string }).candidate_incident_id;
      if (targetCandId) {
        await sb
          .from("incidents")
          .update({ merged_into_id: targetCandId })
          .eq("id", incidentId);
      }
    }

    await sb.from("verification_logs").insert({
      incident_id: incidentId,
      action: "duplicate_decided",
      operator_id: operatorId,
      previous_data: { decision: "pending" },
      updated_data: { decision, candidate_id: candidateId },
      reason: `Duplicate candidate ${candidateId} marked as ${decision}`
    });

    return { ok: true, data: { updated: true } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function saveResourceRecommendationsDb(
  incidentId: string,
  recommendations: ResourceRecommendation[],
  injectedClient?: SupabaseClient
): Promise<DbResult<ResourceRecommendation[]>> {
  if (recommendations.length === 0) return { ok: true, data: [] };
  try {
    const sb = getClient(injectedClient);
    const rows = recommendations.map((r) => ({
      incident_id: incidentId,
      resource_name: r.resourceName,
      reason: r.reason,
      required_quantity: r.requiredQuantity,
      availability_status: r.availabilityStatus || "Availability unknown",
      confidence: r.confidence,
      approval_status: "pending",
      missing_info: r.missingInfo
    }));
    const { data, error } = await sb
      .from("resource_recommendations")
      .insert(rows)
      .select("*");
    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }
    const mapped: ResourceRecommendation[] = ((data || []) as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      incidentId: String(r.incident_id),
      resourceName: String(r.resource_name),
      reason: String(r.reason),
      requiredQuantity: typeof r.required_quantity === "number" ? r.required_quantity : null,
      availabilityStatus: String(r.availability_status),
      confidence: Number(r.confidence),
      approvalStatus: r.approval_status as ResourceApprovalStatus,
      missingInfo: Array.isArray(r.missing_info) ? (r.missing_info as string[]) : [],
      operatorId: (r.operator_id as string | null) ?? null,
      decidedAt: (r.decided_at as string | null) ?? null,
      createdAt: String(r.created_at)
    }));
    return { ok: true, data: mapped };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function decideResourceRecommendationDb(
  recommendationId: string,
  decision: {
    approvalStatus?: "approved" | "rejected";
    editedName?: string;
    editedQuantity?: number | null;
    operatorNote?: string | null;
    operatorId?: string;
  },
  injectedClient?: SupabaseClient
): Promise<DbResult<{ updated: boolean }>> {
  try {
    const sb = getClient(injectedClient);
    const operatorId = decision.operatorId || "OP-01";
    const { data: existingRec } = await sb
      .from("resource_recommendations")
      .select("incident_id,resource_name,required_quantity,approval_status,operator_note")
      .eq("id", recommendationId)
      .maybeSingle();

    const updateFields: Record<string, unknown> = {
      operator_id: operatorId,
      decided_at: new Date().toISOString()
    };
    if (decision.approvalStatus) updateFields.approval_status = decision.approvalStatus;
    if (decision.editedName !== undefined) updateFields.resource_name = decision.editedName;
    if (decision.editedQuantity !== undefined) updateFields.required_quantity = decision.editedQuantity;
    if (decision.operatorNote !== undefined) updateFields.operator_note = decision.operatorNote;

    const { error } = await sb
      .from("resource_recommendations")
      .update(updateFields)
      .eq("id", recommendationId);
    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }

    if (existingRec?.incident_id) {
      await sb.from("verification_logs").insert({
        incident_id: String(existingRec.incident_id),
        action: "resource_decided",
        operator_id: operatorId,
        previous_data: {
          resource_name: existingRec.resource_name,
          required_quantity: existingRec.required_quantity,
          approval_status: existingRec.approval_status
        },
        updated_data: {
          ...(decision.editedName !== undefined ? { resource_name: decision.editedName } : {}),
          ...(decision.editedQuantity !== undefined ? { required_quantity: decision.editedQuantity } : {}),
          ...(decision.approvalStatus ? { approval_status: decision.approvalStatus } : {})
        },
        reason:
          decision.operatorNote ||
          `Resource recommendation ${existingRec.resource_name} ${decision.approvalStatus || "edited"}`
      });
    }

    return { ok: true, data: { updated: true } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function listAuditAndAiLogsDb(
  limit = 100,
  injectedClient?: SupabaseClient
): Promise<
  DbResult<{
    verificationLogs: Array<{
      id: string;
      incidentId: string;
      externalId: string | null;
      action: string;
      operatorId: string;
      previousData: Record<string, unknown> | null;
      updatedData: Record<string, unknown> | null;
      reason: string | null;
      createdAt: string;
    }>;
    aiLogs: Array<{
      id: string;
      incidentId: string | null;
      stage: string;
      promptVersion: string;
      status: string;
      summary: Record<string, unknown>;
      errorMessage: string | null;
      createdAt: string;
    }>;
  }>
> {
  try {
    const sb = getClient(injectedClient);
    const [vRes, aRes, iRes] = await Promise.all([
      sb
        .from("verification_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit),
      sb
        .from("ai_processing_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit),
      sb.from("incidents").select("id,external_id")
    ]);

    if (vRes.error) {
      const norm = normalizeDbError(vRes.error);
      return { ok: false, error: norm.message, code: norm.code };
    }

    const extById = new Map<string, string | null>();
    if (!iRes.error && Array.isArray(iRes.data)) {
      for (const row of iRes.data as Array<{ id: string; external_id: string | null }>) {
        extById.set(row.id, row.external_id);
      }
    }

    const verificationLogs = ((vRes.data || []) as VerificationLogRow[]).map((l) => ({
      id: l.id,
      incidentId: l.incident_id,
      externalId: extById.get(l.incident_id) ?? null,
      action: l.action,
      operatorId: l.operator_id,
      previousData: l.previous_data,
      updatedData: l.updated_data,
      reason: l.reason,
      createdAt: l.created_at
    }));

    const aiLogs = ((aRes.data || []) as Array<Record<string, unknown>>).map((a) => ({
      id: String(a.id),
      incidentId: a.incident_id ? String(a.incident_id) : null,
      stage: String(a.stage),
      promptVersion: String(a.prompt_version),
      status: String(a.status),
      summary: (a.summary as Record<string, unknown>) || {},
      errorMessage: a.error_message ? String(a.error_message) : null,
      createdAt: String(a.created_at)
    }));

    return { ok: true, data: { verificationLogs, aiLogs } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function saveLocationVerificationDb(
  input: {
    incidentId: string;
    extractedLocation: string | null;
    suggestedLatitude?: number | null;
    suggestedLongitude?: number | null;
    verifiedLatitude?: number | null;
    verifiedLongitude?: number | null;
    status: LocationVerificationStatus;
    locationEvidence?: string[];
    geocodingProvider?: string | null;
    operatorDecision?: string | null;
    operatorId?: string;
  },
  injectedClient?: SupabaseClient
): Promise<DbResult<{ status: LocationVerificationStatus }>> {
  try {
    const sb = getClient(injectedClient);
    const now = new Date().toISOString();

    const { error: verifErr } = await sb.from("incident_location_verifications").insert({
      incident_id: input.incidentId,
      extracted_location: input.extractedLocation,
      suggested_latitude: input.suggestedLatitude ?? null,
      suggested_longitude: input.suggestedLongitude ?? null,
      verified_latitude: input.verifiedLatitude ?? null,
      verified_longitude: input.verifiedLongitude ?? null,
      status: input.status,
      location_evidence: input.locationEvidence ?? [],
      geocoding_provider: input.geocodingProvider ?? null,
      operator_decision: input.operatorDecision ?? null,
      operator_id: input.operatorId ?? "OP-01",
      verified_at: input.status === "verified" ? now : null
    });

    // If Phase 4 table doesn't exist yet, continue updating incidents coordinates & verification_logs
    if (verifErr && verifErr.code !== "PGRST205" && !String(verifErr.message || "").includes("does not exist")) {
      const norm = normalizeDbError(verifErr);
      return { ok: false, error: norm.message, code: norm.code };
    }

    const incPatch: Record<string, unknown> = {
      location_verification_status: input.status,
      location_verified_at: input.status === "verified" ? now : null
    };
    if (input.status === "verified") {
      incPatch.latitude = input.verifiedLatitude ?? null;
      incPatch.longitude = input.verifiedLongitude ?? null;
    } else if (input.status === "rejected") {
      incPatch.latitude = null;
      incPatch.longitude = null;
    }

    let { error: incErr } = await sb
      .from("incidents")
      .update(incPatch)
      .eq("id", input.incidentId);

    // Fallback if Phase 4 columns (location_verification_status/location_verified_at) aren't migrated yet
    if (incErr && (incErr.code === "PGRST204" || incErr.code === "42703" || String(incErr.message || "").includes("column"))) {
      const fallbackPatch: Record<string, unknown> =
        input.status === "verified"
          ? { latitude: input.verifiedLatitude ?? null, longitude: input.verifiedLongitude ?? null }
          : input.status === "rejected"
          ? { latitude: null, longitude: null }
          : {};
      if (Object.keys(fallbackPatch).length > 0) {
        const retry = await sb.from("incidents").update(fallbackPatch).eq("id", input.incidentId);
        incErr = retry.error;
      } else {
        incErr = null;
      }
    }

    if (incErr) {
      const norm = normalizeDbError(incErr);
      return { ok: false, error: norm.message, code: norm.code };
    }

    const logReason =
      input.operatorDecision ||
      (input.status === "verified"
        ? `Location verified (${input.verifiedLatitude}, ${input.verifiedLongitude})`
        : `Location status set to ${input.status}`);

    // Prevent duplicate verification logs on repeated identical clicks/retries
    const { data: recentLogs } = await sb
      .from("verification_logs")
      .select("reason, created_at")
      .eq("incident_id", input.incidentId)
      .order("created_at", { ascending: false })
      .limit(1);

    const lastLog = Array.isArray(recentLogs) && recentLogs.length > 0
      ? (recentLogs[0] as { reason?: string; created_at?: string })
      : null;
    const isDuplicateRecentLog =
      lastLog &&
      lastLog.reason === logReason &&
      lastLog.created_at &&
      Date.now() - new Date(lastLog.created_at).getTime() < 60_000;

    if (!isDuplicateRecentLog) {
      await sb.from("verification_logs").insert({
        incident_id: input.incidentId,
        action: "edited",
        operator_id: input.operatorId ?? "OP-01",
        reason: logReason
      });
    }

    return { ok: true, data: { status: input.status } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

export async function savePipelineLogsDb(
  incidentId: string,
  stages: PipelineStageLog[],
  audit: PipelineAuditSummary,
  injectedClient?: SupabaseClient
): Promise<DbResult<{ saved: number }>> {
  try {
    const sb = getClient(injectedClient);
    if (stages.length > 0) {
      const rows = stages.map((s) => ({
        incident_id: incidentId,
        stage: s.stage,
        prompt_version: s.promptVersion,
        status: s.status,
        summary: s.summary ?? {},
        error_message: s.errorMessage ?? null
      }));
      const { error } = await sb.from("ai_processing_logs").insert(rows);
      if (error) {
        const norm = normalizeDbError(error);
        return { ok: false, error: norm.message, code: norm.code };
      }
    }

    await sb
      .from("incidents")
      .update({ pipeline_audit: audit })
      .eq("id", incidentId);

    return { ok: true, data: { saved: stages.length } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}
