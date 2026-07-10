-- =============================================================================
-- Mohalla Connect — Migration 00005: Media
-- =============================================================================

CREATE TABLE public.media (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  uploader_id       UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  mohalla_id        UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  media_type        media_type NOT NULL,
  storage_path      TEXT NOT NULL,
  public_url        TEXT,
  mime_type         TEXT NOT NULL,
  file_size_bytes   BIGINT NOT NULL CHECK (file_size_bytes > 0),
  width             INTEGER CHECK (width IS NULL OR width > 0),
  height            INTEGER CHECK (height IS NULL OR height > 0),
  duration_seconds  INTEGER CHECK (duration_seconds IS NULL OR duration_seconds > 0),
  blurhash          TEXT,
  metadata          JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT media_storage_path_unique UNIQUE (storage_path)
);

CREATE TABLE public.post_media (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id     UUID NOT NULL REFERENCES public.posts (id) ON DELETE CASCADE,
  media_id    UUID NOT NULL REFERENCES public.media (id) ON DELETE CASCADE,
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT post_media_post_media_unique UNIQUE (post_id, media_id)
);

CREATE INDEX idx_media_uploader ON public.media (uploader_id, created_at DESC);
CREATE INDEX idx_media_mohalla ON public.media (mohalla_id, created_at DESC);
CREATE INDEX idx_media_type ON public.media (media_type, created_at DESC);
CREATE INDEX idx_media_created_brin ON public.media USING brin (created_at);

CREATE INDEX idx_post_media_post ON public.post_media (post_id, sort_order);
CREATE INDEX idx_post_media_media ON public.post_media (media_id);

COMMENT ON TABLE public.media IS 'Uploaded files stored in object storage';
COMMENT ON TABLE public.post_media IS 'Many-to-many junction between posts and media';
