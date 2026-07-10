-- =============================================================================
-- HomeCircle — Migration 00021: Community naming cleanup
-- Fixes views, functions, triggers, indexes, and enums after mohalla rename
-- =============================================================================

-- ── post_visibility enum: mohalla → community ─────────────────────────────────
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'post_visibility' AND e.enumlabel = 'mohalla'
  ) THEN
    ALTER TYPE post_visibility RENAME VALUE 'mohalla' TO 'community';
  END IF;
END $$;

ALTER TABLE public.posts
  ALTER COLUMN visibility SET DEFAULT 'community';

-- ── Rename remaining indexes ────────────────────────────────────────────────────
ALTER INDEX IF EXISTS idx_posts_mohalla_feed RENAME TO idx_posts_community_feed;
ALTER INDEX IF EXISTS idx_posts_mohalla_type RENAME TO idx_posts_community_type;
ALTER INDEX IF EXISTS idx_posts_pinned RENAME TO idx_posts_community_pinned;
ALTER INDEX IF EXISTS idx_media_mohalla RENAME TO idx_media_community;
ALTER INDEX IF EXISTS idx_marketplace_mohalla_active RENAME TO idx_marketplace_community_active;
ALTER INDEX IF EXISTS idx_marketplace_price RENAME TO idx_marketplace_community_price;
ALTER INDEX IF EXISTS idx_marketplace_category RENAME TO idx_marketplace_community_category;
ALTER INDEX IF EXISTS idx_events_mohalla_upcoming RENAME TO idx_events_community_upcoming;
ALTER INDEX IF EXISTS idx_alerts_mohalla_active RENAME TO idx_alerts_community_active;
ALTER INDEX IF EXISTS idx_alerts_severity RENAME TO idx_alerts_community_severity;
ALTER INDEX IF EXISTS idx_alerts_type RENAME TO idx_alerts_community_type;
ALTER INDEX IF EXISTS idx_polls_mohalla RENAME TO idx_polls_community;
ALTER INDEX IF EXISTS idx_jobs_mohalla_open RENAME TO idx_jobs_community_open;
ALTER INDEX IF EXISTS idx_jobs_type RENAME TO idx_jobs_community_type;
ALTER INDEX IF EXISTS idx_services_mohalla RENAME TO idx_services_community;
ALTER INDEX IF EXISTS idx_services_rating RENAME TO idx_services_community_rating;
ALTER INDEX IF EXISTS idx_businesses_mohalla RENAME TO idx_businesses_community;
ALTER INDEX IF EXISTS idx_businesses_verified RENAME TO idx_businesses_community_verified;
ALTER INDEX IF EXISTS idx_chat_rooms_mohalla RENAME TO idx_chat_rooms_community;
ALTER INDEX IF EXISTS idx_reports_mohalla_status RENAME TO idx_reports_community_status;
ALTER INDEX IF EXISTS idx_moderation_queue_mohalla RENAME TO idx_moderation_queue_community;
ALTER INDEX IF EXISTS idx_audit_logs_mohalla RENAME TO idx_audit_logs_community;

-- ── Drop legacy views & functions that reference old column names ─────────────
DROP FUNCTION IF EXISTS public.get_mohalla_feed(UUID, TIMESTAMPTZ, INTEGER);
DROP VIEW IF EXISTS public.v_mohalla_members CASCADE;
DROP VIEW IF EXISTS public.v_feed_posts CASCADE;
DROP VIEW IF EXISTS public.v_marketplace_listings CASCADE;
DROP VIEW IF EXISTS public.v_active_alerts CASCADE;
DROP VIEW IF EXISTS public.v_upcoming_events CASCADE;
DROP VIEW IF EXISTS public.v_poll_results CASCADE;
DROP VIEW IF EXISTS public.v_moderation_pending CASCADE;
DROP VIEW IF EXISTS public.v_business_directory CASCADE;

-- ── Recreate views with community naming ──────────────────────────────────────
CREATE OR REPLACE VIEW public.v_feed_posts AS
SELECT
  p.id,
  p.community_id,
  p.author_id,
  pr.display_name AS author_name,
  pr.avatar_url AS author_avatar,
  pr.is_verified AS author_verified,
  p.post_type,
  p.title,
  p.body,
  p.visibility,
  p.is_pinned,
  p.is_locked,
  p.comment_count,
  p.reaction_count,
  p.metadata,
  p.published_at,
  p.created_at,
  p.updated_at
FROM public.posts p
JOIN public.profiles pr ON pr.id = p.author_id
WHERE p.deleted_at IS NULL
  AND p.visibility = 'community';

