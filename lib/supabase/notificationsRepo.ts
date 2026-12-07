import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AppNotification,
  NotificationKind,
  NotificationLevel
} from "@/types/emergency";
import {
  getClient,
  mapNotificationRow,
  normalizeDbError,
  type DbResult,
  type NotificationRow
} from "./dbCore";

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
