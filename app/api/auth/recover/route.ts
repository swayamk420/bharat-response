import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { z } from "zod";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";

const RecoverSchema = z.object({
  email: z.string().trim().email("Valid email is required.")
});

export async function POST(request: NextRequest) {
  const rl = await checkRateLimitDistributed(`auth:recover:${getClientIp(request.headers)}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many recovery requests. Please wait." },
      { status: 429 }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) {
    return NextResponse.json({ error: "Auth not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = RecoverSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
  }

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll() {}
    }
  });

  const origin = request.nextUrl.origin;
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/reset`
  });

  // Always return generic success to avoid email enumeration
  return NextResponse.json({
    ok: true,
    message: "If an operator account exists for that email, a password recovery link has been sent."
  });
}
