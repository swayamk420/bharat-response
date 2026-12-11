import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  DuplicateCandidate,
  ExtractionEvidence,
  Incident,
  Language,
  LocationVerificationStatus,
  Priority,
  ProcessingStatus,
  Report,
  ReportStatus,
  ResourceRecommendation,
  UrgencyLevel
} from "@/types/emergency";
import {
  DEDUPE_CANDIDATE_COLUMNS,
  getClient,
  mapDuplicateCandidateRow,
  mapIncidentRowToIncident,
  mapIncidentRowToReport,
  mapResourceRecommendationRow,
  normalizeDbError,
  type DbResult,
  type DuplicateCandidateRow,
  type IncidentRow,
  type ResourceRecommendationRow,
  type VerificationLogRow
} from "./dbCore";
import { logEvent } from "../observability/logger";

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

/**
 * Fetches all incidents (optionally paginated) together with their verification logs,
 * duplicate candidates, and resource recommendations.
 *
 * @param injectedClient Optional Supabase client for testing.
 * @param options Optional pagination `{ limit, offset }`.
 * @returns `DbResult` containing mapped `reports` and verified `incidents`.
 */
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
        for (const d of dupeRes.data as DuplicateCandidateRow[]) {
          const list = dupesByIncident.get(d.incident_id) ?? [];
          list.push(mapDuplicateCandidateRow(d));
          dupesByIncident.set(d.incident_id, list);
        }
      }

      if (!recRes.error && Array.isArray(recRes.data)) {
        for (const r of recRes.data as ResourceRecommendationRow[]) {
          const list = recsByIncident.get(r.incident_id) ?? [];
          list.push(mapResourceRecommendationRow(r));
          recsByIncident.set(r.incident_id, list);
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

/**
 * Creates an incident record and its initial `verification_logs` entry.
 * Idempotent when `input.externalId` is provided: returns the existing record if already stored.
 *
 * @param input Validated incident creation payload.
 * @param injectedClient Optional Supabase client for testing.
 */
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

    const { data: logData, error: logErr } = await sb
      .from("verification_logs")
      .insert(logPayload)
      .select("*")
      .single();

    if (logErr) {
      logEvent("error", "db.verification_log.insert_failed", {
        incidentId: row.id,
        action: logPayload.action,
        code: logErr.code
      });
      const norm = normalizeDbError(logErr);
      return { ok: false, error: norm.message, code: norm.code };
    }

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

/**
 * Applies an operator or AI-pipeline update to an incident and records a `verification_logs` audit entry.
 * Enforces optimistic concurrency (`CONFLICT` when `expectedUpdatedAt` mismatches) and blocks AI overwrites on verified incidents (`INVALID_TRANSITION`).
 *
 * @param id Incident UUID.
 * @param patch Action, operator ID, optional reason, optimistic lock timestamp, and updated fields.
 * @param injectedClient Optional Supabase client for testing.
 */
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

    const { error: logErr } = await sb.from("verification_logs").insert({
      incident_id: id,
      action: logAction,
      operator_id: patch.operatorId || "OP-01",
      previous_data: Object.keys(previousData).length > 0 ? previousData : null,
      updated_data: Object.keys(updatedData).length > 0 ? updatedData : null,
      reason: patch.reason ?? null
    });

    if (logErr) {
      logEvent("error", "db.verification_log.insert_failed", {
        incidentId: id,
        action: logAction,
        code: logErr.code
      });
      const norm = normalizeDbError(logErr);
      return { ok: false, error: norm.message, code: norm.code };
    }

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

/**
 * Persists an operator location verification decision (`verified` | `rejected` | `suggested`),
 * updates incident coordinates, and deduplicates identical verification log entries within 60 seconds.
 */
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
      const { error: logErr } = await sb.from("verification_logs").insert({
        incident_id: input.incidentId,
        action: "edited",
        operator_id: input.operatorId ?? "OP-01",
        reason: logReason
      });
      if (logErr) {
        logEvent("error", "db.verification_log.insert_failed", {
          incidentId: input.incidentId,
          action: "edited",
          code: logErr.code
        });
        const norm = normalizeDbError(logErr);
        return { ok: false, error: norm.message, code: norm.code };
      }
    }

    return { ok: true, data: { status: input.status } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}
