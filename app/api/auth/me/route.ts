import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedOperator } from "@/lib/auth/operatorAuth";

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedOperator(request);
  if (!auth.authorized) {
    return NextResponse.json({ authenticated: false, error: auth.error }, { status: auth.status });
  }
  return NextResponse.json({
    authenticated: true,
    operator: {
      userId: auth.userId,
      email: auth.email,
      role: auth.role
    }
  });
}
