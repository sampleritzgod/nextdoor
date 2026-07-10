-- =============================================================================
-- Mohalla Connect — Migration 00007: Events, Alerts, Polls
-- =============================================================================

CREATE TABLE public.events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id      UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  organizer_id    UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  post_id         UUID REFERENCES public.posts (id) ON DELETE SET NULL,
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  description     TEXT,
  location        TEXT,
  location_url    TEXT,
  starts_at       TIMESTAMPTZ NOT NULL,
  ends_at         TIMESTAMPTZ,
  status          event_status NOT NULL DEFAULT 'draft',
  max_attendees   INTEGER CHECK (max_attendees IS NULL OR max_attendees > 0),
  attendee_count  INTEGER NOT NULL DEFAULT 0 CHECK (attendee_count >= 0),
  cover_media_id  UUID REFERENCES public.media (id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT events_ends_after_starts CHECK (
    ends_at IS NULL OR ends_at > starts_at
  )
);

CREATE TABLE public.alerts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id      UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  author_id       UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  post_id         UUID REFERENCES public.posts (id) ON DELETE SET NULL,
  alert_type      alert_type NOT NULL,
  severity        alert_severity NOT NULL DEFAULT 'info',
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  body            TEXT NOT NULL CHECK (char_length(body) BETWEEN 10 AND 5000),
  expires_at      TIMESTAMPTZ,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  acknowledged_count INTEGER NOT NULL DEFAULT 0 CHECK (acknowledged_count >= 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.polls (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id         UUID NOT NULL UNIQUE REFERENCES public.posts (id) ON DELETE CASCADE,
  mohalla_id      UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  question        TEXT NOT NULL CHECK (char_length(question) BETWEEN 5 AND 500),
  status          poll_status NOT NULL DEFAULT 'active',
  allow_multiple  BOOLEAN NOT NULL DEFAULT FALSE,
  ends_at         TIMESTAMPTZ,
  total_votes     INTEGER NOT NULL DEFAULT 0 CHECK (total_votes >= 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.poll_options (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id     UUID NOT NULL REFERENCES public.polls (id) ON DELETE CASCADE,
  option_text TEXT NOT NULL CHECK (char_length(option_text) BETWEEN 1 AND 200),
  vote_count  INTEGER NOT NULL DEFAULT 0 CHECK (vote_count >= 0),
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.votes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id     UUID NOT NULL REFERENCES public.polls (id) ON DELETE CASCADE,
  option_id   UUID NOT NULL REFERENCES public.poll_options (id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT votes_poll_user_option_unique UNIQUE (poll_id, user_id, option_id)
);

-- Extend bookmarks for events
ALTER TABLE public.bookmarks
  ADD CONSTRAINT bookmarks_event_fk
    FOREIGN KEY (event_id) REFERENCES public.events (id) ON DELETE CASCADE,
  ADD CONSTRAINT bookmarks_event_check CHECK (
    bookmarkable_type <> 'event' OR event_id IS NOT NULL
  );

CREATE UNIQUE INDEX idx_bookmarks_user_event
  ON public.bookmarks (user_id, event_id)
  WHERE event_id IS NOT NULL;

-- Note: do not use now() in index predicates (must be IMMUTABLE).
CREATE INDEX idx_events_mohalla_upcoming ON public.events (mohalla_id, starts_at ASC)
  WHERE status = 'published';
CREATE INDEX idx_events_organizer ON public.events (organizer_id, created_at DESC);
CREATE INDEX idx_events_starts_brin ON public.events USING brin (starts_at);

CREATE INDEX idx_alerts_mohalla_active ON public.alerts (mohalla_id, created_at DESC)
  WHERE is_active = TRUE;
CREATE INDEX idx_alerts_severity ON public.alerts (mohalla_id, severity, created_at DESC)
  WHERE is_active = TRUE;
CREATE INDEX idx_alerts_type ON public.alerts (mohalla_id, alert_type, created_at DESC);

CREATE INDEX idx_polls_mohalla ON public.polls (mohalla_id, status, created_at DESC);
CREATE INDEX idx_poll_options_poll ON public.poll_options (poll_id, sort_order);
CREATE INDEX idx_votes_poll ON public.votes (poll_id);
CREATE INDEX idx_votes_user ON public.votes (user_id, created_at DESC);

CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_alerts_updated_at
  BEFORE UPDATE ON public.alerts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_polls_updated_at
  BEFORE UPDATE ON public.polls
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMENT ON TABLE public.events IS 'Community events and gatherings';
COMMENT ON TABLE public.alerts IS 'Safety and utility alerts for mohallas';
COMMENT ON TABLE public.polls IS 'Polls attached 1:1 to feed posts';
