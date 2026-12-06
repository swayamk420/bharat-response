-- Bharat Response Phase 4: Unified Backend & Data Synchronization Hardening
-- Additive, repeatable migration preserving all existing tables, columns, and records.

-- 1. Ensure coordinates are always paired (both NULL or both NOT NULL) and original_message is non-empty
ALTER TABLE public.incidents
  DROP CONSTRAINT IF EXISTS chk_incidents_coords_paired,
  DROP CONSTRAINT IF EXISTS chk_incidents_nonempty_message;

ALTER TABLE public.incidents
  ADD CONSTRAINT chk_incidents_coords_paired
    CHECK (
      (latitude IS NULL AND longitude IS NULL)
      OR (latitude IS NOT NULL AND longitude IS NOT NULL)
    ),
  ADD CONSTRAINT chk_incidents_nonempty_message
    CHECK (length(btrim(original_message)) > 0);

-- 2. Synchronization & lookup indexes for unified incident queries and idempotency
CREATE INDEX IF NOT EXISTS idx_incidents_location_verification_status
  ON public.incidents (location_verification_status);

CREATE INDEX IF NOT EXISTS idx_incidents_status_updated
  ON public.incidents (incident_status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_incidents_external_id
  ON public.incidents (external_id)
  WHERE external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_related_external_id
  ON public.notifications (related_external_id)
  WHERE related_external_id IS NOT NULL;
