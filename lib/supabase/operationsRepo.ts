import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  DuplicateCandidate,
  DuplicateDecision,
  ExtractionEvidence,
  Language,
  NotificationKind,
  NotificationLevel,
  PipelineAuditSummary,
  PipelineStageLog,
  Priority,
  ProcessingStatus,
  ReportStatus,
  ResourceRecommendation,
  UrgencyLevel
} from "@/types/emergency";
import {
  getClient,
  mapDuplicateCandidateRow,
  mapResourceRecommendationRow,
  normalizeDbError,
  type AiProcessingLogRow,
  type DbResult,
  type DuplicateCandidateRow,
  type ResourceRecommendationRow,
  type VerificationLogRow
} from "./dbCore";
import { createIncidentWithLog } from "./incidentsRepo";
import { createNotificationDb } from "./notificationsRepo";
import { logEvent } from "../observability/logger";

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

/**
 * Imports browser `localStorage` reports and notifications into Supabase.
 * Idempotent by `external_id`: already-imported records are skipped and counted in the summary.
 */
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

/**
 * Persists Stage 3 duplicate candidates for an incident without auto-merging.
 */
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
    const mapped: DuplicateCandidate[] = ((data || []) as DuplicateCandidateRow[]).map(
      mapDuplicateCandidateRow
    );
    return { ok: true, data: mapped };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

