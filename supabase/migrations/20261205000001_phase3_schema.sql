-- Bharat Response Phase 3: Supabase PostgreSQL Schema & RLS Policies
-- Repeatable migration for incidents, verification_logs, notifications, and simulation_sessions.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Incidents table (stores citizen reports, AI extraction, priority, verification, and incident status)
CREATE TABLE IF NOT EXISTS public.incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT UNIQUE,
  original_message TEXT NOT NULL,
  detected_language TEXT NOT NULL DEFAULT 'Unknown',
  language_confidence NUMERIC(4, 3) NOT NULL DEFAULT 0 CHECK (language_confidence >= 0 AND language_confidence <= 1),
  incident_type TEXT,
  location_name TEXT,
  latitude NUMERIC,
  longitude NUMERIC,
  people_affected INTEGER CHECK (people_affected IS NULL OR people_affected >= 0),
  people_injured INTEGER CHECK (people_injured IS NULL OR people_injured >= 0),
  people_trapped INTEGER CHECK (people_trapped IS NULL OR people_trapped >= 0),
  resources_needed JSONB NOT NULL DEFAULT '[]'::jsonb,
  urgency TEXT NOT NULL DEFAULT 'unknown' CHECK (urgency IN ('immediate', 'high', 'moderate', 'low', 'unknown')),
  priority TEXT NOT NULL DEFAULT 'low' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
  priority_reason TEXT,
  ai_confidence NUMERIC(4, 3) NOT NULL DEFAULT 0 CHECK (ai_confidence >= 0 AND ai_confidence <= 1),
  verification_status TEXT NOT NULL DEFAULT 'awaiting_verification' CHECK (verification_status IN ('awaiting_verification', 'verified', 'rejected')),
  verification_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  incident_status TEXT NOT NULL DEFAULT 'active' CHECK (incident_status IN ('active', 'in_progress', 'resolved')),
  processing_status TEXT NOT NULL DEFAULT 'pending' CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed', 'unavailable')),
  processing_error TEXT,
  is_simulated BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Verification logs table (immutable audit trail for report actions)
CREATE TABLE IF NOT EXISTS public.verification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('created', 'confirmed', 'edited', 'rejected', 'simulated', 'ai_analyzed')),
  operator_id TEXT NOT NULL DEFAULT 'OP-01',
  previous_data JSONB,
  updated_data JSONB,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT UNIQUE,
  incident_id UUID REFERENCES public.incidents(id) ON DELETE SET NULL,
  related_external_id TEXT,
  related_type TEXT CHECK (related_type IS NULL OR related_type IN ('report', 'incident')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('critical', 'warning', 'info')),
  is_read BOOLEAN NOT NULL DEFAULT false,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Simulation sessions table
CREATE TABLE IF NOT EXISTS public.simulation_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'paused', 'completed', 'reset')),
  events_generated INTEGER NOT NULL DEFAULT 0 CHECK (events_generated >= 0),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Updated_at trigger for incidents
CREATE OR REPLACE FUNCTION public.set_incidents_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_incidents_updated_at ON public.incidents;
CREATE TRIGGER trg_incidents_updated_at
  BEFORE UPDATE ON public.incidents
  FOR EACH ROW
  EXECUTE FUNCTION public.set_incidents_updated_at();

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_incidents_created_at ON public.incidents (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_verification_status ON public.incidents (verification_status);
CREATE INDEX IF NOT EXISTS idx_incidents_priority ON public.incidents (priority);
CREATE INDEX IF NOT EXISTS idx_verification_logs_incident_id ON public.verification_logs (incident_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications (is_read) WHERE is_read = false;

-- Row-Level Security (RLS) on every application table
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.simulation_sessions ENABLE ROW LEVEL SECURITY;

-- Revoke direct Data API privileges from anon and authenticated roles
REVOKE ALL ON TABLE public.incidents FROM anon, authenticated;
REVOKE ALL ON TABLE public.verification_logs FROM anon, authenticated;
REVOKE ALL ON TABLE public.notifications FROM anon, authenticated;
REVOKE ALL ON TABLE public.simulation_sessions FROM anon, authenticated;

-- Explicit restrictive deny-all policies for anon and authenticated roles
-- Server-side operations use SUPABASE_SECRET_KEY (service role) via validated Next.js API routes.
DROP POLICY IF EXISTS deny_anon_incidents ON public.incidents;
CREATE POLICY deny_anon_incidents ON public.incidents FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS deny_auth_incidents ON public.incidents;
CREATE POLICY deny_auth_incidents ON public.incidents FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS deny_anon_verification_logs ON public.verification_logs;
CREATE POLICY deny_anon_verification_logs ON public.verification_logs FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS deny_auth_verification_logs ON public.verification_logs;
CREATE POLICY deny_auth_verification_logs ON public.verification_logs FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS deny_anon_notifications ON public.notifications;
CREATE POLICY deny_anon_notifications ON public.notifications FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS deny_auth_notifications ON public.notifications;
CREATE POLICY deny_auth_notifications ON public.notifications FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS deny_anon_simulation_sessions ON public.simulation_sessions;
CREATE POLICY deny_anon_simulation_sessions ON public.simulation_sessions FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS deny_auth_simulation_sessions ON public.simulation_sessions;
CREATE POLICY deny_auth_simulation_sessions ON public.simulation_sessions FOR ALL TO authenticated USING (false) WITH CHECK (false);