CREATE OR REPLACE VIEW public.v_community_members AS
SELECT
  cm.id AS membership_id,
  cm.community_id,
  c.name AS community_name,
  cm.user_id,
  p.display_name,
  p.avatar_url,
  p.is_verified,
  cm.role,
  cm.status,
  cm.joined_at,
  p.last_active_at
FROM public.community_members cm
JOIN public.profiles p ON p.id = cm.user_id
JOIN public.communities c ON c.id = cm.community_id
WHERE cm.status = 'active';

CREATE OR REPLACE VIEW public.v_marketplace_listings AS
SELECT
  mi.id,
  mi.community_id,
  mi.seller_id,
  p.display_name AS seller_name,
  p.avatar_url AS seller_avatar,
  mi.title,
  mi.description,
  mi.price_paise,
  mi.currency,
  mi.condition,
  mi.status,
  mi.category,
  mi.is_negotiable,
  mi.view_count,
  mi.created_at,
  mi.updated_at,
  (
    SELECT json_agg(
      json_build_object(
        'id', mg.id,
        'media_id', mg.media_id,
        'public_url', med.public_url,
        'sort_order', mg.sort_order,
        'is_cover', mg.is_cover
      ) ORDER BY mg.sort_order
    )
    FROM public.marketplace_images mg
    JOIN public.media med ON med.id = mg.media_id
    WHERE mg.item_id = mi.id
  ) AS images
FROM public.marketplace_items mi
JOIN public.profiles p ON p.id = mi.seller_id
WHERE mi.status = 'active'
  AND mi.deleted_at IS NULL;

CREATE OR REPLACE VIEW public.v_active_alerts AS
SELECT
  a.id,
  a.community_id,
  a.author_id,
  p.display_name AS author_name,
  a.alert_type,
  a.severity,
  a.title,
  a.body,
  a.expires_at,
  a.acknowledged_count,
  a.created_at
FROM public.alerts a
JOIN public.profiles p ON p.id = a.author_id
WHERE a.is_active = TRUE
  AND (a.expires_at IS NULL OR a.expires_at > timezone('utc', now()));

CREATE OR REPLACE VIEW public.v_upcoming_events AS
SELECT
  e.id,
  e.community_id,
  e.organizer_id,
  p.display_name AS organizer_name,
  e.title,
  e.description,
  e.location,
  e.starts_at,
  e.ends_at,
  e.max_attendees,
  e.attendee_count,
  e.status,
  e.created_at
FROM public.events e
JOIN public.profiles p ON p.id = e.organizer_id
WHERE e.status = 'published'
  AND e.starts_at > timezone('utc', now());

CREATE OR REPLACE VIEW public.v_poll_results AS
SELECT
  po.id AS poll_id,
  po.community_id,
  po.question,
  po.status,
  po.allow_multiple,
  po.total_votes,
  po.ends_at,
  json_agg(
    json_build_object(
      'option_id', opt.id,
      'option_text', opt.option_text,
      'vote_count', opt.vote_count,
      'percentage', CASE
        WHEN po.total_votes = 0 THEN 0
        ELSE ROUND((opt.vote_count::numeric / po.total_votes) * 100, 1)
      END
    ) ORDER BY opt.sort_order
  ) AS options
FROM public.polls po
JOIN public.poll_options opt ON opt.poll_id = po.id
GROUP BY po.id;

CREATE OR REPLACE VIEW public.v_moderation_pending AS
SELECT
  mq.id,
  mq.community_id,
  c.name AS community_name,
  mq.report_id,
  mq.target_type,
  mq.target_id,
  mq.priority,
  mq.assigned_to,
  assignee.display_name AS assignee_name,
  mq.status,
  mq.created_at,
  r.reason AS report_reason,
  r.details AS report_details,
  reporter.display_name AS reporter_name
FROM public.moderation_queue mq
JOIN public.communities c ON c.id = mq.community_id
LEFT JOIN public.reports r ON r.id = mq.report_id
LEFT JOIN public.profiles reporter ON reporter.id = r.reporter_id
LEFT JOIN public.profiles assignee ON assignee.id = mq.assigned_to
WHERE mq.status IN ('pending', 'in_review')
ORDER BY mq.priority DESC, mq.created_at ASC;

CREATE OR REPLACE VIEW public.v_business_directory AS
SELECT
  b.id,
  b.community_id,
  b.owner_id,
  p.display_name AS owner_name,
  b.name,
  b.description,
  b.category,
  b.phone,
  b.email,
  b.website,
  b.address,
  b.hours,
  b.is_verified,
  b.rating_avg,
  b.review_count,
  b.created_at
