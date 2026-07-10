-- =============================================================================
-- Mohalla Connect — Migration 00012: Counter & Consistency Triggers
-- =============================================================================

-- ── Post comment count ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_comments_count()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.deleted_at IS NULL THEN
    PERFORM public.adjust_counter('public.posts', NEW.post_id, 'comment_count', 1);
  ELSIF TG_OP = 'DELETE' AND OLD.deleted_at IS NULL THEN
    PERFORM public.adjust_counter('public.posts', OLD.post_id, 'comment_count', -1);
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
      PERFORM public.adjust_counter('public.posts', NEW.post_id, 'comment_count', -1);
    ELSIF OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL THEN
      PERFORM public.adjust_counter('public.posts', NEW.post_id, 'comment_count', 1);
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_comments_count
  AFTER INSERT OR UPDATE OR DELETE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.trg_comments_count();

-- ── Reaction counts on posts and comments ─────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_reactions_count()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.post_id IS NOT NULL THEN
      PERFORM public.adjust_counter('public.posts', NEW.post_id, 'reaction_count', 1);
    ELSIF NEW.comment_id IS NOT NULL THEN
      PERFORM public.adjust_counter('public.comments', NEW.comment_id, 'reaction_count', 1);
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.post_id IS NOT NULL THEN
      PERFORM public.adjust_counter('public.posts', OLD.post_id, 'reaction_count', -1);
    ELSIF OLD.comment_id IS NOT NULL THEN
      PERFORM public.adjust_counter('public.comments', OLD.comment_id, 'reaction_count', -1);
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_reactions_count
  AFTER INSERT OR DELETE ON public.reactions
  FOR EACH ROW EXECUTE FUNCTION public.trg_reactions_count();

-- ── Poll vote counts ──────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_votes_count()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_allow_multiple BOOLEAN;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT allow_multiple INTO v_allow_multiple
    FROM public.polls WHERE id = NEW.poll_id;

    IF NOT v_allow_multiple AND EXISTS (
      SELECT 1 FROM public.votes
      WHERE poll_id = NEW.poll_id
        AND user_id = NEW.user_id
        AND id <> NEW.id
    ) THEN
      RAISE EXCEPTION 'User has already voted in this single-choice poll';
    END IF;

    PERFORM public.adjust_counter('public.poll_options', NEW.option_id, 'vote_count', 1);
    PERFORM public.adjust_counter('public.polls', NEW.poll_id, 'total_votes', 1);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.adjust_counter('public.poll_options', OLD.option_id, 'vote_count', -1);
    PERFORM public.adjust_counter('public.polls', OLD.poll_id, 'total_votes', -1);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_votes_count
  AFTER INSERT OR DELETE ON public.votes
  FOR EACH ROW EXECUTE FUNCTION public.trg_votes_count();

-- ── Mohalla member count ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_mohalla_member_count()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'active' THEN
    PERFORM public.adjust_counter('public.mohallas', NEW.mohalla_id, 'member_count', 1);
  ELSIF TG_OP = 'DELETE' AND OLD.status = 'active' THEN
    PERFORM public.adjust_counter('public.mohallas', OLD.mohalla_id, 'member_count', -1);
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status <> 'active' AND NEW.status = 'active' THEN
      PERFORM public.adjust_counter('public.mohallas', NEW.mohalla_id, 'member_count', 1);
    ELSIF OLD.status = 'active' AND NEW.status <> 'active' THEN
      PERFORM public.adjust_counter('public.mohallas', OLD.mohalla_id, 'member_count', -1);
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_mohalla_member_count
  AFTER INSERT OR UPDATE OR DELETE ON public.mohalla_members
  FOR EACH ROW EXECUTE FUNCTION public.trg_mohalla_member_count();

