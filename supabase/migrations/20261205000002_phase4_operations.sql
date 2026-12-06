-- Bharat Response Phase 4: Advanced Operations Schema & RLS Policies
-- Additive, repeatable migration preserving all Phase 3 tables and records.

ALTER TABLE public.incidents
  ADD COLUMN IF NOT EXISTS merged_into_id UUID REFERENCES public.incidents(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS location_verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (location_verification_status IN ('unverified', 'suggested', 'verified', 'rejected')),
  ADD COLUMN IF NOT EXISTS location_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pipeline_audit JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 1. Incident duplicate candidates
CREATE TABLE IF NOT EXISTS public.incident_duplicate_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  candidate_incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  match_confidence NUMERIC(4, 3) NOT NULL CHECK (match_confidence >= 0 AND match_confidence <= 1),
  matching_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  explanation TEXT NOT NULL,
  decision TEXT NOT NULL DEFAULT 'pending' CHECK (decision IN ('pending', 'confirmed_duplicate', 'rejected_duplicate', 'kept_separate')),
  operator_id TEXT,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_duplicate_pair UNIQUE (incident_id, candidate_incident_id),
  CONSTRAINT chk_distinct_duplicate_pair CHECK (incident_id <> candidate_incident_id)
);

-- 2. Incident location verifications
CREATE TABLE IF NOT EXISTS public.incident_location_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  extracted_location TEXT,
  suggested_latitude NUMERIC,
  suggested_longitude NUMERIC,
  verified_latitude NUMERIC,
  verified_longitude NUMERIC,
  status TEXT NOT NULL DEFAULT 'unverified' CHECK (status IN ('unverified', 'suggested', 'verified', 'rejected')),
  location_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  geocoding_provider TEXT,
  operator_decision TEXT,
  operator_id TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Resource recommendations (suggestions only; never auto-dispatched)
CREATE TABLE IF NOT EXISTS public.resource_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  resource_name TEXT NOT NULL,
  reason TEXT NOT NULL,
  required_quantity INTEGER CHECK (required_quantity IS NULL OR required_quantity >= 1),
  availability_status TEXT NOT NULL DEFAULT 'Availability unknown',
  confidence NUMERIC(4, 3) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  missing_info JSONB NOT NULL DEFAULT '[]'::jsonb,
  operator_id TEXT,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Multi-agent AI processing logs
CREATE TABLE IF NOT EXISTS public.ai_processing_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID REFERENCES public.incidents(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (stage IN ('extractor', 'prioritizer', 'deduper', 'planner', 'auditor')),
  prompt_version TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('completed', 'failed', 'skipped')),
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_dup_candidates_incident_id ON public.incident_duplicate_candidates (incident_id);
CREATE INDEX IF NOT EXISTS idx_dup_candidates_decision ON public.incident_duplicate_candidates (decision);
CREATE INDEX IF NOT EXISTS idx_loc_verif_incident_id ON public.incident_location_verifications (incident_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_resource_recs_incident_id ON public.resource_recommendations (incident_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_incident_id ON public.ai_processing_logs (incident_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.incident_duplicate_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_location_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_processing_logs ENABLE ROW LEVEL SECURITY;

-- Revoke direct Data API privileges from anon and authenticated
REVOKE ALL ON TABLE public.incident_duplicate_candidates FROM anon, authenticated;
REVOKE ALL ON TABLE public.incident_location_verifications FROM anon, authenticated;
REVOKE ALL ON TABLE public.resource_recommendations FROM anon, authenticated;
REVOKE ALL ON TABLE public.ai_processing_logs FROM anon, authenticated;

-- Restrictive deny-all policies for anon and authenticated
DROP POLICY IF EXISTS deny_anon_dup_candidates ON public.incident_duplicate_candidates;
CREATE POLICY deny_anon_dup_candidates ON public.incident_duplicate_candidates FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS deny_auth_dup_candidates ON public.incident_duplicate_candidates;
CREATE POLICY deny_auth_dup_candidates ON public.incident_duplicate_candidates FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS deny_anon_loc_verif ON public.incident_location_verifications;
CREATE POLICY deny_anon_loc_verif ON public.incident_location_verifications FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS deny_auth_loc_verif ON public.incident_location_verifications;
CREATE POLICY deny_auth_loc_verif ON public.incident_location_verifications FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS deny_anon_resource_recs ON public.resource_recommendations;
CREATE POLICY deny_anon_resource_recs ON public.resource_recommendations FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS deny_auth_resource_recs ON public.resource_recommendations;
CREATE POLICY deny_auth_resource_recs ON public.resource_recommendations FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS deny_anon_ai_logs ON public.ai_processing_logs;
CREATE POLICY deny_anon_ai_logs ON public.ai_processing_logs FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS deny_auth_ai_logs ON public.ai_processing_logs;
CREATE POLICY deny_auth_ai_logs ON public.ai_processing_logs FOR ALL TO authenticated USING (false) WITH CHECK (false);