FROM public.businesses b
JOIN public.profiles p ON p.id = b.owner_id
WHERE b.deleted_at IS NULL;

-- ── Query functions ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_community_feed(
  p_community_id UUID,
  p_cursor TIMESTAMPTZ DEFAULT NULL,
  p_limit INTEGER DEFAULT 20
)
RETURNS SETOF public.v_feed_posts
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.v_feed_posts
  WHERE community_id = p_community_id
    AND (p_cursor IS NULL OR published_at < p_cursor)
  ORDER BY is_pinned DESC, published_at DESC
  LIMIT LEAST(p_limit, 50);
$$;

CREATE OR REPLACE FUNCTION public.search_businesses(
  p_community_id UUID,
  p_query TEXT,
  p_limit INTEGER DEFAULT 20
)
RETURNS SETOF public.v_business_directory
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.v_business_directory
  WHERE community_id = p_community_id
    AND name ILIKE '%' || p_query || '%'
  ORDER BY is_verified DESC, rating_avg DESC, name ASC
  LIMIT LEAST(p_limit, 50);
$$;

CREATE OR REPLACE FUNCTION public.get_or_create_direct_chat(
  p_user_a UUID,
  p_user_b UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_a UUID;
  v_community_b UUID;
  v_room_id UUID;
BEGIN
  SELECT community_id INTO v_community_a FROM public.profiles WHERE id = p_user_a;
  SELECT community_id INTO v_community_b FROM public.profiles WHERE id = p_user_b;

  IF v_community_a IS NULL OR v_community_b IS NULL OR v_community_a <> v_community_b THEN
    RAISE EXCEPTION 'Users must belong to the same community to chat';
  END IF;

  SELECT cr.id INTO v_room_id
  FROM public.chat_rooms cr
  WHERE cr.room_type = 'direct'
    AND cr.community_id = v_community_a
    AND EXISTS (
      SELECT 1 FROM public.chat_room_members m
      WHERE m.room_id = cr.id AND m.user_id = p_user_a AND m.left_at IS NULL
    )
    AND EXISTS (
      SELECT 1 FROM public.chat_room_members m
      WHERE m.room_id = cr.id AND m.user_id = p_user_b AND m.left_at IS NULL
    )
    AND (
      SELECT COUNT(*) FROM public.chat_room_members m
      WHERE m.room_id = cr.id AND m.left_at IS NULL
    ) = 2
  LIMIT 1;

  IF v_room_id IS NOT NULL THEN
    RETURN v_room_id;
  END IF;

  INSERT INTO public.chat_rooms (community_id, room_type, created_by)
  VALUES (v_community_a, 'direct', p_user_a)
  RETURNING id INTO v_room_id;

  INSERT INTO public.chat_room_members (room_id, user_id)
  VALUES (v_room_id, p_user_a), (v_room_id, p_user_b);

  RETURN v_room_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.soft_delete_post(
  p_post_id UUID,
  p_actor_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.posts
  SET deleted_at = timezone('utc', now()), updated_at = timezone('utc', now())
  WHERE id = p_post_id
    AND author_id = p_actor_id
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Post not found or not authorized';
  END IF;

  PERFORM public.write_audit_log(
    p_actor_id,
    'post.soft_deleted',
    'post',
    p_post_id,
    (SELECT community_id FROM public.posts WHERE id = p_post_id)
  );
END;
$$;

-- ── Triggers & membership consistency ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_community_member_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'active' THEN
    PERFORM public.adjust_counter('public.communities', NEW.community_id, 'member_count', 1);
  ELSIF TG_OP = 'DELETE' AND OLD.status = 'active' THEN
    PERFORM public.adjust_counter('public.communities', OLD.community_id, 'member_count', -1);
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status <> 'active' AND NEW.status = 'active' THEN
      PERFORM public.adjust_counter('public.communities', NEW.community_id, 'member_count', 1);
    ELSIF OLD.status = 'active' AND NEW.status <> 'active' THEN
      PERFORM public.adjust_counter('public.communities', OLD.community_id, 'member_count', -1);
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_community_member_count ON public.community_members;
CREATE TRIGGER trg_community_member_count
  AFTER INSERT OR UPDATE OR DELETE ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.trg_community_member_count();

CREATE OR REPLACE FUNCTION public.enforce_single_community_membership()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN
    IF NEW.community_id IS NULL THEN
      RETURN NEW;
    END IF;
  ELSIF TG_TABLE_NAME = 'community_members' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = NEW.user_id
        AND p.community_id = NEW.community_id
    ) THEN
      RAISE EXCEPTION 'community_members.community_id must match profiles.community_id';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_sync_community_member()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.community_id IS NULL THEN RETURN NEW; END IF;

  IF EXISTS (
    SELECT 1 FROM public.communities c
    WHERE c.id = NEW.community_id AND c.owner_id = NEW.id
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.community_members cm
    WHERE cm.user_id = NEW.id AND cm.status = 'active'
  ) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.community_members (community_id, user_id, status, role, joined_at)
  VALUES (NEW.community_id, NEW.id, 'pending', 'member', NULL)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_single_mohalla ON public.profiles;
DROP TRIGGER IF EXISTS trg_mohalla_members_sync ON public.community_members;
DROP TRIGGER IF EXISTS trg_sync_mohalla_member ON public.profiles;

CREATE TRIGGER trg_profiles_single_community
  BEFORE INSERT OR UPDATE OF community_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_community_membership();

CREATE TRIGGER trg_community_members_sync
  BEFORE INSERT OR UPDATE ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_community_membership();

CREATE TRIGGER trg_sync_community_member
  AFTER INSERT OR UPDATE OF community_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.trg_sync_community_member();

CREATE OR REPLACE FUNCTION public.trg_validate_post_author_community()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = NEW.author_id AND p.community_id = NEW.community_id
  ) THEN
    RAISE EXCEPTION 'Post author must belong to the same community';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_post_author_mohalla ON public.posts;
