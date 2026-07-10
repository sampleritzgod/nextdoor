-- HomeCircle hotfix — run once in Supabase SQL Editor
-- Fixes: community creators stuck as pending members / redirected to onboarding
--
-- Root cause: trg_sync_community_member inserted a pending membership row when
-- profiles.community_id was set, which could override the owner record created
-- by create_community().

-- ── 1. Stop auto-pending for community owners and active members ─────────────
CREATE OR REPLACE FUNCTION public.trg_sync_community_member()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.community_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Community creators are provisioned as active owners by create_community().
  IF EXISTS (
    SELECT 1
    FROM public.communities c
    WHERE c.id = NEW.community_id
      AND c.owner_id = NEW.id
  ) THEN
    RETURN NEW;
  END IF;

  -- Join approvals provision active membership explicitly.
  IF EXISTS (
    SELECT 1
    FROM public.community_members cm
    WHERE cm.user_id = NEW.id
      AND cm.status = 'active'
  ) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.community_members (community_id, user_id, status, role, joined_at)
  VALUES (NEW.community_id, NEW.id, 'pending', 'member', NULL)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- ── 2. Hardened create_community: owner active immediately, no pending request ─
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

  -- Creators must never remain in the join queue.
  UPDATE public.community_requests
  SET
    status = 'cancelled',
    review_notes = COALESCE(review_notes, 'Cancelled: user created a community'),
    reviewed_at = timezone('utc', now()),
    updated_at = timezone('utc', now())
  WHERE user_id = auth.uid()
    AND status = 'pending';

  UPDATE public.profiles
  SET
    community_id = v_community_id,
    privacy_settings = COALESCE(privacy_settings, '{}'::jsonb)
      || jsonb_build_object('onboarding_completed', true),
    updated_at = timezone('utc', now())
  WHERE id = auth.uid();

  INSERT INTO public.community_members (community_id, user_id, role, status, joined_at)
  VALUES (v_community_id, auth.uid(), 'owner', 'active', timezone('utc', now()))
  ON CONFLICT (user_id) DO UPDATE
    SET community_id = EXCLUDED.community_id,
        role = 'owner',
        status = 'active',
        joined_at = COALESCE(community_members.joined_at, EXCLUDED.joined_at),
        updated_at = timezone('utc', now());

  RETURN v_community_id;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'A community with this name already exists in that city/PIN. Try a different name.';
END;
$$;

-- ── 3. Repair creators already stuck as pending / missing profile link ───────
UPDATE public.profiles p
SET
  community_id = c.id,
  privacy_settings = COALESCE(p.privacy_settings, '{}'::jsonb)
    || jsonb_build_object('onboarding_completed', true),
  updated_at = timezone('utc', now())
FROM public.communities c
WHERE c.owner_id = p.id
  AND c.is_active = TRUE
  AND (p.community_id IS NULL OR p.community_id IS DISTINCT FROM c.id);

UPDATE public.community_members cm
SET
  role = 'owner',
  status = 'active',
  community_id = c.id,
  joined_at = COALESCE(cm.joined_at, timezone('utc', now())),
  updated_at = timezone('utc', now())
FROM public.communities c
WHERE c.owner_id = cm.user_id
  AND c.id = cm.community_id
  AND (cm.role <> 'owner' OR cm.status <> 'active');

INSERT INTO public.community_members (community_id, user_id, role, status, joined_at)
SELECT c.id, c.owner_id, 'owner', 'active', timezone('utc', now())
FROM public.communities c
WHERE c.is_active = TRUE
  AND NOT EXISTS (
    SELECT 1 FROM public.community_members cm WHERE cm.user_id = c.owner_id
  );

UPDATE public.community_requests cr
SET
  status = 'cancelled',
  review_notes = COALESCE(cr.review_notes, 'Cancelled: user owns a community'),
  reviewed_at = timezone('utc', now()),
  updated_at = timezone('utc', now())
FROM public.communities c
WHERE c.owner_id = cr.user_id
  AND cr.status = 'pending';

