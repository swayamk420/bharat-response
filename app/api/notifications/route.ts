import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createNotificationDb,
  deleteNotificationDb,
  listNotificationsDb,
  markAllNotificationsReadDb,
  markNotificationReadDb
} from "@/lib/supabase/dbService";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { readJsonWithSizeLimit, validateBodyWithSchema } from "@/lib/security";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import { NotificationKindSchema } from "@/lib/validation/incidentSchemas";

const MAX_NOTIFICATION_BODY_BYTES = 16_384;

const CreateNotificationSchema = z.object({
  externalId: z.string().trim().max(64).optional(),
  incidentId: z.string().trim().max(64).nullable().optional(),
  relatedExternalId: z.string().trim().max(64).nullable().optional(),
  relatedType: z.enum(["report", "incident"]).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(1000),
  notificationType: NotificationKindSchema,
  level: z.enum(["critical", "warning", "info"]).default("info"),
  isRead: z.boolean().default(false),
  isDemo: z.boolean().default(false)
});

const PatchNotificationSchema = z.object({
  id: z.string().trim().max(64).optional(),
  markAll: z.boolean().optional()
});

const DeleteNotificationSchema = z.object({
  id: z.string().trim().max(64).optional(),
  onlyDemo: z.boolean().optional(),
  clearAll: z.boolean().optional()
});

export async function GET(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`notif:get:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const res = await listNotificationsDb();
  if (!res.ok) {
    return NextResponse.json({ error: res.error, code: res.code }, { status: 503 });
  }
  return NextResponse.json({ notifications: res.data });
}

export async function POST(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`notif:post:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const bodyRes = await readJsonWithSizeLimit(request, MAX_NOTIFICATION_BODY_BYTES);
  if (!bodyRes.ok) {
    return NextResponse.json({ error: bodyRes.error }, { status: bodyRes.status });
  }
  const bodyParsed = validateBodyWithSchema(CreateNotificationSchema, bodyRes.data, {
    fallbackError: "Invalid notification payload."
  });
  if (!bodyParsed.ok) return bodyParsed.response;

  const d = bodyParsed.data;
  const res = await createNotificationDb({
    externalId: d.externalId,
    incidentId: d.incidentId ?? null,
    relatedExternalId: d.relatedExternalId ?? null,
    relatedType: d.relatedType ?? null,
    title: d.title,
    message: d.message,
    notificationType: d.notificationType,
    level: d.level,
    isRead: d.isRead,
    isDemo: d.isDemo
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error, code: res.code }, { status: 503 });
  }
  return NextResponse.json({ notification: res.data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`notif:patch:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const bodyRes = await readJsonWithSizeLimit(request, MAX_NOTIFICATION_BODY_BYTES);
  if (!bodyRes.ok) {
    return NextResponse.json({ error: bodyRes.error }, { status: bodyRes.status });
  }
  const bodyParsed = validateBodyWithSchema(PatchNotificationSchema, bodyRes.data, {
    fallbackError: "Invalid notification update."
  });
  if (!bodyParsed.ok) return bodyParsed.response;

  if (!bodyParsed.data.markAll && !bodyParsed.data.id) {
    return NextResponse.json(
      { error: "Provide id or markAll: true." },
      { status: 400 }
    );
  }

  const res = bodyParsed.data.markAll
    ? await markAllNotificationsReadDb()
    : await markNotificationReadDb(bodyParsed.data.id!);

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 503 });
  }
  return NextResponse.json(res.data);
}

export async function DELETE(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`notif:del:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const bodyRes = await readJsonWithSizeLimit(request, MAX_NOTIFICATION_BODY_BYTES);
  if (!bodyRes.ok) {
    return NextResponse.json({ error: bodyRes.error }, { status: bodyRes.status });
  }
  const bodyParsed = validateBodyWithSchema(DeleteNotificationSchema, bodyRes.data, {
    fallbackError: "Invalid delete payload."
  });
  if (!bodyParsed.ok) return bodyParsed.response;

  const res = await deleteNotificationDb(bodyParsed.data);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 503 });
  }
  return NextResponse.json(res.data);
}
