import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { z } from "zod";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { parseJsonBodyWithSchema } from "@/lib/security";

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

  const bodyParsed = await parseJsonBodyWithSchema(request, 8_192, RecoverSchema, {
    fallbackError: "Valid email is required."
  });
  if (!bodyParsed.ok) return bodyParsed.response;
  const parsed = { data: bodyParsed.data };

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
