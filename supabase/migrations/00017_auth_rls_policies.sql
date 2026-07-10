-- =============================================================================
-- Mohalla Connect — Migration 00017: Auth RLS Policies
-- =============================================================================

-- ── Drop policies that break for guests (no mohalla yet) ──────────────────────
DROP POLICY IF EXISTS posts_select_mohalla ON public.posts;
DROP POLICY IF EXISTS posts_insert_own ON public.posts;
DROP POLICY IF EXISTS posts_update_own ON public.posts;
DROP POLICY IF EXISTS mohallas_select_active ON public.mohallas;

-- ── Profiles ──────────────────────────────────────────────────────────────────
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY profiles_select_neighbors ON public.profiles
  FOR SELECT USING (
    public.has_mohalla()
    AND mohalla_id = public.get_user_mohalla_id()
    AND id <> auth.uid()
  );

-- ── Mohalla members ───────────────────────────────────────────────────────────
CREATE POLICY mohalla_members_select_own ON public.mohalla_members
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY mohalla_members_select_mohalla ON public.mohalla_members
  FOR SELECT USING (
    public.has_mohalla()
    AND mohalla_id = public.get_user_mohalla_id()
  );

CREATE POLICY mohalla_members_update_admin ON public.mohalla_members
  FOR UPDATE USING (
    public.is_moderator_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

-- ── User sessions ─────────────────────────────────────────────────────────────
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_sessions_select_own ON public.user_sessions
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY user_sessions_update_own ON public.user_sessions
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY user_sessions_insert_own ON public.user_sessions
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- ── Posts (require active mohalla membership) ─────────────────────────────────
CREATE POLICY posts_select_mohalla ON public.posts
  FOR SELECT USING (
    deleted_at IS NULL
    AND public.is_resident_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

CREATE POLICY posts_insert_resident ON public.posts
  FOR INSERT WITH CHECK (
    author_id = auth.uid()
    AND public.is_resident_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

CREATE POLICY posts_update_own ON public.posts
  FOR UPDATE USING (
    author_id = auth.uid()
    OR public.is_moderator_or_above()
  );

CREATE POLICY posts_delete_moderator ON public.posts
  FOR DELETE USING (
    author_id = auth.uid()
    OR public.is_moderator_or_above()
  );

-- ── Comments ──────────────────────────────────────────────────────────────────
CREATE POLICY comments_select_mohalla ON public.comments
  FOR SELECT USING (
    public.is_resident_or_above()
    AND EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = comments.post_id
        AND p.mohalla_id = public.get_user_mohalla_id()
        AND p.deleted_at IS NULL
    )
  );

CREATE POLICY comments_insert_resident ON public.comments
  FOR INSERT WITH CHECK (
    author_id = auth.uid()
    AND public.is_resident_or_above()
  );

-- ── Reports (residents can report) ────────────────────────────────────────────
CREATE POLICY reports_insert_resident ON public.reports
  FOR INSERT WITH CHECK (
    reporter_id = auth.uid()
    AND public.is_resident_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

CREATE POLICY reports_select_own ON public.reports
  FOR SELECT USING (
    reporter_id = auth.uid()
    OR public.is_moderator_or_above()
  );

-- ── Moderation queue (moderators+ only) ───────────────────────────────────────
CREATE POLICY moderation_queue_select ON public.moderation_queue
  FOR SELECT USING (
    public.is_moderator_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

CREATE POLICY moderation_queue_update ON public.moderation_queue
  FOR UPDATE USING (
    public.is_moderator_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

-- ── Mohallas: guests can browse for onboarding ────────────────────────────────
CREATE POLICY mohallas_select_onboarding ON public.mohallas
  FOR SELECT USING (
    is_active = TRUE
    AND public.is_authenticated()
  );

COMMENT ON POLICY profiles_select_own ON public.profiles IS 'Users can always read their own profile';
COMMENT ON POLICY mohalla_members_update_admin ON public.mohalla_members IS 'Moderators and admins can manage members';
