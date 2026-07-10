-- =============================================================================
-- Mohalla Connect — Migration 00004: Posts, Comments, Reactions, Saved
-- =============================================================================

CREATE TABLE public.posts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id      UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  author_id       UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  post_type       post_type NOT NULL DEFAULT 'general',
  title           TEXT CHECK (title IS NULL OR char_length(title) <= 200),
  body            TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 10000),
  visibility      post_visibility NOT NULL DEFAULT 'mohalla',
  is_pinned       BOOLEAN NOT NULL DEFAULT FALSE,
  is_locked       BOOLEAN NOT NULL DEFAULT FALSE,
  comment_count   INTEGER NOT NULL DEFAULT 0 CHECK (comment_count >= 0),
  reaction_count  INTEGER NOT NULL DEFAULT 0 CHECK (reaction_count >= 0),
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_at    TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT posts_author_mohalla_check CHECK (
    -- Enforced at application/trigger level; index supports lookup
    mohalla_id IS NOT NULL
  )
);

CREATE TABLE public.comments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id         UUID NOT NULL REFERENCES public.posts (id) ON DELETE CASCADE,
  parent_id       UUID REFERENCES public.comments (id) ON DELETE CASCADE,
  author_id       UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  body            TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  reaction_count  INTEGER NOT NULL DEFAULT 0 CHECK (reaction_count >= 0),
  depth           SMALLINT NOT NULL DEFAULT 0 CHECK (depth BETWEEN 0 AND 5),
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.reactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  reactable_type  reactable_type NOT NULL,
  post_id         UUID REFERENCES public.posts (id) ON DELETE CASCADE,
  comment_id      UUID REFERENCES public.comments (id) ON DELETE CASCADE,
  reaction_type   reaction_type NOT NULL DEFAULT 'like',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT reactions_target_check CHECK (
    (reactable_type = 'post' AND post_id IS NOT NULL AND comment_id IS NULL)
    OR (reactable_type = 'comment' AND comment_id IS NOT NULL AND post_id IS NULL)
  )
);

CREATE UNIQUE INDEX idx_reactions_user_post_unique
  ON public.reactions (user_id, post_id)
  WHERE post_id IS NOT NULL;

CREATE UNIQUE INDEX idx_reactions_user_comment_unique
  ON public.reactions (user_id, comment_id)
  WHERE comment_id IS NOT NULL;

CREATE TABLE public.saved_posts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  post_id     UUID NOT NULL REFERENCES public.posts (id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT saved_posts_user_post_unique UNIQUE (user_id, post_id)
);

CREATE TABLE public.bookmarks (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  bookmarkable_type   bookmarkable_type NOT NULL,
  post_id             UUID REFERENCES public.posts (id) ON DELETE CASCADE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT bookmarks_post_required CHECK (
    bookmarkable_type <> 'post' OR post_id IS NOT NULL
  )
);

CREATE UNIQUE INDEX idx_bookmarks_user_post_unique
  ON public.bookmarks (user_id, post_id)
  WHERE post_id IS NOT NULL;

-- Indexes — optimized for feed queries at scale
CREATE INDEX idx_posts_mohalla_feed ON public.posts (mohalla_id, published_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_mohalla_type ON public.posts (mohalla_id, post_type, published_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_author ON public.posts (author_id, created_at DESC);
CREATE INDEX idx_posts_pinned ON public.posts (mohalla_id, is_pinned, published_at DESC)
  WHERE is_pinned = TRUE AND deleted_at IS NULL;
CREATE INDEX idx_posts_created_brin ON public.posts USING brin (created_at);

CREATE INDEX idx_comments_post_created ON public.comments (post_id, created_at ASC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_comments_parent ON public.comments (parent_id)
  WHERE parent_id IS NOT NULL;
CREATE INDEX idx_comments_author ON public.comments (author_id, created_at DESC);

CREATE INDEX idx_reactions_post ON public.reactions (post_id) WHERE post_id IS NOT NULL;
CREATE INDEX idx_reactions_comment ON public.reactions (comment_id) WHERE comment_id IS NOT NULL;
CREATE INDEX idx_reactions_user ON public.reactions (user_id, created_at DESC);

CREATE INDEX idx_saved_posts_user ON public.saved_posts (user_id, created_at DESC);
CREATE INDEX idx_bookmarks_user ON public.bookmarks (user_id, bookmarkable_type, created_at DESC);

-- Triggers
CREATE TRIGGER trg_posts_updated_at
  BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_comments_updated_at
  BEFORE UPDATE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMENT ON TABLE public.posts IS 'Neighborhood feed posts — partition-ready by created_at at scale';
COMMENT ON TABLE public.comments IS 'Threaded comments on posts (max depth 5)';
COMMENT ON TABLE public.reactions IS 'Polymorphic reactions on posts and comments';
