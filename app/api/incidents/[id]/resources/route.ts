import { NextRequest, NextResponse } from "next/server";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { decideResourceRecommendationDb } from "@/lib/supabase/dbService";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import { DecideResourceSchema } from "@/lib/validation/incidentSchemas";

export async function PATCH(request: NextRequest) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`res:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = DecideResourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid resource decision." }, { status: 400 });
  }

  const res = await decideResourceRecommendationDb(parsed.data.recommendationId, {
    approvalStatus: parsed.data.approvalStatus,
    editedName: parsed.data.editedName,
    editedQuantity: parsed.data.editedQuantity,
    operatorNote: parsed.data.operatorNote,
    operatorId: auth.operator.email
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 503 });
  }
  return NextResponse.json(res.data);
}
