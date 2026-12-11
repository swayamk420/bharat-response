import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { migrateLocalStorageData } from "@/lib/supabase/dbService";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { MAX_REPORT_MESSAGE_LENGTH, readJsonWithSizeLimit, validateBodyWithSchema } from "@/lib/security";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import { ExtractionEvidenceSchema } from "@/lib/ai/schema";

const MigratePayloadSchema = z.object({
  reports: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(64),
        originalMessage: z.string().trim().min(1).max(MAX_REPORT_MESSAGE_LENGTH),
        detectedLanguage: z.string().optional(),
        languageConfidence: z.number().min(0).max(1).optional(),
        incidentType: z.string().nullable().optional(),
        location: z.string().nullable().optional(),
        affectedPeople: z.number().int().min(0).nullable().optional(),
        injuredPeople: z.number().int().min(0).nullable().optional(),
        trappedPeople: z.number().int().min(0).nullable().optional(),
        requiredResources: z.array(z.string()).optional(),
        urgency: z.string().optional(),
        priority: z.enum(["critical", "high", "medium", "low"]).optional(),
        priorityExplanation: z.string().optional(),
        confidenceScore: z.number().min(0).max(1).optional(),
        status: z.enum(["awaiting_verification", "verified", "rejected"]).optional(),
        verificationReasons: z.array(z.string()).optional(),
        evidence: z.array(ExtractionEvidenceSchema).optional(),
        processingStatus: z
          .enum(["pending", "processing", "completed", "failed", "unavailable"])
          .optional(),
        isSimulated: z.boolean().optional()
      })
    )
    .max(200)
    .default([]),
  notifications: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(64),
        title: z.string().trim().min(1).max(200),
        description: z.string().trim().min(1).max(1000),
        read: z.boolean().optional(),
        level: z.enum(["critical", "warning", "info"]).optional(),
        kind: z.string().optional(),
        relatedId: z.string().optional(),
        relatedType: z.enum(["report", "incident"]).optional(),
        isDemo: z.boolean().optional()
      })
    )
    .max(200)
    .default([])
});

export async function POST(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`migrate:${getClientIp(request.headers)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many migration requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const bodyRes = await readJsonWithSizeLimit(request, 262_144);
  if (!bodyRes.ok) {
    return NextResponse.json({ error: bodyRes.error }, { status: bodyRes.status });
  }
  const bodyParsed = validateBodyWithSchema(MigratePayloadSchema, bodyRes.data, {
    fallbackError: "Invalid migration payload.",
    includeIssues: true
  });
  if (!bodyParsed.ok) return bodyParsed.response;

  const res = await migrateLocalStorageData(bodyParsed.data);
  if (!res.ok) {
    return NextResponse.json({ error: res.error, code: res.code }, { status: 503 });
  }

  return NextResponse.json({ summary: res.data });
}