-- ── 4. Repair helper callable from the app after create_community ─────────────
CREATE OR REPLACE FUNCTION public.finalize_community_owner(p_community_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.communities c
    WHERE c.id = p_community_id
      AND c.owner_id = auth.uid()
      AND c.is_active = TRUE
  ) THEN
    RAISE EXCEPTION 'Not authorized to finalize this community';
  END IF;

  UPDATE public.community_requests
  SET
    status = 'cancelled',
    review_notes = COALESCE(review_notes, 'Cancelled: user owns this community'),
    reviewed_at = timezone('utc', now()),
    updated_at = timezone('utc', now())
  WHERE user_id = auth.uid()
    AND status = 'pending';

  UPDATE public.profiles
  SET
    community_id = p_community_id,
    privacy_settings = COALESCE(privacy_settings, '{}'::jsonb)
      || jsonb_build_object('onboarding_completed', true),
    updated_at = timezone('utc', now())
  WHERE id = auth.uid();

  INSERT INTO public.community_members (community_id, user_id, role, status, joined_at)
  VALUES (p_community_id, auth.uid(), 'owner', 'active', timezone('utc', now()))
  ON CONFLICT (user_id) DO UPDATE
    SET community_id = EXCLUDED.community_id,
        role = 'owner',
        status = 'active',
        joined_at = COALESCE(community_members.joined_at, EXCLUDED.joined_at),
        updated_at = timezone('utc', now());
END;
$$;

-- ── 5. Join search must not surface communities the user already owns ─────────
CREATE OR REPLACE FUNCTION public.search_communities(
  p_query TEXT DEFAULT NULL,
  p_pincode TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_state TEXT DEFAULT NULL,
  p_invite_code TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 20
)
RETURNS SETOF public.communities
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.communities c
  WHERE c.is_active = TRUE
    AND (
      c.visibility = 'public_discoverable'
      OR (p_invite_code IS NOT NULL AND (c.invite_code = p_invite_code OR EXISTS (
        SELECT 1 FROM public.community_invites ci
        WHERE ci.community_id = c.id AND ci.invite_code = p_invite_code AND ci.is_active = TRUE
      )))
    )
    AND (p_query IS NULL OR c.name ILIKE '%' || p_query || '%')
    AND (p_pincode IS NULL OR c.pincode = p_pincode)
    AND (p_city IS NULL OR c.city ILIKE p_city)
    AND (p_state IS NULL OR c.state ILIKE p_state)
    AND (
      auth.uid() IS NULL
      OR (
        c.owner_id IS DISTINCT FROM auth.uid()
        AND NOT EXISTS (
          SELECT 1
          FROM public.community_members cm
          WHERE cm.user_id = auth.uid()
            AND cm.community_id = c.id
            AND cm.status = 'active'
        )
      )
    )
  ORDER BY c.is_verified DESC, c.member_count DESC, c.name ASC
  LIMIT LEAST(p_limit, 50);
$$;

-- ── 6. Creators must never submit join requests for their own community ───────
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

  IF v_community.owner_id = auth.uid() THEN
    RAISE EXCEPTION 'You already own this community';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.community_members cm
    WHERE cm.user_id = auth.uid()
      AND cm.community_id = p_community_id
      AND cm.status = 'active'
  ) THEN
    RAISE EXCEPTION 'You are already a member of this community';
  END IF;

  IF v_community.requires_pin_verification AND p_pincode IS DISTINCT FROM v_community.pincode THEN
    RAISE EXCEPTION 'PIN code verification failed';
  END IF;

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

-- ── 7. Reliable owned-community lookup for client refresh / RLS helpers ───────
CREATE OR REPLACE FUNCTION public.get_owned_community_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id
  FROM public.communities c
  WHERE c.owner_id = auth.uid()
    AND c.is_active = TRUE
  ORDER BY c.created_at DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_auth_community_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT p.community_id FROM public.profiles p WHERE p.id = auth.uid()),
    (SELECT c.id FROM public.communities c WHERE c.owner_id = auth.uid() AND c.is_active = TRUE ORDER BY c.created_at DESC LIMIT 1)
  );
$$;

NOTIFY pgrst, 'reload schema';
SELECT 'Create-community owner hotfix applied' AS status;
