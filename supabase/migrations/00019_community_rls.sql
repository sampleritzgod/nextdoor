-- =============================================================================
-- HomeCircle — Migration 00019: Community RLS Policies
-- =============================================================================

-- Fix join request uniqueness: only one pending request at a time
ALTER TABLE public.community_requests
  DROP CONSTRAINT IF EXISTS community_requests_user_community_pending;

CREATE UNIQUE INDEX idx_community_requests_pending_unique
  ON public.community_requests (community_id, user_id, request_type)
  WHERE status = 'pending';

-- Update member count trigger to use communities table
CREATE OR REPLACE FUNCTION public.trg_mohalla_member_count()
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

DROP TRIGGER IF EXISTS trg_mohalla_member_count ON public.community_members;
CREATE TRIGGER trg_community_member_count
  AFTER INSERT OR UPDATE OR DELETE ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.trg_mohalla_member_count();

-- Enable RLS on new tables
ALTER TABLE public.community_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_announcements ENABLE ROW LEVEL SECURITY;

-- ── Communities: public discovery, private data ───────────────────────────────
DROP POLICY IF EXISTS mohallas_select_active ON public.communities;
DROP POLICY IF EXISTS mohallas_select_onboarding ON public.communities;

CREATE POLICY communities_select_discoverable ON public.communities
  FOR SELECT USING (
    is_active = TRUE
    AND (
      visibility = 'public_discoverable'
      OR public.is_community_member(id)
      OR public.is_authenticated()
    )
  );

-- ── Community members ─────────────────────────────────────────────────────────
DROP POLICY IF EXISTS mohalla_members_select_own ON public.community_members;
DROP POLICY IF EXISTS mohalla_members_select_mohalla ON public.community_members;
DROP POLICY IF EXISTS mohalla_members_update_admin ON public.community_members;

CREATE POLICY community_members_select_own ON public.community_members
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY community_members_select_community ON public.community_members
  FOR SELECT USING (
    public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY community_members_update_admin ON public.community_members
  FOR UPDATE USING (public.is_community_admin(community_id));

CREATE POLICY community_members_delete_admin ON public.community_members
  FOR DELETE USING (
    public.is_community_admin(community_id)
    AND role <> 'owner'
  );

-- ── Community settings ────────────────────────────────────────────────────────
CREATE POLICY community_settings_select ON public.community_settings
  FOR SELECT USING (public.is_approved_member(community_id));

CREATE POLICY community_settings_update_admin ON public.community_settings
  FOR UPDATE USING (public.is_community_admin(community_id));

-- ── Community invites ─────────────────────────────────────────────────────────
CREATE POLICY community_invites_select ON public.community_invites
  FOR SELECT USING (
    public.is_community_admin(community_id)
    OR (is_active = TRUE AND auth.uid() IS NOT NULL)
  );

CREATE POLICY community_invites_insert ON public.community_invites
  FOR INSERT WITH CHECK (
    public.is_community_admin(community_id)
    OR (public.is_approved_member(community_id) AND created_by = auth.uid())
  );

CREATE POLICY community_invites_update ON public.community_invites
  FOR UPDATE USING (public.is_community_admin(community_id));

-- ── Community requests ────────────────────────────────────────────────────────
CREATE POLICY community_requests_select_own ON public.community_requests
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY community_requests_select_admin ON public.community_requests
  FOR SELECT USING (public.is_community_admin(community_id));

CREATE POLICY community_requests_insert ON public.community_requests
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY community_requests_update_admin ON public.community_requests
  FOR UPDATE USING (public.is_community_admin(community_id));

-- ── Community announcements ───────────────────────────────────────────────────
CREATE POLICY community_announcements_select ON public.community_announcements
  FOR SELECT USING (
    public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY community_announcements_insert ON public.community_announcements
  FOR INSERT WITH CHECK (public.is_community_admin(community_id) AND author_id = auth.uid());

CREATE POLICY community_announcements_update ON public.community_announcements
  FOR UPDATE USING (public.is_community_admin(community_id));

CREATE POLICY community_announcements_delete ON public.community_announcements
  FOR DELETE USING (public.is_community_admin(community_id));

-- ── Update content policies to use community helpers ──────────────────────────
DROP POLICY IF EXISTS posts_select_mohalla ON public.posts;
DROP POLICY IF EXISTS posts_insert_resident ON public.posts;
DROP POLICY IF EXISTS posts_update_own ON public.posts;
DROP POLICY IF EXISTS posts_delete_moderator ON public.posts;

CREATE POLICY posts_select_community ON public.posts
  FOR SELECT USING (
    deleted_at IS NULL
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY posts_insert_member ON public.posts
  FOR INSERT WITH CHECK (
    author_id = auth.uid()
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY posts_update_own ON public.posts
  FOR UPDATE USING (
    author_id = auth.uid() OR public.is_community_moderator(community_id)
  );

CREATE POLICY posts_delete_moderator ON public.posts
  FOR DELETE USING (
    author_id = auth.uid() OR public.is_community_moderator(community_id)
  );

DROP POLICY IF EXISTS profiles_select_neighbors ON public.profiles;
CREATE POLICY profiles_select_neighbors ON public.profiles
  FOR SELECT USING (
    public.is_approved_member()
    AND community_id = public.get_auth_community_id()
    AND id <> auth.uid()
  );

-- ── Search communities function ───────────────────────────────────────────────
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

-- ── Community dashboard stats ─────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_community_dashboard_stats(p_community_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stats JSONB;
BEGIN
  IF NOT public.is_community_admin(p_community_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT jsonb_build_object(
    'member_count', c.member_count,
    'pending_requests', (SELECT COUNT(*) FROM public.community_requests WHERE community_id = p_community_id AND status = 'pending'),
    'posts_this_week', (SELECT COUNT(*) FROM public.posts WHERE community_id = p_community_id AND created_at > now() - interval '7 days' AND deleted_at IS NULL),
    'active_listings', (SELECT COUNT(*) FROM public.marketplace_items WHERE community_id = p_community_id AND status = 'active' AND deleted_at IS NULL),
    'upcoming_events', (SELECT COUNT(*) FROM public.events WHERE community_id = p_community_id AND status = 'published' AND starts_at > now())
  ) INTO v_stats
  FROM public.communities c WHERE c.id = p_community_id;

  RETURN v_stats;
END;
$$;

COMMENT ON FUNCTION public.search_communities IS 'Search discoverable communities by name, PIN, city, state, or invite code';
COMMENT ON FUNCTION public.get_community_dashboard_stats IS 'Admin dashboard analytics for a community';
