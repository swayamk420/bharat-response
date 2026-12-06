-- Bharat Response Phase 5: Operator Operations Schema Extensions
-- Additive, repeatable migration preserving all existing tables and records.

-- 1. Support 'needs_more_info' in incidents.verification_status
ALTER TABLE public.incidents
  DROP CONSTRAINT IF EXISTS incidents_verification_status_check;

ALTER TABLE public.incidents
  ADD CONSTRAINT incidents_verification_status_check
    CHECK (verification_status IN ('awaiting_verification', 'verified', 'rejected', 'needs_more_info'));

-- 2. Extend verification_logs.action for Phase 5 audit events
ALTER TABLE public.verification_logs
  DROP CONSTRAINT IF EXISTS verification_logs_action_check;

ALTER TABLE public.verification_logs
  ADD CONSTRAINT verification_logs_action_check
    CHECK (
      action IN (
        'created',
        'confirmed',
        'edited',
        'rejected',
        'requested_info',
        'duplicate_decided',
        'resource_decided',
        'priority_changed',
        'simulated',
        'ai_analyzed',
        'auth_login'
      )
    );

-- 3. Support 'under_review' ("Keep under review") in incident_duplicate_candidates.decision
ALTER TABLE public.incident_duplicate_candidates
  DROP CONSTRAINT IF EXISTS incident_duplicate_candidates_decision_check;

ALTER TABLE public.incident_duplicate_candidates
  ADD CONSTRAINT incident_duplicate_candidates_decision_check
    CHECK (decision IN ('pending', 'under_review', 'confirmed_duplicate', 'rejected_duplicate', 'kept_separate'));

-- 4. Support operator edits/notes on resource recommendations
ALTER TABLE public.resource_recommendations
  ADD COLUMN IF NOT EXISTS operator_note TEXT;

-- 5. Indexes for Audit Logs & AI Pipeline views
CREATE INDEX IF NOT EXISTS idx_verification_logs_action_created
  ON public.verification_logs (action, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_logs_stage_created
  ON public.ai_processing_logs (stage, created_at DESC);
