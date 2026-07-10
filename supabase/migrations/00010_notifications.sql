-- =============================================================================
-- Mohalla Connect — Migration 00010: Notifications
-- =============================================================================

CREATE TABLE public.notifications (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  type          notification_type NOT NULL,
  title         TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  body          TEXT,
  data          JSONB NOT NULL DEFAULT '{}'::jsonb,
  actor_id      UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  entity_type   TEXT,
  entity_id     UUID,
  read_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_notifications_user_unread ON public.notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;
CREATE INDEX idx_notifications_user_all ON public.notifications (user_id, created_at DESC);
CREATE INDEX idx_notifications_type ON public.notifications (user_id, type, created_at DESC);
CREATE INDEX idx_notifications_entity ON public.notifications (entity_type, entity_id)
  WHERE entity_id IS NOT NULL;
CREATE INDEX idx_notifications_created_brin ON public.notifications USING brin (created_at);

COMMENT ON TABLE public.notifications IS 'In-app notifications — partition-ready by created_at at scale';
