import { NextRequest, NextResponse } from "next/server";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { decideResourceRecommendationDb } from "@/lib/supabase/dbService";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import {
  DecideResourceSchema,
  isValidIdentifier
} from "@/lib/validation/incidentSchemas";
import { parseJsonBodyWithSchema } from "@/lib/security";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`res:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { id } = await context.params;
  if (!isValidIdentifier(id)) {
    return NextResponse.json({ error: "Invalid incident ID." }, { status: 400 });
  }

  const bodyParsed = await parseJsonBodyWithSchema(request, 16_384, DecideResourceSchema, {
    fallbackError: "Invalid resource decision."
  });
  if (!bodyParsed.ok) return bodyParsed.response;

  if (!isValidIdentifier(bodyParsed.data.recommendationId)) {
    return NextResponse.json({ error: "Invalid recommendation ID." }, { status: 400 });
  }

  const res = await decideResourceRecommendationDb(bodyParsed.data.recommendationId, {
    incidentId: id.trim(),
    approvalStatus: bodyParsed.data.approvalStatus,
    editedName: bodyParsed.data.editedName,
    editedQuantity: bodyParsed.data.editedQuantity,
    operatorNote: bodyParsed.data.operatorNote,
    operatorId: auth.operator.email
  });

  if (!res.ok) {
    const status = res.code === "NOT_FOUND" ? 404 : 503;
    return NextResponse.json({ error: res.error }, { status });
  }
  return NextResponse.json(res.data);
}
