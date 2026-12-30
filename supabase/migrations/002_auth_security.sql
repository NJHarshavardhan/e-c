-- 002_auth_security.sql
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'deleted')),
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'customer'
    CHECK (role IN ('super_admin', 'org_owner', 'org_manager', 'org_staff', 'customer'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower
  ON public.users (lower(username)) WHERE username IS NOT NULL;

ALTER TABLE public.otps
  ADD COLUMN IF NOT EXISTS attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_attempts INT NOT NULL DEFAULT 5;

ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS impersonator_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS impersonation_reason TEXT,
  ADD COLUMN IF NOT EXISTS ip_address TEXT,
  ADD COLUMN IF NOT EXISTS user_agent TEXT;

CREATE INDEX IF NOT EXISTS idx_sessions_impersonator ON public.sessions (impersonator_id)
  WHERE impersonator_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (key, window_start)
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_key_window ON public.rate_limits (key, window_start DESC);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window_start ON public.rate_limits (window_start);

DROP TRIGGER IF EXISTS rate_limits_set_updated_at ON public.rate_limits;
CREATE TRIGGER rate_limits_set_updated_at
  BEFORE UPDATE ON public.rate_limits FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
