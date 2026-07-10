-- =============================================================================
-- Mohalla Connect — Migration 00014: Helper Query Functions
-- =============================================================================

-- Get paginated feed for a mohalla
CREATE OR REPLACE FUNCTION public.get_mohalla_feed(
  p_mohalla_id UUID,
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
  WHERE mohalla_id = p_mohalla_id
    AND (p_cursor IS NULL OR published_at < p_cursor)
  ORDER BY is_pinned DESC, published_at DESC
  LIMIT LEAST(p_limit, 50);
$$;

-- Search businesses in a mohalla by name
CREATE OR REPLACE FUNCTION public.search_businesses(
  p_mohalla_id UUID,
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
  WHERE mohalla_id = p_mohalla_id
    AND name ILIKE '%' || p_query || '%'
  ORDER BY is_verified DESC, rating_avg DESC, name ASC
  LIMIT LEAST(p_limit, 50);
$$;

-- Mark all notifications as read for a user
CREATE OR REPLACE FUNCTION public.mark_notifications_read(
  p_user_id UUID,
  p_before TIMESTAMPTZ DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.notifications
  SET read_at = timezone('utc', now())
  WHERE user_id = p_user_id
    AND read_at IS NULL
    AND (p_before IS NULL OR created_at <= p_before);

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Get or create a direct chat room between two users in the same mohalla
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
  v_mohalla_a UUID;
  v_mohalla_b UUID;
  v_room_id UUID;
BEGIN
  SELECT mohalla_id INTO v_mohalla_a FROM public.profiles WHERE id = p_user_a;
  SELECT mohalla_id INTO v_mohalla_b FROM public.profiles WHERE id = p_user_b;

  IF v_mohalla_a IS NULL OR v_mohalla_b IS NULL OR v_mohalla_a <> v_mohalla_b THEN
    RAISE EXCEPTION 'Users must belong to the same mohalla to chat';
  END IF;

  SELECT cr.id INTO v_room_id
  FROM public.chat_rooms cr
  WHERE cr.room_type = 'direct'
    AND cr.mohalla_id = v_mohalla_a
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

  INSERT INTO public.chat_rooms (mohalla_id, room_type, created_by)
  VALUES (v_mohalla_a, 'direct', p_user_a)
  RETURNING id INTO v_room_id;

  INSERT INTO public.chat_room_members (room_id, user_id)
  VALUES (v_room_id, p_user_a), (v_room_id, p_user_b);

  RETURN v_room_id;
END;
$$;

-- Soft-delete a post (preserves thread integrity)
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
    (SELECT mohalla_id FROM public.posts WHERE id = p_post_id)
  );
END;
$$;

COMMENT ON FUNCTION public.get_mohalla_feed IS 'Cursor-paginated mohalla feed';
COMMENT ON FUNCTION public.search_businesses IS 'Full-text business search within a mohalla';
COMMENT ON FUNCTION public.mark_notifications_read IS 'Bulk mark notifications as read';
COMMENT ON FUNCTION public.get_or_create_direct_chat IS 'Idempotent direct message room creation';
COMMENT ON FUNCTION public.soft_delete_post IS 'Author-initiated soft delete with audit log';
