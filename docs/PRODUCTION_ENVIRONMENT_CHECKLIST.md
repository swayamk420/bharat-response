# Bharat Response — Production Environment Checklist

**Note:** Variable names only. Never commit or expose actual secret values.

| Variable Name | Purpose | Scope | Required in Production | Current Local `.env.local` Status |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project HTTPS URL | Client & Server | **Mandatory** | `SET` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase anon/publishable key for browser auth & Realtime | Client & Server | **Mandatory** | `SET` |
| `SUPABASE_SECRET_KEY` | Supabase service-role/secret key for server-side DB operations (bypasses RLS only inside guarded server routes) | **Server-Only** | **Mandatory** | `SET` |
| `GEMINI_API_KEY` | Google Gemini API key for Stage 1 Extractor | **Server-Only** | **Mandatory** | `SET` |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL for distributed multi-instance rate limiting | **Server-Only** | **Mandatory for multi-instance prod** (falls back to in-memory locally) | `UNSET` |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST auth token | **Server-Only** | **Mandatory for multi-instance prod** | `UNSET` |
| `CITIZEN_HOSTNAME` | Production citizen portal hostname (`report.YOURDOMAIN.com`) | Server (`proxy.ts` / `host.ts`) | **Mandatory in prod** | `UNSET` |
| `CONTROL_HOSTNAME` | Production operator control-room hostname (`control.YOURDOMAIN.com`) | Server (`proxy.ts` / `host.ts`) | **Mandatory in prod** | `UNSET` |
| `SUPABASE_DB_URL` | Postgres connection string used only in CI/ops scripts for `pg_dump` backups | **Ops / Offline Script Only** | Recommended for backups | `UNSET` |

## Verification Rules
1. `.gitignore` ignores `.env` and `.env.*` while allowing `.env.example` (placeholders only).
2. `NEXT_PUBLIC_` must **never** be prefixed to `GEMINI_API_KEY`, `SUPABASE_SECRET_KEY`, `UPSTASH_REDIS_REST_TOKEN`, or `SUPABASE_DB_URL`.
3. Client bundle scan (`.next/static`) confirmed zero secret values are bundled into browser JavaScript.
4. Git is not initialized in this workspace (`.git` absent); initialize Git cleanly before any private repo push and verify `.env.local` stays untracked.
