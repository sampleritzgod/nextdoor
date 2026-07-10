-- =============================================================================
-- Mohalla Connect — Migration 00016: Authentication & Authorization
-- =============================================================================

-- ── Extend role enum for Resident + Guest ─────────────────────────────────────
ALTER TYPE member_role ADD VALUE IF NOT EXISTS 'resident';
ALTER TYPE member_role ADD VALUE IF NOT EXISTS 'guest';

-- Migrate legacy 'member' rows to 'resident'
UPDATE public.mohalla_members SET role = 'resident' WHERE role = 'member';

ALTER TABLE public.mohalla_members
  ALTER COLUMN role SET DEFAULT 'resident';

-- Allow guest onboarding before mohalla assignment
ALTER TABLE public.profiles
  ALTER COLUMN mohalla_id DROP NOT NULL;

-- ── User sessions (multi-device login tracking) ───────────────────────────────
CREATE TABLE public.user_sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  auth_session_id TEXT,
  device_name     TEXT,
  device_type     TEXT,
  ip_address      INET,
  user_agent      TEXT,
  is_current      BOOLEAN NOT NULL DEFAULT FALSE,
  last_active_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  revoked_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT user_sessions_auth_session_unique UNIQUE (auth_session_id)
);

CREATE INDEX idx_user_sessions_user_active
  ON public.user_sessions (user_id, last_active_at DESC)
  WHERE revoked_at IS NULL;

-- ── Auth helper functions ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_user_mohalla_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT mohalla_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.has_mohalla()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND mohalla_id IS NOT NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS member_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT mm.role
      FROM public.mohalla_members mm
      WHERE mm.user_id = auth.uid()
        AND mm.status = 'active'
    ),
    'guest'::member_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_user_role() = 'admin';
$$;

CREATE OR REPLACE FUNCTION public.is_moderator_or_above()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_user_role() IN ('admin', 'moderator');
$$;

CREATE OR REPLACE FUNCTION public.is_resident_or_above()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_user_role() IN ('admin', 'moderator', 'resident', 'member');
$$;

CREATE OR REPLACE FUNCTION public.is_authenticated()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL;
$$;

-- ── Auto-create profile on signup ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name TEXT;
BEGIN
  v_display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    NULLIF(trim(split_part(COALESCE(NEW.email, ''), '@', 1)), ''),
    'Neighbor'
  );

  INSERT INTO public.profiles (
    id,
    display_name,
    email,
    phone,
    avatar_url,
    mohalla_id,
    verification_status
  ) VALUES (
    NEW.id,
    v_display_name,
    NEW.email,
    NEW.phone,
    NEW.raw_user_meta_data ->> 'avatar_url',
    NULL,
    CASE
      WHEN NEW.email_confirmed_at IS NOT NULL OR NEW.phone_confirmed_at IS NOT NULL
        THEN 'verified'::verification_status
      ELSE 'unverified'::verification_status
    END
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url),
    updated_at = timezone('utc', now());

  RETURN NEW;
END;
$$;

-- Update sync trigger to skip when mohalla_id is null (guest onboarding)
CREATE OR REPLACE FUNCTION public.trg_sync_mohalla_member()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.mohalla_id IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.mohalla_members (mohalla_id, user_id, status, role, joined_at)
  VALUES (NEW.mohalla_id, NEW.id, 'pending', 'resident', NULL)
  ON CONFLICT (user_id) DO UPDATE
    SET mohalla_id = EXCLUDED.mohalla_id,
        updated_at = timezone('utc', now());

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_single_mohalla_membership()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN
  -- mohalla_id may be null during guest onboarding
    NULL;
  ELSIF TG_TABLE_NAME = 'mohalla_members' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = NEW.user_id
        AND p.mohalla_id = NEW.mohalla_id
    ) THEN
      RAISE EXCEPTION 'mohalla_members.mohalla_id must match profiles.mohalla_id';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Attach auth.users trigger when auth schema exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.schemata WHERE schema_name = 'auth'
  ) THEN
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
END $$;

CREATE TRIGGER trg_user_sessions_updated_at
  BEFORE UPDATE ON public.user_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ── Complete mohalla onboarding ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.complete_mohalla_onboarding(
  p_user_id UUID,
  p_mohalla_id UUID,
  p_display_name TEXT DEFAULT NULL,
  p_address_line TEXT DEFAULT NULL,
  p_unit_number TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.mohallas WHERE id = p_mohalla_id AND is_active = TRUE
  ) THEN
    RAISE EXCEPTION 'Invalid mohalla';
  END IF;

  UPDATE public.profiles
  SET
    mohalla_id = p_mohalla_id,
    display_name = COALESCE(p_display_name, display_name),
    address_line = COALESCE(p_address_line, address_line),
    unit_number = COALESCE(p_unit_number, unit_number),
    updated_at = timezone('utc', now())
  WHERE id = p_user_id;

  INSERT INTO public.mohalla_members (mohalla_id, user_id, status, role, joined_at)
  VALUES (p_mohalla_id, p_user_id, 'pending', 'resident', timezone('utc', now()))
  ON CONFLICT (user_id) DO UPDATE
    SET mohalla_id = EXCLUDED.mohalla_id,
        status = 'pending',
        role = 'resident',
        updated_at = timezone('utc', now());
END;
$$;

COMMENT ON TABLE public.user_sessions IS 'Tracks active login sessions across devices';
COMMENT ON FUNCTION public.handle_new_user IS 'Creates a profile row when a new auth.users row is inserted';
COMMENT ON FUNCTION public.complete_mohalla_onboarding IS 'Assigns user to a mohalla after signup';
