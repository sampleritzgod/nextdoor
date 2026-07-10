-- =============================================================================
-- Mohalla Connect — Migration 00009: Messaging
-- =============================================================================

CREATE TABLE public.chat_rooms (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id        UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  room_type         chat_room_type NOT NULL DEFAULT 'direct',
  name              TEXT CHECK (name IS NULL OR char_length(name) <= 100),
  created_by        UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  last_message_at   TIMESTAMPTZ,
  last_message_preview TEXT,
  is_archived       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Required companion table for chat participants
CREATE TABLE public.chat_room_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id     UUID NOT NULL REFERENCES public.chat_rooms (id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  joined_at   TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  left_at     TIMESTAMPTZ,
  last_read_at TIMESTAMPTZ,
  is_muted    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT chat_room_members_room_user_unique UNIQUE (room_id, user_id)
);

CREATE TABLE public.messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id     UUID NOT NULL REFERENCES public.chat_rooms (id) ON DELETE CASCADE,
  sender_id   UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  message_type message_type NOT NULL DEFAULT 'text',
  body        TEXT CHECK (body IS NULL OR char_length(body) <= 10000),
  media_id    UUID REFERENCES public.media (id) ON DELETE SET NULL,
  reply_to_id UUID REFERENCES public.messages (id) ON DELETE SET NULL,
  is_edited   BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT messages_content_check CHECK (
    body IS NOT NULL OR media_id IS NOT NULL
  )
);

CREATE INDEX idx_chat_rooms_mohalla ON public.chat_rooms (mohalla_id, last_message_at DESC NULLS LAST)
  WHERE is_archived = FALSE;
CREATE INDEX idx_chat_rooms_created_by ON public.chat_rooms (created_by, created_at DESC);

CREATE INDEX idx_chat_room_members_user ON public.chat_room_members (user_id)
  WHERE left_at IS NULL;
CREATE INDEX idx_chat_room_members_room ON public.chat_room_members (room_id)
  WHERE left_at IS NULL;

CREATE INDEX idx_messages_room_created ON public.messages (room_id, created_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_messages_sender ON public.messages (sender_id, created_at DESC);
CREATE INDEX idx_messages_created_brin ON public.messages USING brin (created_at);

CREATE TRIGGER trg_chat_rooms_updated_at
  BEFORE UPDATE ON public.chat_rooms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_chat_room_members_updated_at
  BEFORE UPDATE ON public.chat_room_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_messages_updated_at
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMENT ON TABLE public.chat_rooms IS 'Direct and group chat rooms scoped to a mohalla';
COMMENT ON TABLE public.chat_room_members IS 'Participants in chat rooms with read receipts';
COMMENT ON TABLE public.messages IS 'Chat messages — partition-ready by created_at at scale';
