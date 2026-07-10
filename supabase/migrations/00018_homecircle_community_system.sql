-- =============================================================================
-- HomeCircle — Migration 00018: Community Management System
-- Renames mohalla → community, adds CMS tables, roles, and helpers
-- =============================================================================

-- ── Extend member_role with owner ─────────────────────────────────────────────
ALTER TYPE member_role ADD VALUE IF NOT EXISTS 'owner';

DO $$ BEGIN CREATE TYPE community_visibility AS ENUM ('private', 'public_discoverable'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE invite_type AS ENUM ('link', 'qr', 'email'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE join_request_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE join_request_type AS ENUM ('join', 'switch'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── Rename core tables (idempotent) ───────────────────────────────────────────
DO $$ BEGIN
  IF to_regclass('public.mohallas') IS NOT NULL AND to_regclass('public.communities') IS NULL THEN
    ALTER TABLE public.mohallas RENAME TO communities;
  END IF;
  IF to_regclass('public.mohalla_members') IS NOT NULL AND to_regclass('public.community_members') IS NULL THEN
    ALTER TABLE public.mohalla_members RENAME TO community_members;
  END IF;
END $$;

-- Rename constraints/indexes referencing mohalla (best-effort)
ALTER INDEX IF EXISTS idx_mohallas_city_state RENAME TO idx_communities_city_state;
ALTER INDEX IF EXISTS idx_mohallas_slug RENAME TO idx_communities_slug;
ALTER INDEX IF EXISTS idx_mohallas_location RENAME TO idx_communities_location;
ALTER INDEX IF EXISTS idx_mohallas_active RENAME TO idx_communities_active;
ALTER INDEX IF EXISTS idx_mohalla_members_mohalla_status RENAME TO idx_community_members_community_status;
ALTER INDEX IF EXISTS idx_mohalla_members_role RENAME TO idx_community_members_role;

-- ── communities: new columns ──────────────────────────────────────────────────
-- member_count already exists from mohallas; do NOT rename it onto itself.
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'community_members' AND column_name = 'mohalla_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'community_members' AND column_name = 'community_id'
  ) THEN
    ALTER TABLE public.community_members RENAME COLUMN mohalla_id TO community_id;
  END IF;
END $$;

ALTER TABLE public.communities
  ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS visibility community_visibility NOT NULL DEFAULT 'private',
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS invite_code TEXT,
  ADD COLUMN IF NOT EXISTS rules TEXT,
  ADD COLUMN IF NOT EXISTS requires_pin_verification BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS requires_geo_verification BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS geo_radius_meters INTEGER DEFAULT 500 CHECK (geo_radius_meters > 0);

DO $$ BEGIN
  ALTER TABLE public.communities ADD CONSTRAINT communities_invite_code_key UNIQUE (invite_code);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Generate invite codes for existing communities
UPDATE public.communities
SET invite_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
WHERE invite_code IS NULL;

ALTER TABLE public.communities ALTER COLUMN invite_code SET NOT NULL;

-- ── Rename mohalla_id → community_id on all tables (idempotent) ───────────────
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles','posts','media','marketplace_items','events','alerts','polls',
    'jobs','services','businesses','chat_rooms','reports','moderation_queue','audit_logs'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'mohalla_id'
    ) AND NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'community_id'
    ) THEN
      EXECUTE format('ALTER TABLE public.%I RENAME COLUMN mohalla_id TO community_id', tbl);
    END IF;
  END LOOP;
END $$;

-- Rename profile index
ALTER INDEX IF EXISTS idx_profiles_mohalla_id RENAME TO idx_profiles_community_id;
ALTER INDEX IF EXISTS idx_profiles_verified RENAME TO idx_profiles_community_verified;