/**
 * Records an operator's decision on a duplicate candidate scoped to the target incident,
 * sets `merged_into_id` on that incident when confirmed, and records a `verification_logs` entry.
 * Returns `code: "NOT_FOUND"` when the candidate does not belong to `incidentId`.
 */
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

    const { data: existingCand, error: lookupErr } = await sb
      .from("incident_duplicate_candidates")
      .select("id,incident_id,candidate_incident_id,decision")
      .eq("id", candidateId)
      .eq("incident_id", incidentId)
      .maybeSingle();

    if (lookupErr) {
      const norm = normalizeDbError(lookupErr);
      return { ok: false, error: norm.message, code: norm.code };
    }
    if (!existingCand) {
      return {
        ok: false,
        error: "Duplicate candidate not found for this incident.",
        code: "NOT_FOUND"
      };
    }

    const { data: updatedRows, error } = await sb
      .from("incident_duplicate_candidates")
      .update({ decision, operator_id: operatorId, decided_at: now })
      .eq("id", candidateId)
      .eq("incident_id", incidentId)
      .select("id,candidate_incident_id");
    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }
    if (!updatedRows || updatedRows.length === 0) {
      return {
        ok: false,
        error: "Duplicate candidate not found for this incident.",
        code: "NOT_FOUND"
      };
    }

    const candRow = updatedRows[0] as { candidate_incident_id?: string };
    if (decision === "confirmed_duplicate" && candRow.candidate_incident_id) {
      const { error: mergeErr } = await sb
        .from("incidents")
        .update({ merged_into_id: candRow.candidate_incident_id })
        .eq("id", incidentId);
      if (mergeErr) {
        logEvent("error", "db.duplicate_merge.update_failed", {
          incidentId,
          code: mergeErr.code
        });
        const norm = normalizeDbError(mergeErr);
        return { ok: false, error: norm.message, code: norm.code };
      }
    }

    const { error: logErr } = await sb.from("verification_logs").insert({
      incident_id: incidentId,
      action: "duplicate_decided",
      operator_id: operatorId,
      previous_data: {
        decision: (existingCand as { decision?: string }).decision || "pending"
      },
      updated_data: { decision, candidate_id: candidateId },
      reason: `Duplicate candidate ${candidateId} marked as ${decision}`
    });
    if (logErr) {
      logEvent("error", "db.verification_log.insert_failed", {
        incidentId,
        action: "duplicate_decided",
        code: logErr.code
      });
      const norm = normalizeDbError(logErr);
      return { ok: false, error: norm.message, code: norm.code };
    }

    return { ok: true, data: { updated: true } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

/**
 * Persists Stage 4 AI resource recommendations in `pending` state awaiting operator approval.
 */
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
    const mapped: ResourceRecommendation[] = ((data || []) as ResourceRecommendationRow[]).map(
      mapResourceRecommendationRow
    );
    return { ok: true, data: mapped };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

/**
 * Applies an operator approval, rejection, or quantity/name edit to a resource recommendation
 * scoped to the parent incident (when `incidentId` is provided) and appends an audit entry to `verification_logs`.
 * Returns `code: "NOT_FOUND"` when the recommendation does not exist for that incident.
 */
export async function decideResourceRecommendationDb(
  recommendationId: string,
  decision: {
    incidentId?: string;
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

    let lookupQuery = sb
      .from("resource_recommendations")
      .select("id,incident_id,resource_name,required_quantity,approval_status,operator_note")
      .eq("id", recommendationId);
    if (decision.incidentId) {
      lookupQuery = lookupQuery.eq("incident_id", decision.incidentId);
    }
    const { data: existingRec, error: lookupErr } = await lookupQuery.maybeSingle();

    if (lookupErr) {
      const norm = normalizeDbError(lookupErr);
      return { ok: false, error: norm.message, code: norm.code };
    }
    if (!existingRec) {
      return {
        ok: false,
        error: "Resource recommendation not found for this incident.",
        code: "NOT_FOUND"
      };
    }

    const updateFields: Record<string, unknown> = {
      operator_id: operatorId,
      decided_at: new Date().toISOString()
    };
    if (decision.approvalStatus) updateFields.approval_status = decision.approvalStatus;
    if (decision.editedName !== undefined) updateFields.resource_name = decision.editedName;
    if (decision.editedQuantity !== undefined) updateFields.required_quantity = decision.editedQuantity;
    if (decision.operatorNote !== undefined) updateFields.operator_note = decision.operatorNote;

    let updateQuery = sb
      .from("resource_recommendations")
      .update(updateFields)
      .eq("id", recommendationId);
    if (decision.incidentId) {
      updateQuery = updateQuery.eq("incident_id", decision.incidentId);
    }
    const { data: updatedRows, error } = await updateQuery.select("id");
    if (error) {
      const norm = normalizeDbError(error);
      return { ok: false, error: norm.message, code: norm.code };
    }
    if (!updatedRows || updatedRows.length === 0) {
      return {
        ok: false,
        error: "Resource recommendation not found for this incident.",
        code: "NOT_FOUND"
      };
    }

    if (existingRec.incident_id) {
      const { error: logErr } = await sb.from("verification_logs").insert({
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
      if (logErr) {
        logEvent("error", "db.verification_log.insert_failed", {
          incidentId: String(existingRec.incident_id),
          action: "resource_decided",
          code: logErr.code
        });
        const norm = normalizeDbError(logErr);
        return { ok: false, error: norm.message, code: norm.code };
      }
    }

    return { ok: true, data: { updated: true } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

/**
 * Lists recent operator `verification_logs` and `ai_processing_logs` for the operations audit view.
 */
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

    const aiLogs = ((aRes.data || []) as AiProcessingLogRow[]).map((a) => ({
      id: a.id,
      incidentId: a.incident_id ?? null,
      stage: a.stage,
      promptVersion: a.prompt_version,
      status: a.status,
      summary: a.summary || {},
      errorMessage: a.error_message ?? null,
      createdAt: a.created_at
    }));

    return { ok: true, data: { verificationLogs, aiLogs } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}

/**
 * Persists 5-stage pipeline execution logs and summary audit metadata on the parent incident.
 */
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

    const { error: incErr } = await sb
      .from("incidents")
      .update({ pipeline_audit: audit })
      .eq("id", incidentId);
    if (incErr) {
      logEvent("error", "db.pipeline_audit.update_failed", {
        incidentId,
        code: incErr.code
      });
      const norm = normalizeDbError(incErr);
      return { ok: false, error: norm.message, code: norm.code };
    }

    return { ok: true, data: { saved: stages.length } };
  } catch (err) {
    const norm = normalizeDbError(err);
    return { ok: false, error: norm.message, code: norm.code };
  }
}
