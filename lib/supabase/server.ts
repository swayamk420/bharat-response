import { createClient, SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseConfigStatus {
  configured: boolean;
  error?: string;
}

export function validateSupabaseUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function checkSupabaseServerConfig(
  env: Record<string, string | undefined> = process.env
): SupabaseConfigStatus {
  if (typeof window !== "undefined") {
    return {
      configured: false,
      error: "Supabase server client cannot be used in browser components."
    };
  }

  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey = env.SUPABASE_SECRET_KEY?.trim();

  if (!url || !secretKey) {
    return {
      configured: false,
      error: "Supabase server environment variables are not configured."
    };
  }

  if (!validateSupabaseUrl(url)) {
    return {
      configured: false,
      error: "NEXT_PUBLIC_SUPABASE_URL is not a valid URL."
    };
  }

  return { configured: true };
}

/**
 * Creates a server-side Supabase client using SUPABASE_SECRET_KEY.
 * Never import or invoke this module from client components.
 */
export function getSupabaseServerClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("Security violation: getSupabaseServerClient must only run on the server.");
  }

  const status = checkSupabaseServerConfig();
  if (!status.configured) {
    throw new Error(status.error || "Supabase server configuration is invalid.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY!.trim();

  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });
}
