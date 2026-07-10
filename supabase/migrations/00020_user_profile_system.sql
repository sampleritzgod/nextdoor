-- =============================================================================
-- HomeCircle — Migration 00020: User Profile System
-- =============================================================================

CREATE TYPE profile_visibility AS ENUM ('public', 'community_only', 'private');

-- ── Extend profiles ─────────────────────────────────────────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS cover_url TEXT,
  ADD COLUMN IF NOT EXISTS occupation TEXT CHECK (char_length(occupation) <= 120),
  ADD COLUMN IF NOT EXISTS company TEXT CHECK (char_length(company) <= 120),
  ADD COLUMN IF NOT EXISTS website TEXT CHECK (char_length(website) <= 500),
  ADD COLUMN IF NOT EXISTS skills TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS interests TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS languages TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS emergency_contact JSONB,
  ADD COLUMN IF NOT EXISTS reputation_score INTEGER NOT NULL DEFAULT 0 CHECK (reputation_score >= 0),
  ADD COLUMN IF NOT EXISTS activity_score INTEGER NOT NULL DEFAULT 0 CHECK (activity_score >= 0),
  ADD COLUMN IF NOT EXISTS profile_visibility profile_visibility NOT NULL DEFAULT 'community_only';

ALTER TABLE public.profiles
  ALTER COLUMN bio TYPE TEXT;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_bio_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_bio_check CHECK (bio IS NULL OR char_length(bio) <= 1000);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'last_seen_at'
  ) THEN
    ALTER TABLE public.profiles RENAME COLUMN last_seen_at TO last_active_at;
  END IF;
END $$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

ALTER TABLE public.profiles
  ALTER COLUMN privacy_settings SET DEFAULT '{
    "show_phone": false,
    "show_email": false,
    "show_bio": true,
    "show_occupation": true,
    "show_company": true,
    "show_website": true,
    "show_social_links": true,
    "show_skills": true,
    "show_interests": true,
    "show_languages": true,
    "show_activity": true,
    "show_badges": true,
    "show_reputation": true
  }'::jsonb;

-- ── Profile badges ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profile_badges (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  badge_key   TEXT NOT NULL,
  label       TEXT NOT NULL,
  description TEXT,
  icon        TEXT,
  tier        TEXT NOT NULL DEFAULT 'bronze' CHECK (tier IN ('bronze', 'silver', 'gold', 'platinum')),
  earned_at   TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT profile_badges_user_key_unique UNIQUE (user_id, badge_key)
);

CREATE INDEX IF NOT EXISTS idx_profile_badges_user ON public.profile_badges (user_id, earned_at DESC);

