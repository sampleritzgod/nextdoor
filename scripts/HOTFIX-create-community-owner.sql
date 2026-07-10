-- HomeCircle hotfix — auto-approve community creators as owners
-- Run once in Supabase SQL Editor after HOTFIX-create-community.sql
--
-- Root cause: trg_sync_community_member ran after profiles.community_id was set and
-- inserted a pending member row, overwriting/conflicting with the owner record from
-- create_community().

-- 1) Do not auto-create pending membership for community owners or active members.
CREATE OR REPLACE FUNCTION public.trg_sync_community_member()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.community_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Owners are provisioned by create_community().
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

-- 2) Harden create_community: owner membership, profile link, no pending request.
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

  -- Clear stale join requests; creators must never enter the approval queue.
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

-- 3) Repair existing creators stuck as pending without profile link.
UPDATE public.profiles p
SET
  community_id = c.id,
  privacy_settings = COALESCE(p.privacy_settings, '{}'::jsonb)
    || jsonb_build_object('onboarding_completed', true),
  updated_at = timezone('utc', now())
FROM public.communities c
WHERE c.owner_id = p.id
  AND (p.community_id IS NULL OR p.community_id <> c.id);

UPDATE public.community_members cm
SET
  community_id = c.id,
  role = 'owner',
  status = 'active',
  joined_at = COALESCE(cm.joined_at, timezone('utc', now())),
  updated_at = timezone('utc', now())
FROM public.communities c
WHERE c.owner_id = cm.user_id
  AND (cm.role IS DISTINCT FROM 'owner' OR cm.status IS DISTINCT FROM 'active');

UPDATE public.community_requests cr
SET
  status = 'cancelled',
  review_notes = COALESCE(cr.review_notes, 'Cancelled: user is community owner'),
  reviewed_at = timezone('utc', now()),
  updated_at = timezone('utc', now())
FROM public.communities c
WHERE cr.user_id = c.owner_id
  AND cr.community_id = c.id
  AND cr.status = 'pending';

NOTIFY pgrst, 'reload schema';
SELECT 'Create-community owner hotfix applied' AS status;
