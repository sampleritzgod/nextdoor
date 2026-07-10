-- =============================================================================
-- Mohalla Connect — Migration 00003: Core — Mohallas, Profiles, Members
-- =============================================================================

CREATE TABLE public.mohallas (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  slug            CITEXT NOT NULL,
  description     TEXT,
  city            TEXT NOT NULL,
  state           TEXT NOT NULL,
  pincode         TEXT NOT NULL CHECK (pincode ~ '^\d{6}$'),
  latitude        NUMERIC(10, 7),
  longitude       NUMERIC(10, 7),
  boundary        JSONB,
  member_count    INTEGER NOT NULL DEFAULT 0 CHECK (member_count >= 0),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  settings        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT mohallas_slug_unique UNIQUE (slug),
  CONSTRAINT mohallas_name_city_unique UNIQUE (name, city, pincode),
  CONSTRAINT mohallas_coords_check CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
  )
);

CREATE TABLE public.profiles (
  id                    UUID PRIMARY KEY,
  mohalla_id            UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE RESTRICT,
  display_name          TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 80),
  avatar_url            TEXT,
  bio                   TEXT CHECK (char_length(bio) <= 500),
  phone                 TEXT,
  email                 CITEXT,
  address_line          TEXT,
  unit_number           TEXT,
  is_verified           BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status   verification_status NOT NULL DEFAULT 'unverified',
  privacy_settings      JSONB NOT NULL DEFAULT '{"show_phone": false, "show_email": false}'::jsonb,
  last_seen_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT profiles_email_format CHECK (
    email IS NULL OR email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
  )
);

-- Supabase: link profiles to auth.users when auth schema exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.schemata WHERE schema_name = 'auth'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_auth_user_fk
      FOREIGN KEY (id) REFERENCES auth.users (id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE TABLE public.mohalla_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id  UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  role        member_role NOT NULL DEFAULT 'member',
  status      member_status NOT NULL DEFAULT 'pending',
  joined_at   TIMESTAMPTZ,
  invited_by  UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  -- Each user belongs to exactly one mohalla
  CONSTRAINT mohalla_members_user_unique UNIQUE (user_id),
  CONSTRAINT mohalla_members_mohalla_user_unique UNIQUE (mohalla_id, user_id)
);

-- Indexes
CREATE INDEX idx_mohallas_city_state ON public.mohallas (city, state) WHERE is_active = TRUE;
CREATE INDEX idx_mohallas_slug ON public.mohallas (slug);
CREATE INDEX idx_mohallas_location ON public.mohallas (latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
CREATE INDEX idx_mohallas_active ON public.mohallas (is_active, created_at DESC);

CREATE INDEX idx_profiles_mohalla_id ON public.profiles (mohalla_id);
CREATE INDEX idx_profiles_display_name_trgm ON public.profiles USING gin (display_name gin_trgm_ops);
CREATE INDEX idx_profiles_verified ON public.profiles (mohalla_id, is_verified)
  WHERE is_verified = TRUE;

CREATE INDEX idx_mohalla_members_mohalla_status ON public.mohalla_members (mohalla_id, status);
CREATE INDEX idx_mohalla_members_role ON public.mohalla_members (mohalla_id, role)
  WHERE status = 'active';

-- Triggers
CREATE TRIGGER trg_mohallas_updated_at
  BEFORE UPDATE ON public.mohallas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_profiles_single_mohalla
  BEFORE INSERT OR UPDATE OF mohalla_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_mohalla_membership();

CREATE TRIGGER trg_mohalla_members_updated_at
  BEFORE UPDATE ON public.mohalla_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_mohalla_members_sync
  BEFORE INSERT OR UPDATE ON public.mohalla_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_mohalla_membership();

COMMENT ON TABLE public.mohallas IS 'Geographic neighborhood communities';
COMMENT ON TABLE public.profiles IS 'User profiles — each user belongs to exactly one mohalla';
COMMENT ON TABLE public.mohalla_members IS 'Membership records with role and status';