-- ── Storage bucket for profile media ──────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-media',
  'profile-media',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- ── Profile completion helper ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.calculate_profile_completion(p_user_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile RECORD;
  v_score INTEGER := 0;
  v_total INTEGER := 12;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
  IF NOT FOUND THEN RETURN 0; END IF;

  IF v_profile.display_name IS NOT NULL AND char_length(v_profile.display_name) >= 2 THEN v_score := v_score + 1; END IF;
  IF v_profile.avatar_url IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF v_profile.cover_url IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF v_profile.bio IS NOT NULL AND char_length(trim(v_profile.bio)) > 0 THEN v_score := v_score + 1; END IF;
  IF v_profile.occupation IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF v_profile.phone IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF v_profile.email IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF v_profile.address_line IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF array_length(v_profile.skills, 1) > 0 THEN v_score := v_score + 1; END IF;
  IF array_length(v_profile.interests, 1) > 0 THEN v_score := v_score + 1; END IF;
  IF array_length(v_profile.languages, 1) > 0 THEN v_score := v_score + 1; END IF;
  IF v_profile.verification_status = 'verified' THEN v_score := v_score + 1; END IF;

  RETURN round((v_score::numeric / v_total::numeric) * 100);
END;
$$;

-- ── Profile stats ───────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_profile_stats(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
BEGIN
  SELECT community_id INTO v_community_id FROM public.profiles WHERE id = p_user_id;

  IF p_user_id <> auth.uid() THEN
    IF v_community_id IS NULL THEN RETURN NULL; END IF;
    IF NOT public.is_approved_member() THEN RETURN NULL; END IF;
    IF v_community_id <> public.get_auth_community_id() THEN RETURN NULL; END IF;
  END IF;

  RETURN jsonb_build_object(
    'post_count', (
      SELECT count(*)::int FROM public.posts
      WHERE author_id = p_user_id AND deleted_at IS NULL
    ),
    'listing_count', (
      SELECT count(*)::int FROM public.marketplace_items
      WHERE seller_id = p_user_id AND status = 'active'
    ),
    'event_count', (
      SELECT count(*)::int FROM public.events
      WHERE organizer_id = p_user_id AND status IN ('published', 'completed')
    ),
    'badge_count', (
      SELECT count(*)::int FROM public.profile_badges WHERE user_id = p_user_id
    ),
    'reputation_score', (
      SELECT reputation_score FROM public.profiles WHERE id = p_user_id
    ),
    'activity_score', (
      SELECT activity_score FROM public.profiles WHERE id = p_user_id
    ),
    'completion_percent', public.calculate_profile_completion(p_user_id)
  );
END;
$$;

-- ── Filtered profile for viewer ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_profile_for_viewer(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile RECORD;
  v_membership RECORD;
  v_viewer_community UUID;
  v_is_owner BOOLEAN;
  v_can_view BOOLEAN;
  v_privacy JSONB;
  v_result JSONB;
BEGIN
  v_is_owner := p_user_id = auth.uid();
  v_viewer_community := public.get_auth_community_id();

  SELECT p.*, cm.role AS member_role, cm.joined_at
  INTO v_profile
  FROM public.profiles p
  LEFT JOIN public.community_members cm ON cm.user_id = p.id AND cm.status = 'active'
  WHERE p.id = p_user_id;

  IF NOT FOUND THEN RETURN NULL; END IF;

  IF v_is_owner THEN
    v_can_view := TRUE;
  ELSIF v_profile.profile_visibility = 'private' THEN
    v_can_view := FALSE;
  ELSIF v_profile.profile_visibility = 'public' THEN
    v_can_view := auth.uid() IS NOT NULL;
  ELSE
    v_can_view := v_viewer_community IS NOT NULL
      AND v_profile.community_id = v_viewer_community
      AND public.is_approved_member();
  END IF;

  IF NOT v_can_view THEN RETURN NULL; END IF;

  v_privacy := COALESCE(v_profile.privacy_settings, '{}'::jsonb);

  v_result := jsonb_build_object(
    'id', v_profile.id,
    'display_name', v_profile.display_name,
    'avatar_url', v_profile.avatar_url,
    'cover_url', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_cover')::boolean, TRUE) THEN v_profile.cover_url ELSE NULL END,
    'bio', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_bio')::boolean, TRUE) THEN v_profile.bio ELSE NULL END,
    'occupation', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_occupation')::boolean, TRUE) THEN v_profile.occupation ELSE NULL END,
    'company', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_company')::boolean, TRUE) THEN v_profile.company ELSE NULL END,
    'website', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_website')::boolean, TRUE) THEN v_profile.website ELSE NULL END,
    'skills', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_skills')::boolean, TRUE) THEN to_jsonb(v_profile.skills) ELSE '[]'::jsonb END,
    'interests', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_interests')::boolean, TRUE) THEN to_jsonb(v_profile.interests) ELSE '[]'::jsonb END,
    'languages', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_languages')::boolean, TRUE) THEN to_jsonb(v_profile.languages) ELSE '[]'::jsonb END,
    'social_links', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_social_links')::boolean, TRUE) THEN v_profile.social_links ELSE '{}'::jsonb END,
    'phone', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_phone')::boolean, FALSE) THEN v_profile.phone ELSE NULL END,
    'email', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_email')::boolean, FALSE) THEN v_profile.email ELSE NULL END,
    'is_verified', v_profile.is_verified,
    'verification_status', v_profile.verification_status,
    'reputation_score', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_reputation')::boolean, TRUE) THEN v_profile.reputation_score ELSE NULL END,
    'activity_score', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_activity')::boolean, TRUE) THEN v_profile.activity_score ELSE NULL END,
    'profile_visibility', v_profile.profile_visibility,
    'community_id', v_profile.community_id,
    'member_role', v_profile.member_role,
    'joined_at', v_profile.joined_at,
    'last_active_at', v_profile.last_active_at,
    'created_at', v_profile.created_at,
    'is_owner_view', v_is_owner,
    'completion_percent', CASE WHEN v_is_owner THEN public.calculate_profile_completion(p_user_id) ELSE NULL END,
    'emergency_contact', CASE WHEN v_is_owner THEN v_profile.emergency_contact ELSE NULL END,
    'privacy_settings', CASE WHEN v_is_owner THEN v_profile.privacy_settings ELSE NULL END
  );

  RETURN v_result;
END;
$$;

-- ── Request profile verification ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.request_profile_verification()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET verification_status = 'pending', updated_at = timezone('utc', now())
  WHERE id = auth.uid()
    AND verification_status IN ('unverified', 'rejected');
END;
$$;

-- ── Touch last active ───────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.touch_last_active()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET last_active_at = timezone('utc', now())
  WHERE id = auth.uid();
END;
$$;

-- ── RLS: profile badges ───────────────────────────────────────────────────────
ALTER TABLE public.profile_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY profile_badges_select ON public.profile_badges
  FOR SELECT USING (
    user_id = auth.uid()
    OR (
      public.is_approved_member()
      AND user_id IN (
        SELECT id FROM public.profiles
        WHERE community_id = public.get_auth_community_id()
      )
    )
  );

CREATE POLICY profile_badges_insert_own ON public.profile_badges
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- ── Storage policies ────────────────────────────────────────────────────────────
CREATE POLICY profile_media_select ON storage.objects
  FOR SELECT USING (bucket_id = 'profile-media');

CREATE POLICY profile_media_insert_own ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'profile-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY profile_media_update_own ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'profile-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY profile_media_delete_own ON storage.objects
  FOR DELETE USING (
    bucket_id = 'profile-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

COMMENT ON TABLE public.profile_badges IS 'User achievement and reputation badges';
COMMENT ON FUNCTION public.get_profile_for_viewer IS 'Returns profile fields filtered by privacy settings and visibility';
