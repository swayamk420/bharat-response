# Bharat Response

> **Disclaimer:** Bharat Response is an experimental disaster-response decision-support prototype. It is not an official emergency service. AI recommendations must be reviewed by authorized human operators.

Bharat Response is a two-platform, AI-assisted disaster-response control-room prototype built with Next.js 16, TypeScript, Tailwind CSS v4, Leaflet/OpenStreetMap, Supabase (PostgreSQL + Auth + RLS), and Google Gemini.

## Two-Platform Architecture

1. **Citizen Reporting Portal (`report.*` / `http://report.localhost:3000`)**
   - Completely public (no login or registration).
   - Serves only `/report` (rewritten from `/`) and `POST /api/public/report`.
   - Supports English, Hindi, Romanized Hindi, Bengali, and Romanized Bengali, optional map pin, optional device geolocation, and nullable casualty counts.
   - Blocks all operator pages and operator APIs (`404`).

2. **Emergency Operator Control Room (`control.*` / `http://control.localhost:3000` / `http://localhost:3000`)**
   - Requires Supabase Auth login + active row in `public.operator_roles` (no public signup).
   - Routes: `/` (Dashboard), `/reports` (Verification Queue), `/incidents` (Verified Incidents), `/operations` (Duplicate Review, Resource Recommendations, AI Pipeline, Audit Logs, Simulate Night), `/map`, `/trust`, `/login`, `/auth/reset`.

## Five-Agent AI Pipeline & Prompt Versioning

Prompt templates are stored separately in `lib/ai/prompts.ts` and validated with Zod:
1. **Extractor (`extractor-v1.1`)**: Extracts language, incident type, location, counts (preserving unknowns as `null`), resources, and evidence; wraps citizen text in `<untrusted_citizen_message>`. Note: `confidenceScore` (`0` to `1`) is an uncalibrated model/heuristic extraction reliability indicator—not a statistically calibrated probability.
2. **Prioritizer (`prioritizer-v1.0`)**: Deterministic, evidence-based priority assignment (`critical` / `high` / `medium` / `low`) with explanation.
3. **Deduper (`deduper-v1.0`)**: Surfaces potential duplicate candidates without auto-merging (missing/ambiguous locations are never grouped).
4. **Planner (`planner-v1.0`)**: Suggests response resources without fabricating inventory or auto-dispatching.
5. **Auditor (`auditor-v1.0`)**: Flags missing info, contradictions, low confidence, and unsupported claims for human review.

## Technology Stack
- **Frontend**: Next.js 16.5 (App Router + `proxy.ts`), React 19, TypeScript, Tailwind CSS v4, Leaflet.
- **Backend & Database**: Next.js Route Handlers, Zod v4, Supabase PostgreSQL + Auth + RLS.
- **AI**: Google Gemini (`@google/genai`) with deterministic fallbacks.
- **Rate Limiting**: Upstash Redis REST (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) with strict in-memory outage fallback.

## Local Setup
1. Copy `.env.example` to `.env.local` and fill in `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, and optionally `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`.
2. Install dependencies: `npm install`
3. Apply Supabase SQL migrations in `supabase/migrations/` (`000001` through `000006`) in chronological order via the Supabase SQL Editor.
4. Provision an admin account: `node scripts/provision-operator.mjs admin@yourdomain.com admin`
5. Start the dev server: `npm run dev`
   - Citizen Portal: `http://report.localhost:3000`
   - Operator Control Room: `http://control.localhost:3000`

## API Endpoints
- **Public**: `POST /api/public/report`, `GET /api/health/supabase`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/recover`
- **Operator-Only (`requireOperatorApi`)**: `GET/POST /api/incidents`, `PATCH /api/incidents/[id]`, `POST/PATCH /api/incidents/[id]/location`, `PATCH /api/incidents/[id]/duplicates`, `PATCH /api/incidents/[id]/resources`, `GET /api/audit-logs`, `GET/POST/PATCH/DELETE /api/notifications`, `POST /api/pipeline/analyze`, `POST /api/reports/analyze`, `POST /api/reports/analyze-bulk`, `POST /api/migrate`.

## Known Limitations
- Free-tier Supabase lacks automated PITR; see `docs/BACKUP_AND_RECOVERY.md` for manual `pg_dump`/`pg_restore` procedures.
- Without `UPSTASH_REDIS_REST_URL`/`TOKEN`, rate limiting falls back to process-local memory.
- Legacy UI files outside Phases 5–6 retain pre-existing ESLint warnings/errors.
