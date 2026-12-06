import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseServerClient } from "../supabase/server";

export type OperatorRole = "operator" | "admin";

export type OperatorAuthResult =
  | {
      authorized: true;
      userId: string;
      email: string;
      role: OperatorRole;
    }
  | {
      authorized: false;
      status: 401 | 403 | 503;
      error: string;
    };

export async function getAuthenticatedOperator(
  request?: NextRequest
): Promise<OperatorAuthResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) {
    return {
      authorized: false,
      status: 503,
      error: "Authentication service is not configured."
    };
  }

  try {
    const cookieStore = request ? null : await cookies();
    const supabase = createServerClient(url, publishableKey, {
      cookies: {
        getAll() {
          return request ? request.cookies.getAll() : cookieStore!.getAll();
        },
        setAll() {
          // Read-only inside auth verification helper
        }
      }
    });

    const {
      data: { user },
      error: userErr
    } = await supabase.auth.getUser();

    if (userErr || !user) {
      return {
        authorized: false,
        status: 401,
        error: "Authentication required."
      };
    }

    // Verify role strictly from protected server-side table (never trust client claims)
    const adminClient = getSupabaseServerClient();
    const { data: roleRow, error: roleErr } = await adminClient
      .from("operator_roles")
      .select("role, is_active")
      .eq("user_id", user.id)
      .single();

    if (roleErr || !roleRow || !roleRow.is_active) {
      return {
        authorized: false,
        status: 403,
        error: "Forbidden: active operator role required."
      };
    }

    const role = roleRow.role === "admin" ? "admin" : "operator";
    return {
      authorized: true,
      userId: user.id,
      email: user.email || "operator",
      role
    };
  } catch {
    return {
      authorized: false,
      status: 401,
      error: "Authentication verification failed."
    };
  }
}

export async function requireOperatorApi(
  request: NextRequest
): Promise<{ ok: true; operator: Extract<OperatorAuthResult, { authorized: true }> } | { ok: false; response: NextResponse }> {
  const auth = await getAuthenticatedOperator(request);
  if (!auth.authorized) {
    return {
      ok: false,
      response: NextResponse.json({ error: auth.error }, { status: auth.status })
    };
  }
  return { ok: true, operator: auth };
}