CREATE TRIGGER trg_validate_post_author_community
  BEFORE INSERT OR UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.trg_validate_post_author_community();

-- ── Canonical community helper aliases ────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_user_community_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.get_auth_community_id(); $$;

CREATE OR REPLACE FUNCTION public.has_community()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.get_auth_community_id() IS NOT NULL; $$;

CREATE OR REPLACE FUNCTION public.complete_community_onboarding(
  p_user_id UUID,
  p_community_id UUID,
  p_display_name TEXT DEFAULT NULL,
  p_address_line TEXT DEFAULT NULL,
  p_unit_number TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.profiles
  SET
    display_name = COALESCE(p_display_name, display_name),
    address_line = COALESCE(p_address_line, address_line),
    unit_number = COALESCE(p_unit_number, unit_number),
    updated_at = timezone('utc', now())
  WHERE id = p_user_id;

  PERFORM public.request_join_community(p_community_id, NULL, NULL, 'join');
END;
$$;

-- Drop legacy mohalla policies that still reference get_user_mohalla_id()
DROP POLICY IF EXISTS comments_select_mohalla ON public.comments;
DROP POLICY IF EXISTS comments_insert_resident ON public.comments;
DROP POLICY IF EXISTS reports_insert_resident ON public.reports;
DROP POLICY IF EXISTS reports_select_own ON public.reports;
DROP POLICY IF EXISTS moderation_queue_select ON public.moderation_queue;
DROP POLICY IF EXISTS moderation_queue_update ON public.moderation_queue;
DROP POLICY IF EXISTS profiles_select_mohalla ON public.profiles;
DROP POLICY IF EXISTS mohalla_members_select_own ON public.community_members;
DROP POLICY IF EXISTS mohalla_members_select_mohalla ON public.community_members;
DROP POLICY IF EXISTS mohalla_members_update_admin ON public.community_members;
DROP POLICY IF EXISTS posts_select_mohalla ON public.posts;
DROP POLICY IF EXISTS posts_insert_resident ON public.posts;

-- Drop legacy mohalla-named functions
DROP FUNCTION IF EXISTS public.get_user_mohalla_id() CASCADE;
DROP FUNCTION IF EXISTS public.has_mohalla() CASCADE;
DROP FUNCTION IF EXISTS public.complete_mohalla_onboarding(UUID, UUID, TEXT, TEXT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.trg_mohalla_member_count() CASCADE;
DROP FUNCTION IF EXISTS public.trg_sync_mohalla_member() CASCADE;
DROP FUNCTION IF EXISTS public.enforce_single_mohalla_membership() CASCADE;
DROP FUNCTION IF EXISTS public.trg_validate_post_author_mohalla() CASCADE;

COMMENT ON VIEW public.v_feed_posts IS 'Community feed posts with author metadata';
COMMENT ON VIEW public.v_community_members IS 'Active members of communities';
COMMENT ON FUNCTION public.get_community_feed IS 'Cursor-paginated community feed';
COMMENT ON FUNCTION public.get_user_community_id IS 'Returns authenticated user community_id';
COMMENT ON FUNCTION public.complete_community_onboarding IS 'Submit community join request after signup';
