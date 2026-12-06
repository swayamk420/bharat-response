# Bharat Response — Backup and Recovery Final Runbook

**Last Verified Backup/Restore Status:** **NOT EXECUTED** (no isolated local Postgres/Docker/staging database or `pg_dump`/`psql`/`supabase` CLI is available on this machine; per safety rules, restoration was **not** attempted against the live Supabase project).

---

## 1. Versioned Schema & Migration Order
All 6 migrations in `supabase/migrations/` must be applied in exact chronological order:
1. `20261205000001_phase3_schema.sql` — core `incidents`, `verification_logs`, `notifications`, RLS, and revocations.
2. `20261205000002_phase4_operations.sql` — `incident_duplicate_candidates`, `incident_location_verifications`, `resource_recommendations`, `ai_processing_logs`.
3. `20261205000003_unified_incident_constraints.sql` — `chk_incidents_coords_paired`, `chk_incidents_nonempty_message`.
4. `20261205000004_operator_auth.sql` — `operator_roles`, active-operator RLS protections.
5. `20261205000005_phase4_unified_sync_hardening.sql` — sync/constraint hardening.
6. `20261205000006_phase5_operator_operations.sql` — operator workflow enhancements & indexes.

---

## 2. Required Tools & Credentials (Variable Names Only)
- **Tools**: PostgreSQL client tools (`pg_dump`, `pg_restore`, `psql`) and/or `supabase` CLI, plus Supabase Pro PITR/Daily Backups in production.
- **Credentials (env vars, never committed)**:
  - `SUPABASE_DB_URL` (source Postgres connection string)
  - `STAGING_DB_URL` (isolated staging Postgres connection string for restore verification)
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (app verification)

---

## 3. Backup Procedure
```powershell
pg_dump "$env:SUPABASE_DB_URL" --schema=public --schema=auth --format=custom --file="bharatresponse_backup_$(Get-Date -Format 'yyyyMMdd_HHmmss').dump"
```
In production, also enable **Supabase Pro Daily Backups + Point-in-Time Recovery (PITR)**.

---

## 4. Isolated Staging Restore & Verification Procedure
1. Create an isolated staging Supabase project or local Postgres container (`supabase start` / `docker`).
2. Restore the dump (or apply migrations cleanly):
   ```powershell
   pg_restore --dbname="$env:STAGING_DB_URL" --clean --if-exists --no-owner bharatresponse_backup.dump
   ```
3. Verify table row counts (`incidents`, `verification_logs`, `operator_roles`, `notifications`), constraints (`convalidated = true`), and RLS (`relrowsecurity = true` on all `public` tables):
   ```sql
   SELECT relname, relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r';
   ```
4. Point a local app instance at staging env vars and verify `GET /api/health/supabase` returns `200 OK` and an operator can sign in and view `incidents` + `verification_logs`.

---

## 5. Recovery Limitations
- `supabase`, `pg_dump`, `psql`, and `docker` are not installed in this Windows environment (`NOT_INSTALLED`), and no `STAGING_DB_URL` is configured.
- Actual backup + restore verification must be completed on a staging database before production go-live.
