# Bharat Response — Backup & Disaster Recovery Runbook

## 1. Critical Data to Back Up
1. **`public.incidents`** — canonical citizen reports, original messages, coordinates, priority, and verification status.
2. **`public.verification_logs`** — immutable operator & AI audit trail.
3. **`public.operator_roles`** & **`auth.users`** — operator identities and active roles.
4. **`public.incident_duplicate_candidates`**, **`public.incident_location_verifications`**, **`public.resource_recommendations`**, **`public.ai_processing_logs`**, **`public.notifications`**.
5. **Versioned SQL Migrations** (`supabase/migrations/20261205000001` through `20261205000006`).

## 2. Current Supabase Plan & Limitations
- **Free / Base Plan Limitation**: Supabase Free projects do **not** include Point-in-Time Recovery (PITR) or automated downloadable daily backups in the dashboard, and local `DATABASE_URL` / `psql` is not configured in `.env.local`.
- **Pro Plan Recommendation**: Enable Supabase **Daily Backups** and **Point-in-Time Recovery (PITR)** before production deployment.
- **In-Memory Rate Limiter Note**: `lib/rateLimit.ts` stores buckets in process memory; on server restart or across multiple instances, rate-limit counters reset or are per-instance. Use Redis/Upstash for multi-instance production deployments.

## 3. Manual Logical Backup Procedure (`pg_dump`)
When `SUPABASE_DB_URL` is available (from Supabase Dashboard → Settings → Database → Connection String):

```powershell
pg_dump "$env:SUPABASE_DB_URL" --schema=public --schema=auth --format=custom --file="bharatresponse_backup_$(Get-Date -Format 'yyyyMMdd_HHmmss').dump"
```

## 4. Restore & Verification Procedure (Staging / Test Project)
1. Apply all versioned migrations (`supabase/migrations/*.sql`) in chronological order on a clean staging database, or restore from the `.dump` file:
   ```powershell
   pg_restore --dbname="$env:STAGING_DB_URL" --clean --if-exists --no-owner bharatresponse_backup.dump
   ```
2. Verify table counts, constraints (`convalidated = true` on `chk_incidents_coords_paired`, `chk_incidents_nonempty_message`), and RLS (`relrowsecurity = true` on all `public` tables).
3. Verify `GET /api/health/supabase` returns `{ ok: true, connected: true }`.
4. Verify an existing operator can sign in and view `incidents` + `verification_logs`.