-- ── community_settings (1:1 with community) ───────────────────────────────────
CREATE TABLE IF NOT EXISTS public.community_settings (
  community_id                UUID PRIMARY KEY REFERENCES public.communities (id) ON DELETE CASCADE,
  allow_member_invites        BOOLEAN NOT NULL DEFAULT TRUE,
  require_admin_approval      BOOLEAN NOT NULL DEFAULT TRUE,
  allow_marketplace           BOOLEAN NOT NULL DEFAULT TRUE,
  allow_events                BOOLEAN NOT NULL DEFAULT TRUE,
  allow_polls                 BOOLEAN NOT NULL DEFAULT TRUE,
  allow_chat                  BOOLEAN NOT NULL DEFAULT TRUE,
  max_members                 INTEGER CHECK (max_members IS NULL OR max_members > 0),
  welcome_message             TEXT,
  notification_defaults       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ── community_invites ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.community_invites (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id    UUID NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
  created_by      UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  invite_code     TEXT NOT NULL UNIQUE,
  invite_type     invite_type NOT NULL DEFAULT 'link',
  label           TEXT,
  max_uses        INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  use_count       INTEGER NOT NULL DEFAULT 0 CHECK (use_count >= 0),
  expires_at      TIMESTAMPTZ,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ── community_requests (join / switch workflow) ───────────────────────────────
CREATE TABLE IF NOT EXISTS public.community_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id    UUID NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  request_type    join_request_type NOT NULL DEFAULT 'join',
  status          join_request_status NOT NULL DEFAULT 'pending',
  message         TEXT CHECK (message IS NULL OR char_length(message) <= 500),
  pincode_entered TEXT,
  reviewed_by     UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at     TIMESTAMPTZ,
  review_notes    TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT community_requests_user_community_pending UNIQUE (community_id, user_id, request_type)
    DEFERRABLE INITIALLY DEFERRED
);

-- ── community_announcements ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.community_announcements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id    UUID NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
  author_id       UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  body            TEXT NOT NULL CHECK (char_length(body) BETWEEN 10 AND 5000),
  is_pinned       BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ── Indexes ─────────────────────────────────────────────────────────────────────
CREATE INDEX idx_communities_visibility ON public.communities (visibility, is_active)
  WHERE is_active = TRUE;
CREATE INDEX idx_communities_verified ON public.communities (is_verified, city, state)
  WHERE is_verified = TRUE;
CREATE INDEX idx_communities_invite_code ON public.communities (invite_code);
CREATE INDEX idx_communities_name_trgm ON public.communities USING gin (name gin_trgm_ops);
CREATE INDEX idx_communities_pincode ON public.communities (pincode, city);

CREATE INDEX idx_community_invites_community ON public.community_invites (community_id, is_active);
CREATE INDEX idx_community_invites_code ON public.community_invites (invite_code) WHERE is_active = TRUE;

CREATE INDEX idx_community_requests_pending ON public.community_requests (community_id, status, created_at DESC)
  WHERE status = 'pending';
CREATE INDEX idx_community_requests_user ON public.community_requests (user_id, status);

CREATE INDEX idx_community_announcements ON public.community_announcements (community_id, created_at DESC);

-- ── Security-definer helpers (avoid recursive RLS) ────────────────────────────
CREATE OR REPLACE FUNCTION public.get_auth_community_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT community_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_community_member(p_community_id UUID DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.community_members cm
    WHERE cm.user_id = auth.uid()
      AND cm.status = 'active'
      AND (p_community_id IS NULL OR cm.community_id = p_community_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_community_role(p_community_id UUID DEFAULT NULL)
RETURNS member_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT cm.role
      FROM public.community_members cm
      WHERE cm.user_id = auth.uid()
        AND cm.status = 'active'
        AND (p_community_id IS NULL OR cm.community_id = p_community_id)
      LIMIT 1
    ),
    'guest'::member_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_community_owner(p_community_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_community_role(p_community_id) = 'owner';
$$;

CREATE OR REPLACE FUNCTION public.is_community_admin(p_community_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_community_role(p_community_id) IN ('owner', 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_community_moderator(p_community_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_community_role(p_community_id) IN ('owner', 'admin', 'moderator');
$$;

CREATE OR REPLACE FUNCTION public.is_approved_member(p_community_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_community_member(p_community_id)
    AND public.get_community_role(p_community_id) IN ('owner', 'admin', 'moderator', 'member', 'resident');
$$;

-- Zero-arg overload used by RLS policies (auth user's community)
CREATE OR REPLACE FUNCTION public.is_approved_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_approved_member(public.get_auth_community_id());
$$;

-- Backward-compat aliases
CREATE OR REPLACE FUNCTION public.get_user_mohalla_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.get_auth_community_id(); $$;

CREATE OR REPLACE FUNCTION public.has_mohalla()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.get_auth_community_id() IS NOT NULL; $$;

-- ── Auto-assign community_id on insert ────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_community_id_from_auth()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
BEGIN
  v_community_id := public.get_auth_community_id();

  IF v_community_id IS NULL THEN
    RAISE EXCEPTION 'User must belong to an approved community';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.community_id IS NULL THEN
      NEW.community_id := v_community_id;
    ELSIF NEW.community_id IS DISTINCT FROM v_community_id THEN
      RAISE EXCEPTION 'Cannot create content outside your community';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Apply auto community_id triggers
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'posts', 'marketplace_items', 'events', 'alerts', 'polls',
    'jobs', 'services', 'businesses', 'chat_rooms', 'reports', 'media'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_community_id ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_community_id BEFORE INSERT ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_community_id_from_auth()',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ── Create community with owner ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_community(
  p_name TEXT,
  p_city TEXT,
  p_state TEXT,
  p_pincode TEXT,
  p_description TEXT DEFAULT NULL,
  p_visibility community_visibility DEFAULT 'private',
  p_rules TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
  v_slug TEXT;
  v_invite_code TEXT;
  v_display_name TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Ensure profile exists (users who signed up before migrations)
  SELECT COALESCE(
    NULLIF(trim(raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(raw_user_meta_data ->> 'name'), ''),
    NULLIF(trim(split_part(COALESCE(email, ''), '@', 1)), ''),
    'Neighbor'
  )
  INTO v_display_name
  FROM auth.users
  WHERE id = auth.uid();

  INSERT INTO public.profiles (id, display_name, email, community_id, verification_status)
  SELECT
    auth.uid(),
    COALESCE(v_display_name, 'Neighbor'),
    u.email,
    NULL,
    CASE
      WHEN u.email_confirmed_at IS NOT NULL OR u.phone_confirmed_at IS NOT NULL
        THEN 'verified'::verification_status
      ELSE 'unverified'::verification_status
    END
  FROM auth.users u
  WHERE u.id = auth.uid()
  ON CONFLICT (id) DO NOTHING;

  v_slug := public.slugify(p_name || '-' || p_pincode);
  IF EXISTS (SELECT 1 FROM public.communities WHERE slug = v_slug) THEN
    v_slug := v_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  END IF;

  v_invite_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  INSERT INTO public.communities (
    name, slug, description, city, state, pincode,
    visibility, rules, invite_code, owner_id, is_active
  ) VALUES (
    p_name, v_slug, p_description, p_city, p_state, p_pincode,
    p_visibility, p_rules, v_invite_code, auth.uid(), TRUE
  )
  RETURNING id INTO v_community_id;

  INSERT INTO public.community_settings (community_id)
  VALUES (v_community_id)
  ON CONFLICT (community_id) DO NOTHING;

  UPDATE public.profiles
  SET community_id = v_community_id, updated_at = timezone('utc', now())
  WHERE id = auth.uid();

  INSERT INTO public.community_members (community_id, user_id, role, status, joined_at)
  VALUES (v_community_id, auth.uid(), 'owner', 'active', timezone('utc', now()))
  ON CONFLICT (user_id) DO UPDATE
    SET community_id = EXCLUDED.community_id,
        role = 'owner',
        status = 'active',
        joined_at = timezone('utc', now()),
        updated_at = timezone('utc', now());

  RETURN v_community_id;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'A community with this name already exists in that city/PIN. Try a different name.';
END;
$$;

-- ── Request to join community ─────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.request_join_community(
  p_community_id UUID,
  p_message TEXT DEFAULT NULL,
  p_pincode TEXT DEFAULT NULL,
  p_request_type join_request_type DEFAULT 'join'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request_id UUID;
  v_community RECORD;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO v_community FROM public.communities
  WHERE id = p_community_id AND is_active = TRUE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Community not found'; END IF;

  IF v_community.requires_pin_verification AND p_pincode IS DISTINCT FROM v_community.pincode THEN
    RAISE EXCEPTION 'PIN code verification failed';
  END IF;

  -- Prefer update of existing pending row. Unique index is partial
  -- (WHERE status = 'pending'), so plain ON CONFLICT (...) is invalid.
  UPDATE public.community_requests
  SET message = p_message,
      pincode_entered = p_pincode,
      updated_at = timezone('utc', now())
  WHERE community_id = p_community_id
    AND user_id = auth.uid()
    AND request_type = p_request_type
    AND status = 'pending'
  RETURNING id INTO v_request_id;

  IF v_request_id IS NOT NULL THEN
    RETURN v_request_id;
  END IF;

  INSERT INTO public.community_requests (
    community_id, user_id, request_type, status, message, pincode_entered
  ) VALUES (
    p_community_id, auth.uid(), p_request_type, 'pending', p_message, p_pincode
  )
  RETURNING id INTO v_request_id;

  RETURN v_request_id;
END;
$$;

-- ── Approve join request ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.approve_community_request(
  p_request_id UUID,
  p_role member_role DEFAULT 'member'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request RECORD;
BEGIN
  SELECT * INTO v_request FROM public.community_requests WHERE id = p_request_id;

  IF NOT FOUND OR v_request.status <> 'pending' THEN
    RAISE EXCEPTION 'Invalid request';
  END IF;

  IF NOT public.is_community_admin(v_request.community_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.community_requests
  SET status = 'approved', reviewed_by = auth.uid(), reviewed_at = timezone('utc', now()),
      updated_at = timezone('utc', now())
  WHERE id = p_request_id;

  UPDATE public.profiles
  SET community_id = v_request.community_id, updated_at = timezone('utc', now())
  WHERE id = v_request.user_id;

  INSERT INTO public.community_members (community_id, user_id, role, status, joined_at)
  VALUES (v_request.community_id, v_request.user_id, p_role, 'active', timezone('utc', now()))
  ON CONFLICT (user_id) DO UPDATE
    SET community_id = EXCLUDED.community_id,
        role = EXCLUDED.role,
        status = 'active',
        joined_at = timezone('utc', now()),
        updated_at = timezone('utc', now());
END;
$$;

-- ── Reject join request ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.reject_community_request(
  p_request_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
BEGIN
  SELECT community_id INTO v_community_id FROM public.community_requests WHERE id = p_request_id;

  IF NOT public.is_community_admin(v_community_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.community_requests
  SET status = 'rejected', reviewed_by = auth.uid(), reviewed_at = timezone('utc', now()),
      review_notes = p_notes, updated_at = timezone('utc', now())
  WHERE id = p_request_id AND status = 'pending';
END;
$$;

-- ── Leave community ───────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.leave_community()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
  v_role member_role;
BEGIN
  v_community_id := public.get_auth_community_id();
  v_role := public.get_community_role(v_community_id);

  IF v_community_id IS NULL THEN RAISE EXCEPTION 'Not in a community'; END IF;
  IF v_role = 'owner' THEN RAISE EXCEPTION 'Owner must transfer ownership before leaving'; END IF;

  UPDATE public.community_members
  SET status = 'suspended', updated_at = timezone('utc', now())
  WHERE user_id = auth.uid() AND community_id = v_community_id;

  UPDATE public.profiles
  SET community_id = NULL, updated_at = timezone('utc', now())
  WHERE id = auth.uid();
END;
$$;

-- ── Update sync trigger for community_members ─────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_sync_mohalla_member()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.community_id IS NULL THEN RETURN NEW; END IF;

  INSERT INTO public.community_members (community_id, user_id, status, role, joined_at)
  VALUES (NEW.community_id, NEW.id, 'pending', 'member', NULL)
  ON CONFLICT (user_id) DO UPDATE
    SET community_id = EXCLUDED.community_id, updated_at = timezone('utc', now());

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_mohalla_onboarding(
  p_user_id UUID, p_mohalla_id UUID,
  p_display_name TEXT DEFAULT NULL, p_address_line TEXT DEFAULT NULL, p_unit_number TEXT DEFAULT NULL
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.request_join_community(p_mohalla_id, NULL, NULL, 'join');
END;
$$;

-- Triggers for new tables
CREATE TRIGGER trg_community_settings_updated_at
  BEFORE UPDATE ON public.community_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_community_invites_updated_at
  BEFORE UPDATE ON public.community_invites
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_community_requests_updated_at
  BEFORE UPDATE ON public.community_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_community_announcements_updated_at
  BEFORE UPDATE ON public.community_announcements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed settings for existing communities
INSERT INTO public.community_settings (community_id)
SELECT id FROM public.communities
ON CONFLICT (community_id) DO NOTHING;

COMMENT ON TABLE public.communities IS 'HomeCircle private communities';
COMMENT ON TABLE public.community_members IS 'Community membership with roles';
COMMENT ON TABLE public.community_invites IS 'Secure invite links and QR codes';
COMMENT ON TABLE public.community_requests IS 'Join and switch community approval workflow';
COMMENT ON TABLE public.community_settings IS 'Per-community configuration';
COMMENT ON TABLE public.community_announcements IS 'Admin announcements for a community';
