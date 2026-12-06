import { NextRequest, NextResponse } from "next/server";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { decideDuplicateCandidateDb } from "@/lib/supabase/dbService";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import { DecideDuplicateSchema } from "@/lib/validation/incidentSchemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`dup:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = DecideDuplicateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid duplicate decision." }, { status: 400 });
  }

  const res = await decideDuplicateCandidateDb(
    parsed.data.candidateId,
    id,
    parsed.data.decision,
    auth.operator.email
  );

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 503 });
  }
  return NextResponse.json(res.data);
}
