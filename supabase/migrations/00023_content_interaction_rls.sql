-- =============================================================================
-- HomeCircle — Migration 00023: Content interaction RLS policies
-- =============================================================================

DROP POLICY IF EXISTS comments_select_mohalla ON public.comments;
DROP POLICY IF EXISTS comments_insert_resident ON public.comments;

CREATE POLICY comments_select_community ON public.comments
  FOR SELECT USING (
    public.is_approved_member()
    AND EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = comments.post_id
        AND p.community_id = public.get_auth_community_id()
        AND p.deleted_at IS NULL
    )
  );

CREATE POLICY comments_insert_member ON public.comments
  FOR INSERT WITH CHECK (
    author_id = auth.uid()
    AND public.is_approved_member()
    AND EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = comments.post_id
        AND p.community_id = public.get_auth_community_id()
        AND p.deleted_at IS NULL
    )
  );

CREATE POLICY comments_update_own ON public.comments
  FOR UPDATE USING (author_id = auth.uid());

CREATE POLICY reactions_select_community ON public.reactions
  FOR SELECT USING (user_id = auth.uid() OR public.is_approved_member());

CREATE POLICY reactions_insert_own ON public.reactions
  FOR INSERT WITH CHECK (user_id = auth.uid() AND public.is_approved_member());

CREATE POLICY reactions_delete_own ON public.reactions
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY bookmarks_select_own ON public.bookmarks
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY bookmarks_insert_own ON public.bookmarks
  FOR INSERT WITH CHECK (user_id = auth.uid() AND public.is_approved_member());

CREATE POLICY bookmarks_delete_own ON public.bookmarks
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY marketplace_items_select_community ON public.marketplace_items
  FOR SELECT USING (
    deleted_at IS NULL
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY marketplace_items_insert_own ON public.marketplace_items
  FOR INSERT WITH CHECK (
    seller_id = auth.uid()
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY marketplace_items_update_own ON public.marketplace_items
  FOR UPDATE USING (seller_id = auth.uid() OR public.is_community_moderator(community_id));

CREATE POLICY events_select_community ON public.events
  FOR SELECT USING (
    public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY events_insert_member ON public.events
  FOR INSERT WITH CHECK (
    organizer_id = auth.uid()
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY events_update_own ON public.events
  FOR UPDATE USING (organizer_id = auth.uid() OR public.is_community_moderator(community_id));

CREATE POLICY alerts_select_community ON public.alerts
  FOR SELECT USING (
    public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY alerts_insert_member ON public.alerts
  FOR INSERT WITH CHECK (
    author_id = auth.uid()
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY jobs_select_community ON public.jobs
  FOR SELECT USING (
    public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY jobs_insert_member ON public.jobs
  FOR INSERT WITH CHECK (
    poster_id = auth.uid()
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY services_select_community ON public.services
  FOR SELECT USING (
    deleted_at IS NULL
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY services_insert_member ON public.services
  FOR INSERT WITH CHECK (
    provider_id = auth.uid()
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY chat_rooms_select_member ON public.chat_rooms
  FOR SELECT USING (
    public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY chat_room_members_select_own ON public.chat_room_members
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY chat_room_members_insert_own ON public.chat_room_members
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY notifications_insert_system ON public.notifications
  FOR INSERT WITH CHECK (user_id = auth.uid() OR auth.uid() IS NOT NULL);