-- ── Auto-sync mohalla_members when profile is created/updated ─────────────────
CREATE OR REPLACE FUNCTION public.trg_sync_mohalla_member()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.mohalla_members (mohalla_id, user_id, status, joined_at)
  VALUES (NEW.mohalla_id, NEW.id, 'pending', NULL)
  ON CONFLICT (user_id) DO UPDATE
    SET mohalla_id = EXCLUDED.mohalla_id,
        updated_at = timezone('utc', now());

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_sync_member
  AFTER INSERT OR UPDATE OF mohalla_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.trg_sync_mohalla_member();

-- ── Update chat room preview on new message ───────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_messages_room_preview()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.deleted_at IS NULL THEN
    UPDATE public.chat_rooms
    SET
      last_message_at = NEW.created_at,
      last_message_preview = left(COALESCE(NEW.body, '[media]'), 120),
      updated_at = timezone('utc', now())
    WHERE id = NEW.room_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_messages_room_preview
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.trg_messages_room_preview();

-- ── Recalculate business/service ratings on review changes ──────────────────────
CREATE OR REPLACE FUNCTION public.trg_reviews_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_avg NUMERIC(3, 2);
  v_count INTEGER;
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE', 'DELETE') THEN
    IF COALESCE(NEW.reviewable_type, OLD.reviewable_type) = 'business' THEN
      SELECT COALESCE(ROUND(AVG(rating)::numeric, 2), 0), COUNT(*)
      INTO v_avg, v_count
      FROM public.reviews
      WHERE business_id = COALESCE(NEW.business_id, OLD.business_id)
        AND is_visible = TRUE;

      UPDATE public.businesses
      SET rating_avg = v_avg, review_count = v_count, updated_at = timezone('utc', now())
      WHERE id = COALESCE(NEW.business_id, OLD.business_id);

    ELSIF COALESCE(NEW.reviewable_type, OLD.reviewable_type) = 'service' THEN
      SELECT COALESCE(ROUND(AVG(rating)::numeric, 2), 0), COUNT(*)
      INTO v_avg, v_count
      FROM public.reviews
      WHERE service_id = COALESCE(NEW.service_id, OLD.service_id)
        AND is_visible = TRUE;

      UPDATE public.services
      SET rating_avg = v_avg, review_count = v_count, updated_at = timezone('utc', now())
      WHERE id = COALESCE(NEW.service_id, OLD.service_id);
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_reviews_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.trg_reviews_rating();

-- ── Validate author belongs to post mohalla ───────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_validate_post_author_mohalla()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = NEW.author_id AND p.mohalla_id = NEW.mohalla_id
  ) THEN
    RAISE EXCEPTION 'Post author must belong to the same mohalla';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_posts_validate_author
  BEFORE INSERT OR UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.trg_validate_post_author_mohalla();

-- ── Auto-queue reports into moderation ────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_reports_to_moderation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_target_id UUID;
BEGIN
  v_target_id := COALESCE(
    NEW.post_id,
    NEW.comment_id,
    NEW.reported_user_id,
    NEW.marketplace_item_id,
    NEW.message_id,
    NEW.business_id,
    NEW.service_id
  );

  INSERT INTO public.moderation_queue (
    report_id,
    mohalla_id,
    target_type,
    target_id,
    priority,
    status
  ) VALUES (
    NEW.id,
    NEW.mohalla_id,
    NEW.reportable_type,
    v_target_id,
    CASE NEW.reason
      WHEN 'harassment' THEN 8
      WHEN 'hate_speech' THEN 9
      WHEN 'scam' THEN 7
      ELSE 5
    END,
    'pending'
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_reports_to_moderation
  AFTER INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.trg_reports_to_moderation();

-- ── Comment depth computation ─────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_comments_depth()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.parent_id IS NULL THEN
    NEW.depth := 0;
  ELSE
    SELECT depth + 1 INTO NEW.depth
    FROM public.comments
    WHERE id = NEW.parent_id;

    IF NEW.depth > 5 THEN
      RAISE EXCEPTION 'Maximum comment nesting depth (5) exceeded';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_comments_depth
  BEFORE INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.trg_comments_depth();
