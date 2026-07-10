-- =============================================================================
-- HomeCircle — Migration 00022: Event RSVPs + content media storage
-- =============================================================================

CREATE TYPE event_rsvp_status AS ENUM ('going', 'maybe', 'not_going');

CREATE TABLE public.event_rsvps (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    UUID NOT NULL REFERENCES public.events (id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  status      event_rsvp_status NOT NULL DEFAULT 'going',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT event_rsvps_event_user_unique UNIQUE (event_id, user_id)
);

CREATE INDEX idx_event_rsvps_event ON public.event_rsvps (event_id, status);
CREATE INDEX idx_event_rsvps_user ON public.event_rsvps (user_id, created_at DESC);

CREATE TRIGGER trg_event_rsvps_updated_at
  BEFORE UPDATE ON public.event_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Keep events.attendee_count in sync (going only)
CREATE OR REPLACE FUNCTION public.trg_event_rsvp_attendee_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'going' THEN
      UPDATE public.events
      SET attendee_count = attendee_count + 1, updated_at = timezone('utc', now())
      WHERE id = NEW.event_id;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.status = 'going' THEN
      UPDATE public.events
      SET attendee_count = GREATEST(attendee_count - 1, 0), updated_at = timezone('utc', now())
      WHERE id = OLD.event_id;
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'going' AND NEW.status <> 'going' THEN
      UPDATE public.events
      SET attendee_count = GREATEST(attendee_count - 1, 0), updated_at = timezone('utc', now())
      WHERE id = NEW.event_id;
    ELSIF OLD.status <> 'going' AND NEW.status = 'going' THEN
      UPDATE public.events
      SET attendee_count = attendee_count + 1, updated_at = timezone('utc', now())
      WHERE id = NEW.event_id;
    END IF;
    RETURN NEW;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_event_rsvp_attendee_count
  AFTER INSERT OR UPDATE OR DELETE ON public.event_rsvps
  FOR EACH ROW EXECUTE FUNCTION public.trg_event_rsvp_attendee_count();

ALTER TABLE public.event_rsvps ENABLE ROW LEVEL SECURITY;

CREATE POLICY event_rsvps_select_community ON public.event_rsvps
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_id
        AND public.is_approved_member(e.community_id)
        AND e.community_id = public.get_auth_community_id()
    )
  );

CREATE POLICY event_rsvps_insert_own ON public.event_rsvps
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_id
        AND e.status = 'published'
        AND public.is_approved_member(e.community_id)
        AND e.community_id = public.get_auth_community_id()
    )
  );

CREATE POLICY event_rsvps_update_own ON public.event_rsvps
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY event_rsvps_delete_own ON public.event_rsvps
  FOR DELETE USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.rsvp_event(
  p_event_id UUID,
  p_status event_rsvp_status DEFAULT 'going'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
  v_row public.event_rsvps;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT community_id INTO v_community_id
  FROM public.events
  WHERE id = p_event_id AND status = 'published';

  IF v_community_id IS NULL THEN
    RAISE EXCEPTION 'Event not found';
  END IF;

  IF NOT public.is_approved_member(v_community_id)
     OR v_community_id <> public.get_auth_community_id() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_status = 'not_going' THEN
    DELETE FROM public.event_rsvps
    WHERE event_id = p_event_id AND user_id = auth.uid();

    RETURN jsonb_build_object(
      'event_id', p_event_id,
      'user_id', auth.uid(),
      'status', 'not_going'
    );
  END IF;

  INSERT INTO public.event_rsvps (event_id, user_id, status)
  VALUES (p_event_id, auth.uid(), p_status)
  ON CONFLICT (event_id, user_id) DO UPDATE
    SET status = EXCLUDED.status,
        updated_at = timezone('utc', now())
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'id', v_row.id,
    'event_id', v_row.event_id,
    'user_id', v_row.user_id,
    'status', v_row.status
  );
END;
$$;

-- ── Content media buckets ───────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'post-media',
    'post-media',
    TRUE,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'marketplace-media',
    'marketplace-media',
    TRUE,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  )
ON CONFLICT (id) DO NOTHING;

CREATE POLICY post_media_select ON storage.objects
  FOR SELECT USING (bucket_id = 'post-media');

CREATE POLICY post_media_insert_own ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'post-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
    AND public.is_approved_member()
  );

CREATE POLICY post_media_update_own ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'post-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY post_media_delete_own ON storage.objects
  FOR DELETE USING (
    bucket_id = 'post-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY marketplace_media_select ON storage.objects
  FOR SELECT USING (bucket_id = 'marketplace-media');

CREATE POLICY marketplace_media_insert_own ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'marketplace-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
    AND public.is_approved_member()
  );

CREATE POLICY marketplace_media_update_own ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'marketplace-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY marketplace_media_delete_own ON storage.objects
  FOR DELETE USING (
    bucket_id = 'marketplace-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

COMMENT ON TABLE public.event_rsvps IS 'Per-user RSVP for community events';
COMMENT ON FUNCTION public.rsvp_event IS 'Toggle or set RSVP status for the current user';
