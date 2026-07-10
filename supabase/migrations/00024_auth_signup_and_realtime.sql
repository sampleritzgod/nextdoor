-- =============================================================================
-- HomeCircle — Migration 00024: Auth signup fix + realtime publication
-- =============================================================================

-- Update profile auto-create trigger to use community_id (post-rename schema)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name TEXT;
BEGIN
  v_display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    NULLIF(trim(split_part(COALESCE(NEW.email, ''), '@', 1)), ''),
    'Neighbor'
  );

  INSERT INTO public.profiles (
    id,
    display_name,
    email,
    phone,
    avatar_url,
    community_id,
    verification_status
  ) VALUES (
    NEW.id,
    v_display_name,
    NEW.email,
    NEW.phone,
    NEW.raw_user_meta_data ->> 'avatar_url',
    NULL,
    CASE
      WHEN NEW.email_confirmed_at IS NOT NULL OR NEW.phone_confirmed_at IS NOT NULL
        THEN 'verified'::verification_status
      ELSE 'unverified'::verification_status
    END
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url),
    updated_at = timezone('utc', now());

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.handle_new_user IS 'Creates a profile row when a new auth.users row is inserted';

-- Enable realtime for tables used by client subscriptions
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'posts',
    'comments',
    'marketplace_items',
    'events',
    'alerts',
    'notifications',
    'messages',
    'chat_rooms'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END;
$$;
