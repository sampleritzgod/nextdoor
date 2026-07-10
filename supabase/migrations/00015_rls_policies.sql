-- =============================================================================
-- Mohalla Connect — Migration 00015: Row Level Security (Supabase)
-- =============================================================================

-- Enable RLS on all user-facing tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mohalla_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Mohallas are publicly readable
ALTER TABLE public.mohallas ENABLE ROW LEVEL SECURITY;

CREATE POLICY mohallas_select_active ON public.mohallas
  FOR SELECT USING (is_active = TRUE);

-- Profiles: users read mohalla neighbors, update own profile
CREATE POLICY profiles_select_mohalla ON public.profiles
  FOR SELECT USING (
    mohalla_id = (SELECT mohalla_id FROM public.profiles WHERE id = auth.uid())
  );

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

-- Posts: readable within same mohalla, writable by author
CREATE POLICY posts_select_mohalla ON public.posts
  FOR SELECT USING (
    deleted_at IS NULL
    AND mohalla_id = (SELECT mohalla_id FROM public.profiles WHERE id = auth.uid())
  );

CREATE POLICY posts_insert_own ON public.posts
  FOR INSERT WITH CHECK (
    author_id = auth.uid()
    AND mohalla_id = (SELECT mohalla_id FROM public.profiles WHERE id = auth.uid())
  );

CREATE POLICY posts_update_own ON public.posts
  FOR UPDATE USING (author_id = auth.uid());

-- Notifications: users see only their own
CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE USING (user_id = auth.uid());

-- Messages: participants only
CREATE POLICY messages_select_participant ON public.messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.chat_room_members crm
      WHERE crm.room_id = messages.room_id
        AND crm.user_id = auth.uid()
        AND crm.left_at IS NULL
    )
  );

CREATE POLICY messages_insert_participant ON public.messages
  FOR INSERT WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.chat_room_members crm
      WHERE crm.room_id = messages.room_id
        AND crm.user_id = auth.uid()
        AND crm.left_at IS NULL
    )
  );

-- Moderation and audit: service role only (no public policies)
ALTER TABLE public.moderation_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

COMMENT ON POLICY mohallas_select_active ON public.mohallas IS 'Active mohallas are publicly discoverable';
COMMENT ON POLICY profiles_select_mohalla ON public.profiles IS 'Users can view profiles in their mohalla';
