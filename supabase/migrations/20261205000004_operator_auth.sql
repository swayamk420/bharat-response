-- Bharat Response Phase 4 (Two-Platform): Operator Roles & Auth Schema
-- Additive, repeatable migration preserving all existing tables and data.

CREATE TABLE IF NOT EXISTS public.operator_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'operator' CHECK (role IN ('operator', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.set_operator_roles_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_operator_roles_updated_at ON public.operator_roles;
CREATE TRIGGER trg_operator_roles_updated_at
  BEFORE UPDATE ON public.operator_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_operator_roles_updated_at();

CREATE INDEX IF NOT EXISTS idx_operator_roles_active ON public.operator_roles (user_id) WHERE is_active = true;

ALTER TABLE public.operator_roles ENABLE ROW LEVEL SECURITY;

-- Revoke all write privileges from anon and authenticated; only service_role can provision/modify roles
REVOKE ALL ON TABLE public.operator_roles FROM anon, authenticated;
GRANT SELECT ON TABLE public.operator_roles TO authenticated;

DROP POLICY IF EXISTS deny_anon_operator_roles ON public.operator_roles;
CREATE POLICY deny_anon_operator_roles
  ON public.operator_roles
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS select_own_operator_role ON public.operator_roles;
CREATE POLICY select_own_operator_role
  ON public.operator_roles
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);
