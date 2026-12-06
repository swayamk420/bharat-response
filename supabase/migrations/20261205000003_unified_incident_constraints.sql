-- Unified Incident Constraints: enforce valid latitude/longitude bounds at DB level
ALTER TABLE public.incidents
  DROP CONSTRAINT IF EXISTS chk_incidents_latitude_range,
  DROP CONSTRAINT IF EXISTS chk_incidents_longitude_range;

ALTER TABLE public.incidents
  ADD CONSTRAINT chk_incidents_latitude_range
    CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  ADD CONSTRAINT chk_incidents_longitude_range
    CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180));
