import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { z } from "zod";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const LoginSchema = z.object({
  email: z.string().trim().email("Valid email is required."),
  password: z.string().min(1, "Password is required.").max(200)
});

export async function POST(request: NextRequest) {
  const rl = await checkRateLimitDistributed(`auth:login:${getClientIp(request.headers)}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) {
    return NextResponse.json(
      { error: "Authentication service is not configured." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid credentials format." },
      { status: 400 }
    );
  }

  const cookiesToSetOnResponse: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach((c) => cookiesToSetOnResponse.push(c));
      }
    }
  });

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password
  });

  if (error || !data.user) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  // Verify user has an active operator role in public.operator_roles
  const adminClient = getSupabaseServerClient();
  const { data: roleRow, error: roleErr } = await adminClient
    .from("operator_roles")
    .select("role, is_active")
    .eq("user_id", data.user.id)
    .single();

  if (roleErr || !roleRow || !roleRow.is_active) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "Account is not authorized for the Operator Control Room." },
      { status: 403 }
    );
  }

  const response = NextResponse.json({
    ok: true,
    operator: {
      email: data.user.email,
      role: roleRow.role
    }
  });

  cookiesToSetOnResponse.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });

  return response;
}
