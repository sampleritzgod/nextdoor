-- =============================================================================
-- HomeCircle CLEAN INSTALL
-- Fixes:
--  1) now() removed from index predicate
--  2) is_approved_member() zero-arg overload
--  3) DROP legacy mohalla policies before dropping get_user_mohalla_id()
-- Run this WHOLE file once in Supabase SQL Editor.
-- Project: whcyhnpcolygkvzlxmne
-- =============================================================================

DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO postgres;
GRANT ALL ON SCHEMA public TO public;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres, anon, authenticated, service_role;


-- ############################################################################
-- FILE: 00001_extensions_enums.sql
-- ############################################################################

-- =============================================================================
-- Mohalla Connect — Migration 00001: Extensions & Enums
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ── Membership & identity ────────────────────────────────────────────────────
CREATE TYPE member_role AS ENUM ('member', 'moderator', 'admin');
CREATE TYPE member_status AS ENUM ('pending', 'active', 'suspended', 'banned');
CREATE TYPE verification_status AS ENUM ('unverified', 'pending', 'verified', 'rejected');

-- ── Content ────────────────────────────────────────────────────────────────────
CREATE TYPE post_type AS ENUM (
  'general',
  'question',
  'recommendation',
  'announcement',
  'poll',
  'marketplace',
  'event',
  'alert',
  'lost_found'
);
CREATE TYPE post_visibility AS ENUM ('mohalla', 'connections', 'private');
CREATE TYPE reaction_type AS ENUM ('like', 'love', 'helpful', 'celebrate', 'support');
CREATE TYPE reactable_type AS ENUM ('post', 'comment');

-- ── Marketplace ────────────────────────────────────────────────────────────────
CREATE TYPE marketplace_condition AS ENUM ('new', 'like_new', 'good', 'fair', 'for_parts');
CREATE TYPE marketplace_status AS ENUM ('draft', 'active', 'reserved', 'sold', 'removed');

-- ── Events & alerts ────────────────────────────────────────────────────────────
CREATE TYPE event_status AS ENUM ('draft', 'published', 'cancelled', 'completed');
CREATE TYPE alert_type AS ENUM ('safety', 'utility', 'traffic', 'weather', 'crime', 'other');
CREATE TYPE alert_severity AS ENUM ('info', 'warning', 'critical');

-- ── Polls ──────────────────────────────────────────────────────────────────────
CREATE TYPE poll_status AS ENUM ('active', 'closed', 'cancelled');

-- ── Jobs & services ────────────────────────────────────────────────────────────
CREATE TYPE job_type AS ENUM ('full_time', 'part_time', 'contract', 'gig', 'volunteer', 'internship');
CREATE TYPE job_status AS ENUM ('open', 'filled', 'closed', 'expired');
CREATE TYPE service_category AS ENUM (
  'home_repair',
  'cleaning',
  'tutoring',
  'pet_care',
  'delivery',
  'beauty',
  'health',
  'tech',
  'cooking',
  'other'
);
CREATE TYPE business_category AS ENUM (
  'grocery',
  'restaurant',
  'pharmacy',
  'salon',
  'clinic',
  'education',
  'retail',
  'services',
  'other'
);

-- ── Messaging ─────────────────────────────────────────────────────────────────
CREATE TYPE chat_room_type AS ENUM ('direct', 'group');
CREATE TYPE message_type AS ENUM ('text', 'image', 'video', 'file', 'system');

-- ── Notifications ───────────────────────────────────────────────────────────────
CREATE TYPE notification_type AS ENUM (
  'post_comment',
  'post_reaction',
  'mention',
  'alert',
  'event_reminder',
  'marketplace_inquiry',
  'message',
  'moderation',
  'system',
  'welcome'
);

-- ── Bookmarks & reports ─────────────────────────────────────────────────────────
CREATE TYPE bookmarkable_type AS ENUM ('post', 'business', 'service', 'marketplace_item', 'event');
CREATE TYPE reportable_type AS ENUM (
  'post',
  'comment',
  'user',
  'marketplace_item',
  'message',
  'business',
  'service'
);
CREATE TYPE report_reason AS ENUM (
  'spam',
  'harassment',
  'hate_speech',
  'misinformation',
  'scam',
  'inappropriate',
  'impersonation',
  'other'
);
CREATE TYPE report_status AS ENUM ('pending', 'under_review', 'resolved', 'dismissed');

-- ── Moderation ──────────────────────────────────────────────────────────────────
CREATE TYPE moderation_status AS ENUM ('pending', 'in_review', 'resolved', 'escalated');
CREATE TYPE moderation_action AS ENUM (
  'none',
  'warn',
  'content_removed',
  'user_suspended',
  'user_banned',
  'dismissed'
);

-- ── Media ───────────────────────────────────────────────────────────────────────
CREATE TYPE media_type AS ENUM ('image', 'video', 'audio', 'document');

-- ── Reviews ─────────────────────────────────────────────────────────────────────
CREATE TYPE reviewable_type AS ENUM ('business', 'service');


-- ############################################################################
-- FILE: 00002_functions.sql
-- ############################################################################

-- =============================================================================
-- Mohalla Connect — Migration 00002: Utility Functions
-- =============================================================================

-- Automatically maintain updated_at on row modification
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- Immutable audit log writer
CREATE OR REPLACE FUNCTION public.write_audit_log(
  p_actor_id UUID,
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id UUID,
  p_mohalla_id UUID DEFAULT NULL,
  p_old_data JSONB DEFAULT NULL,
  p_new_data JSONB DEFAULT NULL,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_log_id UUID;
BEGIN
  INSERT INTO public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    mohalla_id,
    old_data,
    new_data,
    ip_address,
    user_agent
  ) VALUES (
    p_actor_id,
    p_action,
    p_entity_type,
    p_entity_id,
    p_mohalla_id,
    p_old_data,
    p_new_data,
    p_ip_address,
    p_user_agent
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

-- Enforce single-mohalla membership consistency between profiles and mohalla_members
CREATE OR REPLACE FUNCTION public.enforce_single_mohalla_membership()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN
    IF NEW.mohalla_id IS NULL THEN
      RAISE EXCEPTION 'Every user must belong to exactly one mohalla';
    END IF;
  ELSIF TG_TABLE_NAME = 'mohalla_members' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = NEW.user_id
        AND p.mohalla_id = NEW.mohalla_id
    ) THEN
      RAISE EXCEPTION 'mohalla_members.mohalla_id must match profiles.mohalla_id';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Increment / decrement denormalized counters safely
CREATE OR REPLACE FUNCTION public.adjust_counter(
  p_table REGCLASS,
  p_id UUID,
  p_column TEXT,
  p_delta INT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  EXECUTE format(
    'UPDATE %s SET %I = GREATEST(0, %I + $1) WHERE id = $2',
    p_table,
    p_column,
    p_column
  )
  USING p_delta, p_id;
END;
$$;

-- Slugify helper for mohalla slugs
CREATE OR REPLACE FUNCTION public.slugify(input TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT trim(both '-' FROM regexp_replace(lower(trim(input)), '[^a-z0-9]+', '-', 'g'));
$$;

COMMENT ON FUNCTION public.set_updated_at() IS 'Trigger function: sets updated_at to current UTC timestamp';
COMMENT ON FUNCTION public.write_audit_log IS 'Inserts an immutable audit log entry';
COMMENT ON FUNCTION public.enforce_single_mohalla_membership IS 'Ensures profiles and mohalla_members stay in sync';


-- ############################################################################
-- FILE: 00003_core_mohalla_profiles.sql
-- ############################################################################

-- =============================================================================
-- Mohalla Connect — Migration 00003: Core — Mohallas, Profiles, Members
-- =============================================================================

CREATE TABLE public.mohallas (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  slug            CITEXT NOT NULL,
  description     TEXT,
  city            TEXT NOT NULL,
  state           TEXT NOT NULL,
  pincode         TEXT NOT NULL CHECK (pincode ~ '^\d{6}$'),
  latitude        NUMERIC(10, 7),
  longitude       NUMERIC(10, 7),
  boundary        JSONB,
  member_count    INTEGER NOT NULL DEFAULT 0 CHECK (member_count >= 0),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  settings        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT mohallas_slug_unique UNIQUE (slug),
  CONSTRAINT mohallas_name_city_unique UNIQUE (name, city, pincode),
  CONSTRAINT mohallas_coords_check CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
  )
);

CREATE TABLE public.profiles (
  id                    UUID PRIMARY KEY,
  mohalla_id            UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE RESTRICT,
  display_name          TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 80),
  avatar_url            TEXT,
  bio                   TEXT CHECK (char_length(bio) <= 500),
  phone                 TEXT,
  email                 CITEXT,
  address_line          TEXT,
  unit_number           TEXT,
  is_verified           BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status   verification_status NOT NULL DEFAULT 'unverified',
  privacy_settings      JSONB NOT NULL DEFAULT '{"show_phone": false, "show_email": false}'::jsonb,
  last_seen_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT profiles_email_format CHECK (
    email IS NULL OR email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
  )
);

-- Supabase: link profiles to auth.users when auth schema exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.schemata WHERE schema_name = 'auth'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_auth_user_fk
      FOREIGN KEY (id) REFERENCES auth.users (id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE TABLE public.mohalla_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id  UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  role        member_role NOT NULL DEFAULT 'member',
  status      member_status NOT NULL DEFAULT 'pending',
  joined_at   TIMESTAMPTZ,
  invited_by  UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  -- Each user belongs to exactly one mohalla
  CONSTRAINT mohalla_members_user_unique UNIQUE (user_id),
  CONSTRAINT mohalla_members_mohalla_user_unique UNIQUE (mohalla_id, user_id)
);

-- Indexes
CREATE INDEX idx_mohallas_city_state ON public.mohallas (city, state) WHERE is_active = TRUE;
CREATE INDEX idx_mohallas_slug ON public.mohallas (slug);
CREATE INDEX idx_mohallas_location ON public.mohallas (latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
CREATE INDEX idx_mohallas_active ON public.mohallas (is_active, created_at DESC);

CREATE INDEX idx_profiles_mohalla_id ON public.profiles (mohalla_id);
CREATE INDEX idx_profiles_display_name_trgm ON public.profiles USING gin (display_name gin_trgm_ops);
CREATE INDEX idx_profiles_verified ON public.profiles (mohalla_id, is_verified)
  WHERE is_verified = TRUE;

CREATE INDEX idx_mohalla_members_mohalla_status ON public.mohalla_members (mohalla_id, status);
CREATE INDEX idx_mohalla_members_role ON public.mohalla_members (mohalla_id, role)
  WHERE status = 'active';

-- Triggers
CREATE TRIGGER trg_mohallas_updated_at
  BEFORE UPDATE ON public.mohallas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_profiles_single_mohalla
  BEFORE INSERT OR UPDATE OF mohalla_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_mohalla_membership();

CREATE TRIGGER trg_mohalla_members_updated_at
  BEFORE UPDATE ON public.mohalla_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_mohalla_members_sync
  BEFORE INSERT OR UPDATE ON public.mohalla_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_mohalla_membership();

COMMENT ON TABLE public.mohallas IS 'Geographic neighborhood communities';
COMMENT ON TABLE public.profiles IS 'User profiles — each user belongs to exactly one mohalla';
COMMENT ON TABLE public.mohalla_members IS 'Membership records with role and status';


-- ############################################################################
-- FILE: 00004_posts_social.sql
-- ############################################################################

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


-- ############################################################################
-- FILE: 00005_media.sql
-- ############################################################################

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


-- ############################################################################
-- FILE: 00006_marketplace.sql
-- ############################################################################

-- =============================================================================
-- Mohalla Connect — Migration 00006: Marketplace
-- =============================================================================

CREATE TABLE public.marketplace_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id      UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  seller_id       UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  post_id         UUID REFERENCES public.posts (id) ON DELETE SET NULL,
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  description     TEXT NOT NULL CHECK (char_length(description) BETWEEN 10 AND 5000),
  price_paise     BIGINT NOT NULL CHECK (price_paise >= 0),
  currency        CHAR(3) NOT NULL DEFAULT 'INR',
  condition       marketplace_condition NOT NULL DEFAULT 'good',
  status          marketplace_status NOT NULL DEFAULT 'draft',
  category        TEXT,
  location_notes  TEXT,
  is_negotiable   BOOLEAN NOT NULL DEFAULT TRUE,
  view_count      INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  sold_at         TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.marketplace_images (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id     UUID NOT NULL REFERENCES public.marketplace_items (id) ON DELETE CASCADE,
  media_id    UUID NOT NULL REFERENCES public.media (id) ON DELETE CASCADE,
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  is_cover    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT marketplace_images_item_media_unique UNIQUE (item_id, media_id)
);

-- Extend bookmarks for marketplace items
ALTER TABLE public.bookmarks
  ADD COLUMN marketplace_item_id UUID REFERENCES public.marketplace_items (id) ON DELETE CASCADE,
  ADD COLUMN business_id UUID,
  ADD COLUMN service_id UUID,
  ADD COLUMN event_id UUID,
  ADD CONSTRAINT bookmarks_marketplace_check CHECK (
    bookmarkable_type <> 'marketplace_item' OR marketplace_item_id IS NOT NULL
  );

CREATE UNIQUE INDEX idx_bookmarks_user_marketplace
  ON public.bookmarks (user_id, marketplace_item_id)
  WHERE marketplace_item_id IS NOT NULL;

CREATE INDEX idx_marketplace_mohalla_active ON public.marketplace_items (mohalla_id, created_at DESC)
  WHERE status = 'active' AND deleted_at IS NULL;
CREATE INDEX idx_marketplace_seller ON public.marketplace_items (seller_id, status, created_at DESC);
CREATE INDEX idx_marketplace_price ON public.marketplace_items (mohalla_id, price_paise)
  WHERE status = 'active' AND deleted_at IS NULL;
CREATE INDEX idx_marketplace_category ON public.marketplace_items (mohalla_id, category, created_at DESC)
  WHERE status = 'active' AND deleted_at IS NULL;
CREATE INDEX idx_marketplace_status ON public.marketplace_items (status, updated_at DESC);

CREATE INDEX idx_marketplace_images_item ON public.marketplace_images (item_id, sort_order);
CREATE INDEX idx_marketplace_images_cover ON public.marketplace_images (item_id)
  WHERE is_cover = TRUE;

CREATE TRIGGER trg_marketplace_items_updated_at
  BEFORE UPDATE ON public.marketplace_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMENT ON TABLE public.marketplace_items IS 'Local buy/sell listings — prices stored in paise (INR smallest unit)';
COMMENT ON TABLE public.marketplace_images IS 'Product images linked to marketplace listings';


-- ############################################################################
-- FILE: 00007_events_alerts_polls.sql
-- ############################################################################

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


-- ############################################################################
-- FILE: 00008_jobs_services_businesses.sql
-- ############################################################################

-- =============================================================================
-- Mohalla Connect — Migration 00008: Jobs, Services, Businesses, Reviews
-- =============================================================================

CREATE TABLE public.jobs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id        UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  poster_id         UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  post_id           UUID REFERENCES public.posts (id) ON DELETE SET NULL,
  title             TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  description       TEXT NOT NULL CHECK (char_length(description) BETWEEN 20 AND 10000),
  job_type          job_type NOT NULL DEFAULT 'gig',
  status            job_status NOT NULL DEFAULT 'open',
  compensation_text TEXT,
  contact_method    TEXT,
  location_notes    TEXT,
  expires_at        TIMESTAMPTZ,
  application_count INTEGER NOT NULL DEFAULT 0 CHECK (application_count >= 0),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.services (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id      UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  provider_id     UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  description     TEXT NOT NULL CHECK (char_length(description) BETWEEN 20 AND 5000),
  category        service_category NOT NULL DEFAULT 'other',
  price_text      TEXT,
  is_available    BOOLEAN NOT NULL DEFAULT TRUE,
  rating_avg      NUMERIC(3, 2) NOT NULL DEFAULT 0 CHECK (rating_avg BETWEEN 0 AND 5),
  review_count    INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  cover_media_id  UUID REFERENCES public.media (id) ON DELETE SET NULL,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.businesses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id      UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  owner_id        UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  name            TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 200),
  description     TEXT CHECK (description IS NULL OR char_length(description) <= 5000),
  category        business_category NOT NULL DEFAULT 'other',
  phone           TEXT,
  email           CITEXT,
  website         TEXT,
  address         TEXT,
  hours           JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_verified     BOOLEAN NOT NULL DEFAULT FALSE,
  rating_avg      NUMERIC(3, 2) NOT NULL DEFAULT 0 CHECK (rating_avg BETWEEN 0 AND 5),
  review_count    INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  cover_media_id  UUID REFERENCES public.media (id) ON DELETE SET NULL,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.reviews (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewer_id       UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  reviewable_type   reviewable_type NOT NULL,
  business_id       UUID REFERENCES public.businesses (id) ON DELETE CASCADE,
  service_id        UUID REFERENCES public.services (id) ON DELETE CASCADE,
  rating            SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body              TEXT CHECK (body IS NULL OR char_length(body) <= 2000),
  is_visible        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT reviews_target_check CHECK (
    (reviewable_type = 'business' AND business_id IS NOT NULL AND service_id IS NULL)
    OR (reviewable_type = 'service' AND service_id IS NOT NULL AND business_id IS NULL)
  )
);

-- Extend bookmarks for businesses and services
ALTER TABLE public.bookmarks
  ADD CONSTRAINT bookmarks_business_fk
    FOREIGN KEY (business_id) REFERENCES public.businesses (id) ON DELETE CASCADE,
  ADD CONSTRAINT bookmarks_service_fk
    FOREIGN KEY (service_id) REFERENCES public.services (id) ON DELETE CASCADE,
  ADD CONSTRAINT bookmarks_business_check CHECK (
    bookmarkable_type <> 'business' OR business_id IS NOT NULL
  ),
  ADD CONSTRAINT bookmarks_service_check CHECK (
    bookmarkable_type <> 'service' OR service_id IS NOT NULL
  );

CREATE UNIQUE INDEX idx_reviews_reviewer_business
  ON public.reviews (reviewer_id, business_id)
  WHERE business_id IS NOT NULL;

CREATE UNIQUE INDEX idx_reviews_reviewer_service
  ON public.reviews (reviewer_id, service_id)
  WHERE service_id IS NOT NULL;

CREATE UNIQUE INDEX idx_bookmarks_user_business
  ON public.bookmarks (user_id, business_id)
  WHERE business_id IS NOT NULL;

CREATE UNIQUE INDEX idx_bookmarks_user_service
  ON public.bookmarks (user_id, service_id)
  WHERE service_id IS NOT NULL;

CREATE INDEX idx_jobs_mohalla_open ON public.jobs (mohalla_id, created_at DESC)
  WHERE status = 'open';
CREATE INDEX idx_jobs_poster ON public.jobs (poster_id, status, created_at DESC);
CREATE INDEX idx_jobs_type ON public.jobs (mohalla_id, job_type, created_at DESC)
  WHERE status = 'open';

CREATE INDEX idx_services_mohalla ON public.services (mohalla_id, category, created_at DESC)
  WHERE deleted_at IS NULL AND is_available = TRUE;
CREATE INDEX idx_services_provider ON public.services (provider_id, created_at DESC);
CREATE INDEX idx_services_rating ON public.services (mohalla_id, rating_avg DESC)
  WHERE deleted_at IS NULL AND review_count > 0;

CREATE INDEX idx_businesses_mohalla ON public.businesses (mohalla_id, category, created_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_businesses_owner ON public.businesses (owner_id, created_at DESC);
CREATE INDEX idx_businesses_verified ON public.businesses (mohalla_id, is_verified, rating_avg DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_businesses_name_trgm ON public.businesses USING gin (name gin_trgm_ops);

CREATE INDEX idx_reviews_business ON public.reviews (business_id, created_at DESC)
  WHERE is_visible = TRUE;
CREATE INDEX idx_reviews_service ON public.reviews (service_id, created_at DESC)
  WHERE is_visible = TRUE;

CREATE TRIGGER trg_jobs_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_businesses_updated_at
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMENT ON TABLE public.jobs IS 'Local job postings within a mohalla';
COMMENT ON TABLE public.services IS 'Neighborhood services offered by residents';
COMMENT ON TABLE public.businesses IS 'Local business directory entries';
COMMENT ON TABLE public.reviews IS 'Ratings and reviews for businesses and services';


-- ############################################################################
-- FILE: 00009_messaging.sql
-- ############################################################################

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


-- ############################################################################
-- FILE: 00010_notifications.sql
-- ############################################################################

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


-- ############################################################################
-- FILE: 00011_moderation_audit.sql
-- ############################################################################

-- =============================================================================
-- Mohalla Connect — Migration 00011: Reports, Moderation, Audit
-- =============================================================================

CREATE TABLE public.reports (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id         UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  mohalla_id          UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  reportable_type     reportable_type NOT NULL,
  post_id             UUID REFERENCES public.posts (id) ON DELETE SET NULL,
  comment_id          UUID REFERENCES public.comments (id) ON DELETE SET NULL,
  reported_user_id    UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  marketplace_item_id UUID REFERENCES public.marketplace_items (id) ON DELETE SET NULL,
  message_id          UUID REFERENCES public.messages (id) ON DELETE SET NULL,
  business_id         UUID REFERENCES public.businesses (id) ON DELETE SET NULL,
  service_id          UUID REFERENCES public.services (id) ON DELETE SET NULL,
  reason              report_reason NOT NULL,
  details             TEXT CHECK (details IS NULL OR char_length(details) <= 2000),
  status              report_status NOT NULL DEFAULT 'pending',
  reviewed_by         UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at         TIMESTAMPTZ,
  resolution_notes    TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT reports_target_check CHECK (
    (reportable_type = 'post' AND post_id IS NOT NULL)
    OR (reportable_type = 'comment' AND comment_id IS NOT NULL)
    OR (reportable_type = 'user' AND reported_user_id IS NOT NULL)
    OR (reportable_type = 'marketplace_item' AND marketplace_item_id IS NOT NULL)
    OR (reportable_type = 'message' AND message_id IS NOT NULL)
    OR (reportable_type = 'business' AND business_id IS NOT NULL)
    OR (reportable_type = 'service' AND service_id IS NOT NULL)
  )
);

CREATE TABLE public.moderation_queue (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id       UUID REFERENCES public.reports (id) ON DELETE SET NULL,
  mohalla_id      UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  target_type     reportable_type NOT NULL,
  target_id       UUID NOT NULL,
  priority        SMALLINT NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 10),
  assigned_to     UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  status          moderation_status NOT NULL DEFAULT 'pending',
  action_taken    moderation_action NOT NULL DEFAULT 'none',
  notes           TEXT,
  resolved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.audit_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id      UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  action        TEXT NOT NULL,
  entity_type   TEXT NOT NULL,
  entity_id     UUID NOT NULL,
  mohalla_id    UUID REFERENCES public.mohallas (id) ON DELETE SET NULL,
  old_data      JSONB,
  new_data      JSONB,
  ip_address    INET,
  user_agent    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_reports_mohalla_status ON public.reports (mohalla_id, status, created_at DESC);
CREATE INDEX idx_reports_reporter ON public.reports (reporter_id, created_at DESC);
CREATE INDEX idx_reports_pending ON public.reports (status, created_at ASC)
  WHERE status = 'pending';

CREATE INDEX idx_moderation_queue_mohalla ON public.moderation_queue (mohalla_id, status, priority DESC, created_at ASC);
CREATE INDEX idx_moderation_queue_assigned ON public.moderation_queue (assigned_to, status)
  WHERE assigned_to IS NOT NULL AND status IN ('pending', 'in_review');
CREATE INDEX idx_moderation_queue_target ON public.moderation_queue (target_type, target_id);

CREATE INDEX idx_audit_logs_entity ON public.audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_logs_actor ON public.audit_logs (actor_id, created_at DESC)
  WHERE actor_id IS NOT NULL;
CREATE INDEX idx_audit_logs_mohalla ON public.audit_logs (mohalla_id, created_at DESC)
  WHERE mohalla_id IS NOT NULL;
CREATE INDEX idx_audit_logs_created_brin ON public.audit_logs USING brin (created_at);

CREATE TRIGGER trg_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_moderation_queue_updated_at
  BEFORE UPDATE ON public.moderation_queue
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMENT ON TABLE public.reports IS 'User-submitted content and behavior reports';
COMMENT ON TABLE public.moderation_queue IS 'Moderation workflow queue for admins and moderators';
COMMENT ON TABLE public.audit_logs IS 'Immutable audit trail — append-only, no updated_at';


-- ############################################################################
-- FILE: 00012_triggers.sql
-- ############################################################################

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


-- ############################################################################
-- FILE: 00013_views.sql
-- ############################################################################

-- =============================================================================
-- Mohalla Connect — Migration 00013: Views
-- =============================================================================

-- Active mohalla feed with author info
CREATE OR REPLACE VIEW public.v_feed_posts AS
SELECT
  p.id,
  p.mohalla_id,
  p.author_id,
  pr.display_name AS author_name,
  pr.avatar_url AS author_avatar,
  pr.is_verified AS author_verified,
  p.post_type,
  p.title,
  p.body,
  p.visibility,
  p.is_pinned,
  p.is_locked,
  p.comment_count,
  p.reaction_count,
  p.metadata,
  p.published_at,
  p.created_at,
  p.updated_at
FROM public.posts p
JOIN public.profiles pr ON pr.id = p.author_id
WHERE p.deleted_at IS NULL
  AND p.visibility = 'mohalla';

-- Mohalla member directory
CREATE OR REPLACE VIEW public.v_mohalla_members AS
SELECT
  mm.id AS membership_id,
  mm.mohalla_id,
  m.name AS mohalla_name,
  mm.user_id,
  p.display_name,
  p.avatar_url,
  p.is_verified,
  mm.role,
  mm.status,
  mm.joined_at,
  p.last_seen_at
FROM public.mohalla_members mm
JOIN public.profiles p ON p.id = mm.user_id
JOIN public.mohallas m ON m.id = mm.mohalla_id
WHERE mm.status = 'active';

-- Active marketplace listings with seller info
CREATE OR REPLACE VIEW public.v_marketplace_listings AS
SELECT
  mi.id,
  mi.mohalla_id,
  mi.seller_id,
  p.display_name AS seller_name,
  p.avatar_url AS seller_avatar,
  mi.title,
  mi.description,
  mi.price_paise,
  mi.currency,
  mi.condition,
  mi.status,
  mi.category,
  mi.is_negotiable,
  mi.view_count,
  mi.created_at,
  mi.updated_at,
  (
    SELECT json_agg(
      json_build_object(
        'id', mg.id,
        'media_id', mg.media_id,
        'public_url', med.public_url,
        'sort_order', mg.sort_order,
        'is_cover', mg.is_cover
      ) ORDER BY mg.sort_order
    )
    FROM public.marketplace_images mg
    JOIN public.media med ON med.id = mg.media_id
    WHERE mg.item_id = mi.id
  ) AS images
FROM public.marketplace_items mi
JOIN public.profiles p ON p.id = mi.seller_id
WHERE mi.status = 'active'
  AND mi.deleted_at IS NULL;

-- Active alerts summary
CREATE OR REPLACE VIEW public.v_active_alerts AS
SELECT
  a.id,
  a.mohalla_id,
  a.author_id,
  p.display_name AS author_name,
  a.alert_type,
  a.severity,
  a.title,
  a.body,
  a.expires_at,
  a.acknowledged_count,
  a.created_at
FROM public.alerts a
JOIN public.profiles p ON p.id = a.author_id
WHERE a.is_active = TRUE
  AND (a.expires_at IS NULL OR a.expires_at > timezone('utc', now()));

-- Upcoming events
CREATE OR REPLACE VIEW public.v_upcoming_events AS
SELECT
  e.id,
  e.mohalla_id,
  e.organizer_id,
  p.display_name AS organizer_name,
  e.title,
  e.description,
  e.location,
  e.starts_at,
  e.ends_at,
  e.max_attendees,
  e.attendee_count,
  e.status,
  e.created_at
FROM public.events e
JOIN public.profiles p ON p.id = e.organizer_id
WHERE e.status = 'published'
  AND e.starts_at > timezone('utc', now());

-- Poll results with options
CREATE OR REPLACE VIEW public.v_poll_results AS
SELECT
  po.id AS poll_id,
  po.mohalla_id,
  po.question,
  po.status,
  po.allow_multiple,
  po.total_votes,
  po.ends_at,
  json_agg(
    json_build_object(
      'option_id', opt.id,
      'option_text', opt.option_text,
      'vote_count', opt.vote_count,
      'percentage', CASE
        WHEN po.total_votes = 0 THEN 0
        ELSE ROUND((opt.vote_count::numeric / po.total_votes) * 100, 1)
      END
    ) ORDER BY opt.sort_order
  ) AS options
FROM public.polls po
JOIN public.poll_options opt ON opt.poll_id = po.id
GROUP BY po.id;

-- Unread notifications count per user
CREATE OR REPLACE VIEW public.v_unread_notification_counts AS
SELECT
  user_id,
  COUNT(*) AS unread_count,
  MAX(created_at) AS latest_at
FROM public.notifications
WHERE read_at IS NULL
GROUP BY user_id;

-- Pending moderation items
CREATE OR REPLACE VIEW public.v_moderation_pending AS
SELECT
  mq.id,
  mq.mohalla_id,
  m.name AS mohalla_name,
  mq.report_id,
  mq.target_type,
  mq.target_id,
  mq.priority,
  mq.assigned_to,
  assignee.display_name AS assignee_name,
  mq.status,
  mq.created_at,
  r.reason AS report_reason,
  r.details AS report_details,
  reporter.display_name AS reporter_name
FROM public.moderation_queue mq
JOIN public.mohallas m ON m.id = mq.mohalla_id
LEFT JOIN public.reports r ON r.id = mq.report_id
LEFT JOIN public.profiles reporter ON reporter.id = r.reporter_id
LEFT JOIN public.profiles assignee ON assignee.id = mq.assigned_to
WHERE mq.status IN ('pending', 'in_review')
ORDER BY mq.priority DESC, mq.created_at ASC;

-- User chat inbox
CREATE OR REPLACE VIEW public.v_chat_inbox AS
SELECT
  crm.user_id,
  cr.id AS room_id,
  cr.room_type,
  cr.name AS room_name,
  cr.last_message_at,
  cr.last_message_preview,
  crm.last_read_at,
  crm.is_muted,
  (
    SELECT COUNT(*)
    FROM public.messages msg
    WHERE msg.room_id = cr.id
      AND msg.deleted_at IS NULL
      AND msg.created_at > COALESCE(crm.last_read_at, '1970-01-01'::timestamptz)
      AND msg.sender_id <> crm.user_id
  ) AS unread_count
FROM public.chat_room_members crm
JOIN public.chat_rooms cr ON cr.id = crm.room_id
WHERE crm.left_at IS NULL
  AND cr.is_archived = FALSE;

-- Business directory with ratings
CREATE OR REPLACE VIEW public.v_business_directory AS
SELECT
  b.id,
  b.mohalla_id,
  b.owner_id,
  p.display_name AS owner_name,
  b.name,
  b.description,
  b.category,
  b.phone,
  b.email,
  b.website,
  b.address,
  b.hours,
  b.is_verified,
  b.rating_avg,
  b.review_count,
  b.created_at
FROM public.businesses b
JOIN public.profiles p ON p.id = b.owner_id
WHERE b.deleted_at IS NULL;

COMMENT ON VIEW public.v_feed_posts IS 'Mohalla feed posts with author metadata';
COMMENT ON VIEW public.v_mohalla_members IS 'Active members of mohallas';
COMMENT ON VIEW public.v_marketplace_listings IS 'Active marketplace items with images';
COMMENT ON VIEW public.v_active_alerts IS 'Currently active safety and utility alerts';
COMMENT ON VIEW public.v_upcoming_events IS 'Published future events';
COMMENT ON VIEW public.v_poll_results IS 'Poll questions with aggregated option results';
COMMENT ON VIEW public.v_unread_notification_counts IS 'Per-user unread notification counts';
COMMENT ON VIEW public.v_moderation_pending IS 'Moderation queue items awaiting review';
COMMENT ON VIEW public.v_chat_inbox IS 'User chat inbox with unread counts';
COMMENT ON VIEW public.v_business_directory IS 'Active local businesses directory';


-- ############################################################################
-- FILE: 00014_query_functions.sql
-- ############################################################################

-- =============================================================================
-- Mohalla Connect — Migration 00014: Helper Query Functions
-- =============================================================================

-- Get paginated feed for a mohalla
CREATE OR REPLACE FUNCTION public.get_mohalla_feed(
  p_mohalla_id UUID,
  p_cursor TIMESTAMPTZ DEFAULT NULL,
  p_limit INTEGER DEFAULT 20
)
RETURNS SETOF public.v_feed_posts
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.v_feed_posts
  WHERE mohalla_id = p_mohalla_id
    AND (p_cursor IS NULL OR published_at < p_cursor)
  ORDER BY is_pinned DESC, published_at DESC
  LIMIT LEAST(p_limit, 50);
$$;

-- Search businesses in a mohalla by name
CREATE OR REPLACE FUNCTION public.search_businesses(
  p_mohalla_id UUID,
  p_query TEXT,
  p_limit INTEGER DEFAULT 20
)
RETURNS SETOF public.v_business_directory
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.v_business_directory
  WHERE mohalla_id = p_mohalla_id
    AND name ILIKE '%' || p_query || '%'
  ORDER BY is_verified DESC, rating_avg DESC, name ASC
  LIMIT LEAST(p_limit, 50);
$$;

-- Mark all notifications as read for a user
CREATE OR REPLACE FUNCTION public.mark_notifications_read(
  p_user_id UUID,
  p_before TIMESTAMPTZ DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.notifications
  SET read_at = timezone('utc', now())
  WHERE user_id = p_user_id
    AND read_at IS NULL
    AND (p_before IS NULL OR created_at <= p_before);

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Get or create a direct chat room between two users in the same mohalla
CREATE OR REPLACE FUNCTION public.get_or_create_direct_chat(
  p_user_a UUID,
  p_user_b UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mohalla_a UUID;
  v_mohalla_b UUID;
  v_room_id UUID;
BEGIN
  SELECT mohalla_id INTO v_mohalla_a FROM public.profiles WHERE id = p_user_a;
  SELECT mohalla_id INTO v_mohalla_b FROM public.profiles WHERE id = p_user_b;

  IF v_mohalla_a IS NULL OR v_mohalla_b IS NULL OR v_mohalla_a <> v_mohalla_b THEN
    RAISE EXCEPTION 'Users must belong to the same mohalla to chat';
  END IF;

  SELECT cr.id INTO v_room_id
  FROM public.chat_rooms cr
  WHERE cr.room_type = 'direct'
    AND cr.mohalla_id = v_mohalla_a
    AND EXISTS (
      SELECT 1 FROM public.chat_room_members m
      WHERE m.room_id = cr.id AND m.user_id = p_user_a AND m.left_at IS NULL
    )
    AND EXISTS (
      SELECT 1 FROM public.chat_room_members m
      WHERE m.room_id = cr.id AND m.user_id = p_user_b AND m.left_at IS NULL
    )
    AND (
      SELECT COUNT(*) FROM public.chat_room_members m
      WHERE m.room_id = cr.id AND m.left_at IS NULL
    ) = 2
  LIMIT 1;

  IF v_room_id IS NOT NULL THEN
    RETURN v_room_id;
  END IF;

  INSERT INTO public.chat_rooms (mohalla_id, room_type, created_by)
  VALUES (v_mohalla_a, 'direct', p_user_a)
  RETURNING id INTO v_room_id;

  INSERT INTO public.chat_room_members (room_id, user_id)
  VALUES (v_room_id, p_user_a), (v_room_id, p_user_b);

  RETURN v_room_id;
END;
$$;

-- Soft-delete a post (preserves thread integrity)
CREATE OR REPLACE FUNCTION public.soft_delete_post(
  p_post_id UUID,
  p_actor_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.posts
  SET deleted_at = timezone('utc', now()), updated_at = timezone('utc', now())
  WHERE id = p_post_id
    AND author_id = p_actor_id
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Post not found or not authorized';
  END IF;

  PERFORM public.write_audit_log(
    p_actor_id,
    'post.soft_deleted',
    'post',
    p_post_id,
    (SELECT mohalla_id FROM public.posts WHERE id = p_post_id)
  );
END;
$$;

COMMENT ON FUNCTION public.get_mohalla_feed IS 'Cursor-paginated mohalla feed';
COMMENT ON FUNCTION public.search_businesses IS 'Full-text business search within a mohalla';
COMMENT ON FUNCTION public.mark_notifications_read IS 'Bulk mark notifications as read';
COMMENT ON FUNCTION public.get_or_create_direct_chat IS 'Idempotent direct message room creation';
COMMENT ON FUNCTION public.soft_delete_post IS 'Author-initiated soft delete with audit log';


-- ############################################################################
-- FILE: 00015_rls_policies.sql
-- ############################################################################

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


-- ############################################################################
-- FILE: 00016_authentication.sql
-- ############################################################################

-- =============================================================================
-- Mohalla Connect — Migration 00016: Authentication & Authorization
-- =============================================================================

-- ── Extend role enum for Resident + Guest ─────────────────────────────────────
ALTER TYPE member_role ADD VALUE IF NOT EXISTS 'resident';
ALTER TYPE member_role ADD VALUE IF NOT EXISTS 'guest';

-- Migrate legacy 'member' rows to 'resident'
UPDATE public.mohalla_members SET role = 'resident' WHERE role = 'member';

ALTER TABLE public.mohalla_members
  ALTER COLUMN role SET DEFAULT 'resident';

-- Allow guest onboarding before mohalla assignment
ALTER TABLE public.profiles
  ALTER COLUMN mohalla_id DROP NOT NULL;

-- ── User sessions (multi-device login tracking) ───────────────────────────────
CREATE TABLE public.user_sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  auth_session_id TEXT,
  device_name     TEXT,
  device_type     TEXT,
  ip_address      INET,
  user_agent      TEXT,
  is_current      BOOLEAN NOT NULL DEFAULT FALSE,
  last_active_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  revoked_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT user_sessions_auth_session_unique UNIQUE (auth_session_id)
);

CREATE INDEX idx_user_sessions_user_active
  ON public.user_sessions (user_id, last_active_at DESC)
  WHERE revoked_at IS NULL;

-- ── Auth helper functions ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_user_mohalla_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT mohalla_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.has_mohalla()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND mohalla_id IS NOT NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS member_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT mm.role
      FROM public.mohalla_members mm
      WHERE mm.user_id = auth.uid()
        AND mm.status = 'active'
    ),
    'guest'::member_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_user_role() = 'admin';
$$;

CREATE OR REPLACE FUNCTION public.is_moderator_or_above()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_user_role() IN ('admin', 'moderator');
$$;

CREATE OR REPLACE FUNCTION public.is_resident_or_above()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_user_role() IN ('admin', 'moderator', 'resident', 'member');
$$;

CREATE OR REPLACE FUNCTION public.is_authenticated()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL;
$$;

-- ── Auto-create profile on signup ─────────────────────────────────────────────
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
    mohalla_id,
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

-- Update sync trigger to skip when mohalla_id is null (guest onboarding)
CREATE OR REPLACE FUNCTION public.trg_sync_mohalla_member()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.mohalla_id IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.mohalla_members (mohalla_id, user_id, status, role, joined_at)
  VALUES (NEW.mohalla_id, NEW.id, 'pending', 'resident', NULL)
  ON CONFLICT (user_id) DO UPDATE
    SET mohalla_id = EXCLUDED.mohalla_id,
        updated_at = timezone('utc', now());

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_single_mohalla_membership()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN
  -- mohalla_id may be null during guest onboarding
    NULL;
  ELSIF TG_TABLE_NAME = 'mohalla_members' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = NEW.user_id
        AND p.mohalla_id = NEW.mohalla_id
    ) THEN
      RAISE EXCEPTION 'mohalla_members.mohalla_id must match profiles.mohalla_id';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Attach auth.users trigger when auth schema exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.schemata WHERE schema_name = 'auth'
  ) THEN
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
END $$;

CREATE TRIGGER trg_user_sessions_updated_at
  BEFORE UPDATE ON public.user_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ── Complete mohalla onboarding ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.complete_mohalla_onboarding(
  p_user_id UUID,
  p_mohalla_id UUID,
  p_display_name TEXT DEFAULT NULL,
  p_address_line TEXT DEFAULT NULL,
  p_unit_number TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.mohallas WHERE id = p_mohalla_id AND is_active = TRUE
  ) THEN
    RAISE EXCEPTION 'Invalid mohalla';
  END IF;

  UPDATE public.profiles
  SET
    mohalla_id = p_mohalla_id,
    display_name = COALESCE(p_display_name, display_name),
    address_line = COALESCE(p_address_line, address_line),
    unit_number = COALESCE(p_unit_number, unit_number),
    updated_at = timezone('utc', now())
  WHERE id = p_user_id;

  INSERT INTO public.mohalla_members (mohalla_id, user_id, status, role, joined_at)
  VALUES (p_mohalla_id, p_user_id, 'pending', 'resident', timezone('utc', now()))
  ON CONFLICT (user_id) DO UPDATE
    SET mohalla_id = EXCLUDED.mohalla_id,
        status = 'pending',
        role = 'resident',
        updated_at = timezone('utc', now());
END;
$$;

COMMENT ON TABLE public.user_sessions IS 'Tracks active login sessions across devices';
COMMENT ON FUNCTION public.handle_new_user IS 'Creates a profile row when a new auth.users row is inserted';
COMMENT ON FUNCTION public.complete_mohalla_onboarding IS 'Assigns user to a mohalla after signup';


-- ############################################################################
-- FILE: 00017_auth_rls_policies.sql
-- ############################################################################

-- =============================================================================
-- Mohalla Connect — Migration 00017: Auth RLS Policies
-- =============================================================================

-- ── Drop policies that break for guests (no mohalla yet) ──────────────────────
DROP POLICY IF EXISTS posts_select_mohalla ON public.posts;
DROP POLICY IF EXISTS posts_insert_own ON public.posts;
DROP POLICY IF EXISTS posts_update_own ON public.posts;
DROP POLICY IF EXISTS mohallas_select_active ON public.mohallas;

-- ── Profiles ──────────────────────────────────────────────────────────────────
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY profiles_select_neighbors ON public.profiles
  FOR SELECT USING (
    public.has_mohalla()
    AND mohalla_id = public.get_user_mohalla_id()
    AND id <> auth.uid()
  );

-- ── Mohalla members ───────────────────────────────────────────────────────────
CREATE POLICY mohalla_members_select_own ON public.mohalla_members
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY mohalla_members_select_mohalla ON public.mohalla_members
  FOR SELECT USING (
    public.has_mohalla()
    AND mohalla_id = public.get_user_mohalla_id()
  );

CREATE POLICY mohalla_members_update_admin ON public.mohalla_members
  FOR UPDATE USING (
    public.is_moderator_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

-- ── User sessions ─────────────────────────────────────────────────────────────
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_sessions_select_own ON public.user_sessions
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY user_sessions_update_own ON public.user_sessions
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY user_sessions_insert_own ON public.user_sessions
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- ── Posts (require active mohalla membership) ─────────────────────────────────
CREATE POLICY posts_select_mohalla ON public.posts
  FOR SELECT USING (
    deleted_at IS NULL
    AND public.is_resident_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

CREATE POLICY posts_insert_resident ON public.posts
  FOR INSERT WITH CHECK (
    author_id = auth.uid()
    AND public.is_resident_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

CREATE POLICY posts_update_own ON public.posts
  FOR UPDATE USING (
    author_id = auth.uid()
    OR public.is_moderator_or_above()
  );

CREATE POLICY posts_delete_moderator ON public.posts
  FOR DELETE USING (
    author_id = auth.uid()
    OR public.is_moderator_or_above()
  );

-- ── Comments ──────────────────────────────────────────────────────────────────
CREATE POLICY comments_select_mohalla ON public.comments
  FOR SELECT USING (
    public.is_resident_or_above()
    AND EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = comments.post_id
        AND p.mohalla_id = public.get_user_mohalla_id()
        AND p.deleted_at IS NULL
    )
  );

CREATE POLICY comments_insert_resident ON public.comments
  FOR INSERT WITH CHECK (
    author_id = auth.uid()
    AND public.is_resident_or_above()
  );

-- ── Reports (residents can report) ────────────────────────────────────────────
CREATE POLICY reports_insert_resident ON public.reports
  FOR INSERT WITH CHECK (
    reporter_id = auth.uid()
    AND public.is_resident_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

CREATE POLICY reports_select_own ON public.reports
  FOR SELECT USING (
    reporter_id = auth.uid()
    OR public.is_moderator_or_above()
  );

-- ── Moderation queue (moderators+ only) ───────────────────────────────────────
CREATE POLICY moderation_queue_select ON public.moderation_queue
  FOR SELECT USING (
    public.is_moderator_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

CREATE POLICY moderation_queue_update ON public.moderation_queue
  FOR UPDATE USING (
    public.is_moderator_or_above()
    AND mohalla_id = public.get_user_mohalla_id()
  );

-- ── Mohallas: guests can browse for onboarding ────────────────────────────────
CREATE POLICY mohallas_select_onboarding ON public.mohallas
  FOR SELECT USING (
    is_active = TRUE
    AND public.is_authenticated()
  );

COMMENT ON POLICY profiles_select_own ON public.profiles IS 'Users can always read their own profile';
COMMENT ON POLICY mohalla_members_update_admin ON public.mohalla_members IS 'Moderators and admins can manage members';


-- ############################################################################
-- FILE: 00018_homecircle_community_system.sql
-- ############################################################################

-- =============================================================================
-- HomeCircle — Migration 00018: Community Management System
-- Renames mohalla → community, adds CMS tables, roles, and helpers
-- =============================================================================

-- ── Extend member_role with owner ─────────────────────────────────────────────
ALTER TYPE member_role ADD VALUE IF NOT EXISTS 'owner';

DO $$ BEGIN CREATE TYPE community_visibility AS ENUM ('private', 'public_discoverable'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE invite_type AS ENUM ('link', 'qr', 'email'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE join_request_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE join_request_type AS ENUM ('join', 'switch'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── Rename core tables (idempotent) ───────────────────────────────────────────
DO $$ BEGIN
  IF to_regclass('public.mohallas') IS NOT NULL AND to_regclass('public.communities') IS NULL THEN
    ALTER TABLE public.mohallas RENAME TO communities;
  END IF;
  IF to_regclass('public.mohalla_members') IS NOT NULL AND to_regclass('public.community_members') IS NULL THEN
    ALTER TABLE public.mohalla_members RENAME TO community_members;
  END IF;
END $$;

-- Rename constraints/indexes referencing mohalla (best-effort)
ALTER INDEX IF EXISTS idx_mohallas_city_state RENAME TO idx_communities_city_state;
ALTER INDEX IF EXISTS idx_mohallas_slug RENAME TO idx_communities_slug;
ALTER INDEX IF EXISTS idx_mohallas_location RENAME TO idx_communities_location;
ALTER INDEX IF EXISTS idx_mohallas_active RENAME TO idx_communities_active;
ALTER INDEX IF EXISTS idx_mohalla_members_mohalla_status RENAME TO idx_community_members_community_status;
ALTER INDEX IF EXISTS idx_mohalla_members_role RENAME TO idx_community_members_role;

-- ── communities: new columns ──────────────────────────────────────────────────
-- member_count already exists from mohallas; do NOT rename it onto itself.
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'community_members' AND column_name = 'mohalla_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'community_members' AND column_name = 'community_id'
  ) THEN
    ALTER TABLE public.community_members RENAME COLUMN mohalla_id TO community_id;
  END IF;
END $$;

ALTER TABLE public.communities
  ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS visibility community_visibility NOT NULL DEFAULT 'private',
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS invite_code TEXT,
  ADD COLUMN IF NOT EXISTS rules TEXT,
  ADD COLUMN IF NOT EXISTS requires_pin_verification BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS requires_geo_verification BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS geo_radius_meters INTEGER DEFAULT 500 CHECK (geo_radius_meters > 0);

DO $$ BEGIN
  ALTER TABLE public.communities ADD CONSTRAINT communities_invite_code_key UNIQUE (invite_code);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Generate invite codes for existing communities
UPDATE public.communities
SET invite_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
WHERE invite_code IS NULL;

ALTER TABLE public.communities ALTER COLUMN invite_code SET NOT NULL;

-- ── Rename mohalla_id → community_id on all tables (idempotent) ───────────────
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles','posts','media','marketplace_items','events','alerts','polls',
    'jobs','services','businesses','chat_rooms','reports','moderation_queue','audit_logs'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'mohalla_id'
    ) AND NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'community_id'
    ) THEN
      EXECUTE format('ALTER TABLE public.%I RENAME COLUMN mohalla_id TO community_id', tbl);
    END IF;
  END LOOP;
END $$;

-- Rename profile index
ALTER INDEX IF EXISTS idx_profiles_mohalla_id RENAME TO idx_profiles_community_id;
ALTER INDEX IF EXISTS idx_profiles_verified RENAME TO idx_profiles_community_verified;

-- ── community_settings (1:1 with community) ───────────────────────────────────
CREATE TABLE IF NOT EXISTS public.community_settings (
  community_id                UUID PRIMARY KEY REFERENCES public.communities (id) ON DELETE CASCADE,
  allow_member_invites        BOOLEAN NOT NULL DEFAULT TRUE,
  require_admin_approval      BOOLEAN NOT NULL DEFAULT TRUE,
  allow_marketplace           BOOLEAN NOT NULL DEFAULT TRUE,
  allow_events                BOOLEAN NOT NULL DEFAULT TRUE,
  allow_polls                 BOOLEAN NOT NULL DEFAULT TRUE,
  allow_chat                  BOOLEAN NOT NULL DEFAULT TRUE,
  max_members                 INTEGER CHECK (max_members IS NULL OR max_members > 0),
  welcome_message             TEXT,
  notification_defaults       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ── community_invites ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.community_invites (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id    UUID NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
  created_by      UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  invite_code     TEXT NOT NULL UNIQUE,
  invite_type     invite_type NOT NULL DEFAULT 'link',
  label           TEXT,
  max_uses        INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  use_count       INTEGER NOT NULL DEFAULT 0 CHECK (use_count >= 0),
  expires_at      TIMESTAMPTZ,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ── community_requests (join / switch workflow) ───────────────────────────────
CREATE TABLE IF NOT EXISTS public.community_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id    UUID NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  request_type    join_request_type NOT NULL DEFAULT 'join',
  status          join_request_status NOT NULL DEFAULT 'pending',
  message         TEXT CHECK (message IS NULL OR char_length(message) <= 500),
  pincode_entered TEXT,
  reviewed_by     UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at     TIMESTAMPTZ,
  review_notes    TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT community_requests_user_community_pending UNIQUE (community_id, user_id, request_type)
    DEFERRABLE INITIALLY DEFERRED
);

-- ── community_announcements ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.community_announcements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id    UUID NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
  author_id       UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  body            TEXT NOT NULL CHECK (char_length(body) BETWEEN 10 AND 5000),
  is_pinned       BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ── Indexes ─────────────────────────────────────────────────────────────────────
CREATE INDEX idx_communities_visibility ON public.communities (visibility, is_active)
  WHERE is_active = TRUE;
CREATE INDEX idx_communities_verified ON public.communities (is_verified, city, state)
  WHERE is_verified = TRUE;
CREATE INDEX idx_communities_invite_code ON public.communities (invite_code);
CREATE INDEX idx_communities_name_trgm ON public.communities USING gin (name gin_trgm_ops);
CREATE INDEX idx_communities_pincode ON public.communities (pincode, city);

CREATE INDEX idx_community_invites_community ON public.community_invites (community_id, is_active);
CREATE INDEX idx_community_invites_code ON public.community_invites (invite_code) WHERE is_active = TRUE;

CREATE INDEX idx_community_requests_pending ON public.community_requests (community_id, status, created_at DESC)
  WHERE status = 'pending';
CREATE INDEX idx_community_requests_user ON public.community_requests (user_id, status);

CREATE INDEX idx_community_announcements ON public.community_announcements (community_id, created_at DESC);

-- ── Security-definer helpers (avoid recursive RLS) ────────────────────────────
CREATE OR REPLACE FUNCTION public.get_auth_community_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT community_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_community_member(p_community_id UUID DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.community_members cm
    WHERE cm.user_id = auth.uid()
      AND cm.status = 'active'
      AND (p_community_id IS NULL OR cm.community_id = p_community_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_community_role(p_community_id UUID DEFAULT NULL)
RETURNS member_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT cm.role
      FROM public.community_members cm
      WHERE cm.user_id = auth.uid()
        AND cm.status = 'active'
        AND (p_community_id IS NULL OR cm.community_id = p_community_id)
      LIMIT 1
    ),
    'guest'::member_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_community_owner(p_community_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_community_role(p_community_id) = 'owner';
$$;

CREATE OR REPLACE FUNCTION public.is_community_admin(p_community_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_community_role(p_community_id) IN ('owner', 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_community_moderator(p_community_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_community_role(p_community_id) IN ('owner', 'admin', 'moderator');
$$;

CREATE OR REPLACE FUNCTION public.is_approved_member(p_community_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_community_member(p_community_id)
    AND public.get_community_role(p_community_id) IN ('owner', 'admin', 'moderator', 'member', 'resident');
$$;

-- Zero-arg overload used by RLS policies (auth user's community)
CREATE OR REPLACE FUNCTION public.is_approved_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_approved_member(public.get_auth_community_id());
$$;

-- Backward-compat aliases
CREATE OR REPLACE FUNCTION public.get_user_mohalla_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.get_auth_community_id(); $$;

CREATE OR REPLACE FUNCTION public.has_mohalla()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.get_auth_community_id() IS NOT NULL; $$;

-- ── Auto-assign community_id on insert ────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_community_id_from_auth()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
BEGIN
  v_community_id := public.get_auth_community_id();

  IF v_community_id IS NULL THEN
    RAISE EXCEPTION 'User must belong to an approved community';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.community_id IS NULL THEN
      NEW.community_id := v_community_id;
    ELSIF NEW.community_id IS DISTINCT FROM v_community_id THEN
      RAISE EXCEPTION 'Cannot create content outside your community';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Apply auto community_id triggers
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'posts', 'marketplace_items', 'events', 'alerts', 'polls',
    'jobs', 'services', 'businesses', 'chat_rooms', 'reports', 'media'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_community_id ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_community_id BEFORE INSERT ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_community_id_from_auth()',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ── Create community with owner ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_community(
  p_name TEXT,
  p_city TEXT,
  p_state TEXT,
  p_pincode TEXT,
  p_description TEXT DEFAULT NULL,
  p_visibility community_visibility DEFAULT 'private',
  p_rules TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
  v_slug TEXT;
  v_invite_code TEXT;
  v_display_name TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Ensure profile exists (users who signed up before migrations)
  SELECT COALESCE(
    NULLIF(trim(raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(raw_user_meta_data ->> 'name'), ''),
    NULLIF(trim(split_part(COALESCE(email, ''), '@', 1)), ''),
    'Neighbor'
  )
  INTO v_display_name
  FROM auth.users
  WHERE id = auth.uid();

  INSERT INTO public.profiles (id, display_name, email, community_id, verification_status)
  SELECT
    auth.uid(),
    COALESCE(v_display_name, 'Neighbor'),
    u.email,
    NULL,
    CASE
      WHEN u.email_confirmed_at IS NOT NULL OR u.phone_confirmed_at IS NOT NULL
        THEN 'verified'::verification_status
      ELSE 'unverified'::verification_status
    END
  FROM auth.users u
  WHERE u.id = auth.uid()
  ON CONFLICT (id) DO NOTHING;

  v_slug := public.slugify(p_name || '-' || p_pincode);
  IF EXISTS (SELECT 1 FROM public.communities WHERE slug = v_slug) THEN
    v_slug := v_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  END IF;

  v_invite_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  INSERT INTO public.communities (
    name, slug, description, city, state, pincode,
    visibility, rules, invite_code, owner_id, is_active
  ) VALUES (
    p_name, v_slug, p_description, p_city, p_state, p_pincode,
    p_visibility, p_rules, v_invite_code, auth.uid(), TRUE
  )
  RETURNING id INTO v_community_id;

  INSERT INTO public.community_settings (community_id)
  VALUES (v_community_id)
  ON CONFLICT (community_id) DO NOTHING;

  UPDATE public.profiles
  SET community_id = v_community_id, updated_at = timezone('utc', now())
  WHERE id = auth.uid();

  INSERT INTO public.community_members (community_id, user_id, role, status, joined_at)
  VALUES (v_community_id, auth.uid(), 'owner', 'active', timezone('utc', now()))
  ON CONFLICT (user_id) DO UPDATE
    SET community_id = EXCLUDED.community_id,
        role = 'owner',
        status = 'active',
        joined_at = timezone('utc', now()),
        updated_at = timezone('utc', now());

  RETURN v_community_id;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'A community with this name already exists in that city/PIN. Try a different name.';
END;
$$;

-- ── Request to join community ─────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.request_join_community(
  p_community_id UUID,
  p_message TEXT DEFAULT NULL,
  p_pincode TEXT DEFAULT NULL,
  p_request_type join_request_type DEFAULT 'join'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request_id UUID;
  v_community RECORD;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO v_community FROM public.communities
  WHERE id = p_community_id AND is_active = TRUE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Community not found'; END IF;

  IF v_community.requires_pin_verification AND p_pincode IS DISTINCT FROM v_community.pincode THEN
    RAISE EXCEPTION 'PIN code verification failed';
  END IF;

  -- Prefer update of existing pending row. Unique index is partial
  -- (WHERE status = 'pending'), so plain ON CONFLICT (...) is invalid.
  UPDATE public.community_requests
  SET message = p_message,
      pincode_entered = p_pincode,
      updated_at = timezone('utc', now())
  WHERE community_id = p_community_id
    AND user_id = auth.uid()
    AND request_type = p_request_type
    AND status = 'pending'
  RETURNING id INTO v_request_id;

  IF v_request_id IS NOT NULL THEN
    RETURN v_request_id;
  END IF;

  INSERT INTO public.community_requests (
    community_id, user_id, request_type, status, message, pincode_entered
  ) VALUES (
    p_community_id, auth.uid(), p_request_type, 'pending', p_message, p_pincode
  )
  RETURNING id INTO v_request_id;

  RETURN v_request_id;
END;
$$;

-- ── Approve join request ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.approve_community_request(
  p_request_id UUID,
  p_role member_role DEFAULT 'member'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request RECORD;
BEGIN
  SELECT * INTO v_request FROM public.community_requests WHERE id = p_request_id;

  IF NOT FOUND OR v_request.status <> 'pending' THEN
    RAISE EXCEPTION 'Invalid request';
  END IF;

  IF NOT public.is_community_admin(v_request.community_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.community_requests
  SET status = 'approved', reviewed_by = auth.uid(), reviewed_at = timezone('utc', now()),
      updated_at = timezone('utc', now())
  WHERE id = p_request_id;

  UPDATE public.profiles
  SET community_id = v_request.community_id, updated_at = timezone('utc', now())
  WHERE id = v_request.user_id;

  INSERT INTO public.community_members (community_id, user_id, role, status, joined_at)
  VALUES (v_request.community_id, v_request.user_id, p_role, 'active', timezone('utc', now()))
  ON CONFLICT (user_id) DO UPDATE
    SET community_id = EXCLUDED.community_id,
        role = EXCLUDED.role,
        status = 'active',
        joined_at = timezone('utc', now()),
        updated_at = timezone('utc', now());
END;
$$;

-- ── Reject join request ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.reject_community_request(
  p_request_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
BEGIN
  SELECT community_id INTO v_community_id FROM public.community_requests WHERE id = p_request_id;

  IF NOT public.is_community_admin(v_community_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.community_requests
  SET status = 'rejected', reviewed_by = auth.uid(), reviewed_at = timezone('utc', now()),
      review_notes = p_notes, updated_at = timezone('utc', now())
  WHERE id = p_request_id AND status = 'pending';
END;
$$;

-- ── Leave community ───────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.leave_community()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
  v_role member_role;
BEGIN
  v_community_id := public.get_auth_community_id();
  v_role := public.get_community_role(v_community_id);

  IF v_community_id IS NULL THEN RAISE EXCEPTION 'Not in a community'; END IF;
  IF v_role = 'owner' THEN RAISE EXCEPTION 'Owner must transfer ownership before leaving'; END IF;

  UPDATE public.community_members
  SET status = 'suspended', updated_at = timezone('utc', now())
  WHERE user_id = auth.uid() AND community_id = v_community_id;

  UPDATE public.profiles
  SET community_id = NULL, updated_at = timezone('utc', now())
  WHERE id = auth.uid();
END;
$$;

-- ── Update sync trigger for community_members ─────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_sync_mohalla_member()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.community_id IS NULL THEN RETURN NEW; END IF;

  INSERT INTO public.community_members (community_id, user_id, status, role, joined_at)
  VALUES (NEW.community_id, NEW.id, 'pending', 'member', NULL)
  ON CONFLICT (user_id) DO UPDATE
    SET community_id = EXCLUDED.community_id, updated_at = timezone('utc', now());

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_mohalla_onboarding(
  p_user_id UUID, p_mohalla_id UUID,
  p_display_name TEXT DEFAULT NULL, p_address_line TEXT DEFAULT NULL, p_unit_number TEXT DEFAULT NULL
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.request_join_community(p_mohalla_id, NULL, NULL, 'join');
END;
$$;

-- Triggers for new tables
CREATE TRIGGER trg_community_settings_updated_at
  BEFORE UPDATE ON public.community_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_community_invites_updated_at
  BEFORE UPDATE ON public.community_invites
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_community_requests_updated_at
  BEFORE UPDATE ON public.community_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_community_announcements_updated_at
  BEFORE UPDATE ON public.community_announcements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed settings for existing communities
INSERT INTO public.community_settings (community_id)
SELECT id FROM public.communities
ON CONFLICT (community_id) DO NOTHING;

COMMENT ON TABLE public.communities IS 'HomeCircle private communities';
COMMENT ON TABLE public.community_members IS 'Community membership with roles';
COMMENT ON TABLE public.community_invites IS 'Secure invite links and QR codes';
COMMENT ON TABLE public.community_requests IS 'Join and switch community approval workflow';
COMMENT ON TABLE public.community_settings IS 'Per-community configuration';
COMMENT ON TABLE public.community_announcements IS 'Admin announcements for a community';


-- ############################################################################
-- FILE: 00019_community_rls.sql
-- ############################################################################

-- =============================================================================
-- HomeCircle — Migration 00019: Community RLS Policies
-- =============================================================================

-- Fix join request uniqueness: only one pending request at a time
ALTER TABLE public.community_requests
  DROP CONSTRAINT IF EXISTS community_requests_user_community_pending;

CREATE UNIQUE INDEX idx_community_requests_pending_unique
  ON public.community_requests (community_id, user_id, request_type)
  WHERE status = 'pending';

-- Update member count trigger to use communities table
CREATE OR REPLACE FUNCTION public.trg_mohalla_member_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'active' THEN
    PERFORM public.adjust_counter('public.communities', NEW.community_id, 'member_count', 1);
  ELSIF TG_OP = 'DELETE' AND OLD.status = 'active' THEN
    PERFORM public.adjust_counter('public.communities', OLD.community_id, 'member_count', -1);
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status <> 'active' AND NEW.status = 'active' THEN
      PERFORM public.adjust_counter('public.communities', NEW.community_id, 'member_count', 1);
    ELSIF OLD.status = 'active' AND NEW.status <> 'active' THEN
      PERFORM public.adjust_counter('public.communities', OLD.community_id, 'member_count', -1);
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_mohalla_member_count ON public.community_members;
CREATE TRIGGER trg_community_member_count
  AFTER INSERT OR UPDATE OR DELETE ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.trg_mohalla_member_count();

-- Enable RLS on new tables
ALTER TABLE public.community_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_announcements ENABLE ROW LEVEL SECURITY;

-- ── Communities: public discovery, private data ───────────────────────────────
DROP POLICY IF EXISTS mohallas_select_active ON public.communities;
DROP POLICY IF EXISTS mohallas_select_onboarding ON public.communities;

CREATE POLICY communities_select_discoverable ON public.communities
  FOR SELECT USING (
    is_active = TRUE
    AND (
      visibility = 'public_discoverable'
      OR public.is_community_member(id)
      OR public.is_authenticated()
    )
  );

-- ── Community members ─────────────────────────────────────────────────────────
DROP POLICY IF EXISTS mohalla_members_select_own ON public.community_members;
DROP POLICY IF EXISTS mohalla_members_select_mohalla ON public.community_members;
DROP POLICY IF EXISTS mohalla_members_update_admin ON public.community_members;

CREATE POLICY community_members_select_own ON public.community_members
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY community_members_select_community ON public.community_members
  FOR SELECT USING (
    public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY community_members_update_admin ON public.community_members
  FOR UPDATE USING (public.is_community_admin(community_id));

CREATE POLICY community_members_delete_admin ON public.community_members
  FOR DELETE USING (
    public.is_community_admin(community_id)
    AND role <> 'owner'
  );

-- ── Community settings ────────────────────────────────────────────────────────
CREATE POLICY community_settings_select ON public.community_settings
  FOR SELECT USING (public.is_approved_member(community_id));

CREATE POLICY community_settings_update_admin ON public.community_settings
  FOR UPDATE USING (public.is_community_admin(community_id));

-- ── Community invites ─────────────────────────────────────────────────────────
CREATE POLICY community_invites_select ON public.community_invites
  FOR SELECT USING (
    public.is_community_admin(community_id)
    OR (is_active = TRUE AND auth.uid() IS NOT NULL)
  );

CREATE POLICY community_invites_insert ON public.community_invites
  FOR INSERT WITH CHECK (
    public.is_community_admin(community_id)
    OR (public.is_approved_member(community_id) AND created_by = auth.uid())
  );

CREATE POLICY community_invites_update ON public.community_invites
  FOR UPDATE USING (public.is_community_admin(community_id));

-- ── Community requests ────────────────────────────────────────────────────────
CREATE POLICY community_requests_select_own ON public.community_requests
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY community_requests_select_admin ON public.community_requests
  FOR SELECT USING (public.is_community_admin(community_id));

CREATE POLICY community_requests_insert ON public.community_requests
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY community_requests_update_admin ON public.community_requests
  FOR UPDATE USING (public.is_community_admin(community_id));

-- ── Community announcements ───────────────────────────────────────────────────
CREATE POLICY community_announcements_select ON public.community_announcements
  FOR SELECT USING (
    public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY community_announcements_insert ON public.community_announcements
  FOR INSERT WITH CHECK (public.is_community_admin(community_id) AND author_id = auth.uid());

CREATE POLICY community_announcements_update ON public.community_announcements
  FOR UPDATE USING (public.is_community_admin(community_id));

CREATE POLICY community_announcements_delete ON public.community_announcements
  FOR DELETE USING (public.is_community_admin(community_id));

-- ── Update content policies to use community helpers ──────────────────────────
DROP POLICY IF EXISTS posts_select_mohalla ON public.posts;
DROP POLICY IF EXISTS posts_insert_resident ON public.posts;
DROP POLICY IF EXISTS posts_update_own ON public.posts;
DROP POLICY IF EXISTS posts_delete_moderator ON public.posts;

CREATE POLICY posts_select_community ON public.posts
  FOR SELECT USING (
    deleted_at IS NULL
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY posts_insert_member ON public.posts
  FOR INSERT WITH CHECK (
    author_id = auth.uid()
    AND public.is_approved_member(community_id)
    AND community_id = public.get_auth_community_id()
  );

CREATE POLICY posts_update_own ON public.posts
  FOR UPDATE USING (
    author_id = auth.uid() OR public.is_community_moderator(community_id)
  );

CREATE POLICY posts_delete_moderator ON public.posts
  FOR DELETE USING (
    author_id = auth.uid() OR public.is_community_moderator(community_id)
  );

DROP POLICY IF EXISTS profiles_select_neighbors ON public.profiles;
CREATE POLICY profiles_select_neighbors ON public.profiles
  FOR SELECT USING (
    public.is_approved_member()
    AND community_id = public.get_auth_community_id()
    AND id <> auth.uid()
  );

-- ── Search communities function ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.search_communities(
  p_query TEXT DEFAULT NULL,
  p_pincode TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_state TEXT DEFAULT NULL,
  p_invite_code TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 20
)
RETURNS SETOF public.communities
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.communities c
  WHERE c.is_active = TRUE
    AND (
      c.visibility = 'public_discoverable'
      OR (p_invite_code IS NOT NULL AND (c.invite_code = p_invite_code OR EXISTS (
        SELECT 1 FROM public.community_invites ci
        WHERE ci.community_id = c.id AND ci.invite_code = p_invite_code AND ci.is_active = TRUE
      )))
    )
    AND (p_query IS NULL OR c.name ILIKE '%' || p_query || '%')
    AND (p_pincode IS NULL OR c.pincode = p_pincode)
    AND (p_city IS NULL OR c.city ILIKE p_city)
    AND (p_state IS NULL OR c.state ILIKE p_state)
  ORDER BY c.is_verified DESC, c.member_count DESC, c.name ASC
  LIMIT LEAST(p_limit, 50);
$$;

-- ── Community dashboard stats ─────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_community_dashboard_stats(p_community_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stats JSONB;
BEGIN
  IF NOT public.is_community_admin(p_community_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT jsonb_build_object(
    'member_count', c.member_count,
    'pending_requests', (SELECT COUNT(*) FROM public.community_requests WHERE community_id = p_community_id AND status = 'pending'),
    'posts_this_week', (SELECT COUNT(*) FROM public.posts WHERE community_id = p_community_id AND created_at > now() - interval '7 days' AND deleted_at IS NULL),
    'active_listings', (SELECT COUNT(*) FROM public.marketplace_items WHERE community_id = p_community_id AND status = 'active' AND deleted_at IS NULL),
    'upcoming_events', (SELECT COUNT(*) FROM public.events WHERE community_id = p_community_id AND status = 'published' AND starts_at > now())
  ) INTO v_stats
  FROM public.communities c WHERE c.id = p_community_id;

  RETURN v_stats;
END;
$$;

COMMENT ON FUNCTION public.search_communities IS 'Search discoverable communities by name, PIN, city, state, or invite code';
COMMENT ON FUNCTION public.get_community_dashboard_stats IS 'Admin dashboard analytics for a community';


-- ############################################################################
-- FILE: 00020_user_profile_system.sql
-- ############################################################################

-- =============================================================================
-- HomeCircle — Migration 00020: User Profile System
-- =============================================================================

CREATE TYPE profile_visibility AS ENUM ('public', 'community_only', 'private');

-- ── Extend profiles ─────────────────────────────────────────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS cover_url TEXT,
  ADD COLUMN IF NOT EXISTS occupation TEXT CHECK (char_length(occupation) <= 120),
  ADD COLUMN IF NOT EXISTS company TEXT CHECK (char_length(company) <= 120),
  ADD COLUMN IF NOT EXISTS website TEXT CHECK (char_length(website) <= 500),
  ADD COLUMN IF NOT EXISTS skills TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS interests TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS languages TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS emergency_contact JSONB,
  ADD COLUMN IF NOT EXISTS reputation_score INTEGER NOT NULL DEFAULT 0 CHECK (reputation_score >= 0),
  ADD COLUMN IF NOT EXISTS activity_score INTEGER NOT NULL DEFAULT 0 CHECK (activity_score >= 0),
  ADD COLUMN IF NOT EXISTS profile_visibility profile_visibility NOT NULL DEFAULT 'community_only';

ALTER TABLE public.profiles
  ALTER COLUMN bio TYPE TEXT;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_bio_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_bio_check CHECK (bio IS NULL OR char_length(bio) <= 1000);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'last_seen_at'
  ) THEN
    ALTER TABLE public.profiles RENAME COLUMN last_seen_at TO last_active_at;
  END IF;
END $$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

ALTER TABLE public.profiles
  ALTER COLUMN privacy_settings SET DEFAULT '{
    "show_phone": false,
    "show_email": false,
    "show_bio": true,
    "show_occupation": true,
    "show_company": true,
    "show_website": true,
    "show_social_links": true,
    "show_skills": true,
    "show_interests": true,
    "show_languages": true,
    "show_activity": true,
    "show_badges": true,
    "show_reputation": true
  }'::jsonb;

-- ── Profile badges ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profile_badges (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  badge_key   TEXT NOT NULL,
  label       TEXT NOT NULL,
  description TEXT,
  icon        TEXT,
  tier        TEXT NOT NULL DEFAULT 'bronze' CHECK (tier IN ('bronze', 'silver', 'gold', 'platinum')),
  earned_at   TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT profile_badges_user_key_unique UNIQUE (user_id, badge_key)
);

CREATE INDEX IF NOT EXISTS idx_profile_badges_user ON public.profile_badges (user_id, earned_at DESC);

-- ── Storage bucket for profile media ──────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-media',
  'profile-media',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- ── Profile completion helper ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.calculate_profile_completion(p_user_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile RECORD;
  v_score INTEGER := 0;
  v_total INTEGER := 12;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
  IF NOT FOUND THEN RETURN 0; END IF;

  IF v_profile.display_name IS NOT NULL AND char_length(v_profile.display_name) >= 2 THEN v_score := v_score + 1; END IF;
  IF v_profile.avatar_url IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF v_profile.cover_url IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF v_profile.bio IS NOT NULL AND char_length(trim(v_profile.bio)) > 0 THEN v_score := v_score + 1; END IF;
  IF v_profile.occupation IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF v_profile.phone IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF v_profile.email IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF v_profile.address_line IS NOT NULL THEN v_score := v_score + 1; END IF;
  IF array_length(v_profile.skills, 1) > 0 THEN v_score := v_score + 1; END IF;
  IF array_length(v_profile.interests, 1) > 0 THEN v_score := v_score + 1; END IF;
  IF array_length(v_profile.languages, 1) > 0 THEN v_score := v_score + 1; END IF;
  IF v_profile.verification_status = 'verified' THEN v_score := v_score + 1; END IF;

  RETURN round((v_score::numeric / v_total::numeric) * 100);
END;
$$;

-- ── Profile stats ───────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_profile_stats(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_id UUID;
BEGIN
  SELECT community_id INTO v_community_id FROM public.profiles WHERE id = p_user_id;

  IF p_user_id <> auth.uid() THEN
    IF v_community_id IS NULL THEN RETURN NULL; END IF;
    IF NOT public.is_approved_member() THEN RETURN NULL; END IF;
    IF v_community_id <> public.get_auth_community_id() THEN RETURN NULL; END IF;
  END IF;

  RETURN jsonb_build_object(
    'post_count', (
      SELECT count(*)::int FROM public.posts
      WHERE author_id = p_user_id AND deleted_at IS NULL
    ),
    'listing_count', (
      SELECT count(*)::int FROM public.marketplace_items
      WHERE seller_id = p_user_id AND status = 'active'
    ),
    'event_count', (
      SELECT count(*)::int FROM public.events
      WHERE organizer_id = p_user_id AND status IN ('published', 'completed')
    ),
    'badge_count', (
      SELECT count(*)::int FROM public.profile_badges WHERE user_id = p_user_id
    ),
    'reputation_score', (
      SELECT reputation_score FROM public.profiles WHERE id = p_user_id
    ),
    'activity_score', (
      SELECT activity_score FROM public.profiles WHERE id = p_user_id
    ),
    'completion_percent', public.calculate_profile_completion(p_user_id)
  );
END;
$$;

-- ── Filtered profile for viewer ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_profile_for_viewer(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile RECORD;
  v_membership RECORD;
  v_viewer_community UUID;
  v_is_owner BOOLEAN;
  v_can_view BOOLEAN;
  v_privacy JSONB;
  v_result JSONB;
BEGIN
  v_is_owner := p_user_id = auth.uid();
  v_viewer_community := public.get_auth_community_id();

  SELECT p.*, cm.role AS member_role, cm.joined_at
  INTO v_profile
  FROM public.profiles p
  LEFT JOIN public.community_members cm ON cm.user_id = p.id AND cm.status = 'active'
  WHERE p.id = p_user_id;

  IF NOT FOUND THEN RETURN NULL; END IF;

  IF v_is_owner THEN
    v_can_view := TRUE;
  ELSIF v_profile.profile_visibility = 'private' THEN
    v_can_view := FALSE;
  ELSIF v_profile.profile_visibility = 'public' THEN
    v_can_view := auth.uid() IS NOT NULL;
  ELSE
    v_can_view := v_viewer_community IS NOT NULL
      AND v_profile.community_id = v_viewer_community
      AND public.is_approved_member();
  END IF;

  IF NOT v_can_view THEN RETURN NULL; END IF;

  v_privacy := COALESCE(v_profile.privacy_settings, '{}'::jsonb);

  v_result := jsonb_build_object(
    'id', v_profile.id,
    'display_name', v_profile.display_name,
    'avatar_url', v_profile.avatar_url,
    'cover_url', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_cover')::boolean, TRUE) THEN v_profile.cover_url ELSE NULL END,
    'bio', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_bio')::boolean, TRUE) THEN v_profile.bio ELSE NULL END,
    'occupation', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_occupation')::boolean, TRUE) THEN v_profile.occupation ELSE NULL END,
    'company', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_company')::boolean, TRUE) THEN v_profile.company ELSE NULL END,
    'website', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_website')::boolean, TRUE) THEN v_profile.website ELSE NULL END,
    'skills', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_skills')::boolean, TRUE) THEN to_jsonb(v_profile.skills) ELSE '[]'::jsonb END,
    'interests', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_interests')::boolean, TRUE) THEN to_jsonb(v_profile.interests) ELSE '[]'::jsonb END,
    'languages', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_languages')::boolean, TRUE) THEN to_jsonb(v_profile.languages) ELSE '[]'::jsonb END,
    'social_links', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_social_links')::boolean, TRUE) THEN v_profile.social_links ELSE '{}'::jsonb END,
    'phone', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_phone')::boolean, FALSE) THEN v_profile.phone ELSE NULL END,
    'email', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_email')::boolean, FALSE) THEN v_profile.email ELSE NULL END,
    'is_verified', v_profile.is_verified,
    'verification_status', v_profile.verification_status,
    'reputation_score', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_reputation')::boolean, TRUE) THEN v_profile.reputation_score ELSE NULL END,
    'activity_score', CASE WHEN v_is_owner OR COALESCE((v_privacy->>'show_activity')::boolean, TRUE) THEN v_profile.activity_score ELSE NULL END,
    'profile_visibility', v_profile.profile_visibility,
    'community_id', v_profile.community_id,
    'member_role', v_profile.member_role,
    'joined_at', v_profile.joined_at,
    'last_active_at', v_profile.last_active_at,
    'created_at', v_profile.created_at,
    'is_owner_view', v_is_owner,
    'completion_percent', CASE WHEN v_is_owner THEN public.calculate_profile_completion(p_user_id) ELSE NULL END,
    'emergency_contact', CASE WHEN v_is_owner THEN v_profile.emergency_contact ELSE NULL END,
    'privacy_settings', CASE WHEN v_is_owner THEN v_profile.privacy_settings ELSE NULL END
  );

  RETURN v_result;
END;
$$;

-- ── Request profile verification ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.request_profile_verification()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET verification_status = 'pending', updated_at = timezone('utc', now())
  WHERE id = auth.uid()
    AND verification_status IN ('unverified', 'rejected');
END;
$$;

-- ── Touch last active ───────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.touch_last_active()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET last_active_at = timezone('utc', now())
  WHERE id = auth.uid();
END;
$$;

-- ── RLS: profile badges ───────────────────────────────────────────────────────
ALTER TABLE public.profile_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY profile_badges_select ON public.profile_badges
  FOR SELECT USING (
    user_id = auth.uid()
    OR (
      public.is_approved_member()
      AND user_id IN (
        SELECT id FROM public.profiles
        WHERE community_id = public.get_auth_community_id()
      )
    )
  );

CREATE POLICY profile_badges_insert_own ON public.profile_badges
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- ── Storage policies ────────────────────────────────────────────────────────────
CREATE POLICY profile_media_select ON storage.objects
  FOR SELECT USING (bucket_id = 'profile-media');

CREATE POLICY profile_media_insert_own ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'profile-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY profile_media_update_own ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'profile-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY profile_media_delete_own ON storage.objects
  FOR DELETE USING (
    bucket_id = 'profile-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

COMMENT ON TABLE public.profile_badges IS 'User achievement and reputation badges';
COMMENT ON FUNCTION public.get_profile_for_viewer IS 'Returns profile fields filtered by privacy settings and visibility';


-- ############################################################################
-- FILE: 00021_community_rename_cleanup.sql
-- ############################################################################

-- =============================================================================
-- HomeCircle — Migration 00021: Community naming cleanup
-- Fixes views, functions, triggers, indexes, and enums after mohalla rename
-- =============================================================================

-- ── post_visibility enum: mohalla → community ─────────────────────────────────
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'post_visibility' AND e.enumlabel = 'mohalla'
  ) THEN
    ALTER TYPE post_visibility RENAME VALUE 'mohalla' TO 'community';
  END IF;
END $$;

ALTER TABLE public.posts
  ALTER COLUMN visibility SET DEFAULT 'community';

-- ── Rename remaining indexes ────────────────────────────────────────────────────
ALTER INDEX IF EXISTS idx_posts_mohalla_feed RENAME TO idx_posts_community_feed;
ALTER INDEX IF EXISTS idx_posts_mohalla_type RENAME TO idx_posts_community_type;
ALTER INDEX IF EXISTS idx_posts_pinned RENAME TO idx_posts_community_pinned;
ALTER INDEX IF EXISTS idx_media_mohalla RENAME TO idx_media_community;
ALTER INDEX IF EXISTS idx_marketplace_mohalla_active RENAME TO idx_marketplace_community_active;
ALTER INDEX IF EXISTS idx_marketplace_price RENAME TO idx_marketplace_community_price;
ALTER INDEX IF EXISTS idx_marketplace_category RENAME TO idx_marketplace_community_category;
ALTER INDEX IF EXISTS idx_events_mohalla_upcoming RENAME TO idx_events_community_upcoming;
ALTER INDEX IF EXISTS idx_alerts_mohalla_active RENAME TO idx_alerts_community_active;
ALTER INDEX IF EXISTS idx_alerts_severity RENAME TO idx_alerts_community_severity;
ALTER INDEX IF EXISTS idx_alerts_type RENAME TO idx_alerts_community_type;
ALTER INDEX IF EXISTS idx_polls_mohalla RENAME TO idx_polls_community;
ALTER INDEX IF EXISTS idx_jobs_mohalla_open RENAME TO idx_jobs_community_open;
ALTER INDEX IF EXISTS idx_jobs_type RENAME TO idx_jobs_community_type;
ALTER INDEX IF EXISTS idx_services_mohalla RENAME TO idx_services_community;
ALTER INDEX IF EXISTS idx_services_rating RENAME TO idx_services_community_rating;
ALTER INDEX IF EXISTS idx_businesses_mohalla RENAME TO idx_businesses_community;
ALTER INDEX IF EXISTS idx_businesses_verified RENAME TO idx_businesses_community_verified;
ALTER INDEX IF EXISTS idx_chat_rooms_mohalla RENAME TO idx_chat_rooms_community;
ALTER INDEX IF EXISTS idx_reports_mohalla_status RENAME TO idx_reports_community_status;
ALTER INDEX IF EXISTS idx_moderation_queue_mohalla RENAME TO idx_moderation_queue_community;
ALTER INDEX IF EXISTS idx_audit_logs_mohalla RENAME TO idx_audit_logs_community;

-- ── Drop legacy views & functions that reference old column names ─────────────
DROP FUNCTION IF EXISTS public.get_mohalla_feed(UUID, TIMESTAMPTZ, INTEGER);
DROP VIEW IF EXISTS public.v_mohalla_members CASCADE;
DROP VIEW IF EXISTS public.v_feed_posts CASCADE;
DROP VIEW IF EXISTS public.v_marketplace_listings CASCADE;
DROP VIEW IF EXISTS public.v_active_alerts CASCADE;
DROP VIEW IF EXISTS public.v_upcoming_events CASCADE;
DROP VIEW IF EXISTS public.v_poll_results CASCADE;
DROP VIEW IF EXISTS public.v_moderation_pending CASCADE;
DROP VIEW IF EXISTS public.v_business_directory CASCADE;

-- ── Recreate views with community naming ──────────────────────────────────────
CREATE OR REPLACE VIEW public.v_feed_posts AS
SELECT
  p.id,
  p.community_id,
  p.author_id,
  pr.display_name AS author_name,
  pr.avatar_url AS author_avatar,
  pr.is_verified AS author_verified,
  p.post_type,
  p.title,
  p.body,
  p.visibility,
  p.is_pinned,
  p.is_locked,
  p.comment_count,
  p.reaction_count,
  p.metadata,
  p.published_at,
  p.created_at,
  p.updated_at
FROM public.posts p
JOIN public.profiles pr ON pr.id = p.author_id
WHERE p.deleted_at IS NULL
  AND p.visibility = 'community';

CREATE OR REPLACE VIEW public.v_community_members AS
SELECT
  cm.id AS membership_id,
  cm.community_id,
  c.name AS community_name,
  cm.user_id,
  p.display_name,
  p.avatar_url,
  p.is_verified,
  cm.role,
  cm.status,
  cm.joined_at,
  p.last_active_at
FROM public.community_members cm
JOIN public.profiles p ON p.id = cm.user_id
JOIN public.communities c ON c.id = cm.community_id
WHERE cm.status = 'active';

CREATE OR REPLACE VIEW public.v_marketplace_listings AS
SELECT
  mi.id,
  mi.community_id,
  mi.seller_id,
  p.display_name AS seller_name,
  p.avatar_url AS seller_avatar,
  mi.title,
  mi.description,
  mi.price_paise,
  mi.currency,
  mi.condition,
  mi.status,
  mi.category,
  mi.is_negotiable,
  mi.view_count,
  mi.created_at,
  mi.updated_at,
  (
    SELECT json_agg(
      json_build_object(
        'id', mg.id,
        'media_id', mg.media_id,
        'public_url', med.public_url,
        'sort_order', mg.sort_order,
        'is_cover', mg.is_cover
      ) ORDER BY mg.sort_order
    )
    FROM public.marketplace_images mg
    JOIN public.media med ON med.id = mg.media_id
    WHERE mg.item_id = mi.id
  ) AS images
FROM public.marketplace_items mi
JOIN public.profiles p ON p.id = mi.seller_id
WHERE mi.status = 'active'
  AND mi.deleted_at IS NULL;

CREATE OR REPLACE VIEW public.v_active_alerts AS
SELECT
  a.id,
  a.community_id,
  a.author_id,
  p.display_name AS author_name,
  a.alert_type,
  a.severity,
  a.title,
  a.body,
  a.expires_at,
  a.acknowledged_count,
  a.created_at
FROM public.alerts a
JOIN public.profiles p ON p.id = a.author_id
WHERE a.is_active = TRUE
  AND (a.expires_at IS NULL OR a.expires_at > timezone('utc', now()));

CREATE OR REPLACE VIEW public.v_upcoming_events AS
SELECT
  e.id,
  e.community_id,
  e.organizer_id,
  p.display_name AS organizer_name,
  e.title,
  e.description,
  e.location,
  e.starts_at,
  e.ends_at,
  e.max_attendees,
  e.attendee_count,
  e.status,
  e.created_at
FROM public.events e
JOIN public.profiles p ON p.id = e.organizer_id
WHERE e.status = 'published'
  AND e.starts_at > timezone('utc', now());

CREATE OR REPLACE VIEW public.v_poll_results AS
SELECT
  po.id AS poll_id,
  po.community_id,
  po.question,
  po.status,
  po.allow_multiple,
  po.total_votes,
  po.ends_at,
  json_agg(
    json_build_object(
      'option_id', opt.id,
      'option_text', opt.option_text,
      'vote_count', opt.vote_count,
      'percentage', CASE
        WHEN po.total_votes = 0 THEN 0
        ELSE ROUND((opt.vote_count::numeric / po.total_votes) * 100, 1)
      END
    ) ORDER BY opt.sort_order
  ) AS options
FROM public.polls po
JOIN public.poll_options opt ON opt.poll_id = po.id
GROUP BY po.id;

CREATE OR REPLACE VIEW public.v_moderation_pending AS
SELECT
  mq.id,
  mq.community_id,
  c.name AS community_name,
  mq.report_id,
  mq.target_type,
  mq.target_id,
  mq.priority,
  mq.assigned_to,
  assignee.display_name AS assignee_name,
  mq.status,
  mq.created_at,
  r.reason AS report_reason,
  r.details AS report_details,
  reporter.display_name AS reporter_name
FROM public.moderation_queue mq
JOIN public.communities c ON c.id = mq.community_id
LEFT JOIN public.reports r ON r.id = mq.report_id
LEFT JOIN public.profiles reporter ON reporter.id = r.reporter_id
LEFT JOIN public.profiles assignee ON assignee.id = mq.assigned_to
WHERE mq.status IN ('pending', 'in_review')
ORDER BY mq.priority DESC, mq.created_at ASC;

CREATE OR REPLACE VIEW public.v_business_directory AS
SELECT
  b.id,
  b.community_id,
  b.owner_id,
  p.display_name AS owner_name,
  b.name,
  b.description,
  b.category,
  b.phone,
  b.email,
  b.website,
  b.address,
  b.hours,
  b.is_verified,
  b.rating_avg,
  b.review_count,
  b.created_at
FROM public.businesses b
JOIN public.profiles p ON p.id = b.owner_id
WHERE b.deleted_at IS NULL;

-- ── Query functions ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_community_feed(
  p_community_id UUID,
  p_cursor TIMESTAMPTZ DEFAULT NULL,
  p_limit INTEGER DEFAULT 20
)
RETURNS SETOF public.v_feed_posts
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.v_feed_posts
  WHERE community_id = p_community_id
    AND (p_cursor IS NULL OR published_at < p_cursor)
  ORDER BY is_pinned DESC, published_at DESC
  LIMIT LEAST(p_limit, 50);
$$;

CREATE OR REPLACE FUNCTION public.search_businesses(
  p_community_id UUID,
  p_query TEXT,
  p_limit INTEGER DEFAULT 20
)
RETURNS SETOF public.v_business_directory
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.v_business_directory
  WHERE community_id = p_community_id
    AND name ILIKE '%' || p_query || '%'
  ORDER BY is_verified DESC, rating_avg DESC, name ASC
  LIMIT LEAST(p_limit, 50);
$$;

CREATE OR REPLACE FUNCTION public.get_or_create_direct_chat(
  p_user_a UUID,
  p_user_b UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_community_a UUID;
  v_community_b UUID;
  v_room_id UUID;
BEGIN
  SELECT community_id INTO v_community_a FROM public.profiles WHERE id = p_user_a;
  SELECT community_id INTO v_community_b FROM public.profiles WHERE id = p_user_b;

  IF v_community_a IS NULL OR v_community_b IS NULL OR v_community_a <> v_community_b THEN
    RAISE EXCEPTION 'Users must belong to the same community to chat';
  END IF;

  SELECT cr.id INTO v_room_id
  FROM public.chat_rooms cr
  WHERE cr.room_type = 'direct'
    AND cr.community_id = v_community_a
    AND EXISTS (
      SELECT 1 FROM public.chat_room_members m
      WHERE m.room_id = cr.id AND m.user_id = p_user_a AND m.left_at IS NULL
    )
    AND EXISTS (
      SELECT 1 FROM public.chat_room_members m
      WHERE m.room_id = cr.id AND m.user_id = p_user_b AND m.left_at IS NULL
    )
    AND (
      SELECT COUNT(*) FROM public.chat_room_members m
      WHERE m.room_id = cr.id AND m.left_at IS NULL
    ) = 2
  LIMIT 1;

  IF v_room_id IS NOT NULL THEN
    RETURN v_room_id;
  END IF;

  INSERT INTO public.chat_rooms (community_id, room_type, created_by)
  VALUES (v_community_a, 'direct', p_user_a)
  RETURNING id INTO v_room_id;

  INSERT INTO public.chat_room_members (room_id, user_id)
  VALUES (v_room_id, p_user_a), (v_room_id, p_user_b);

  RETURN v_room_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.soft_delete_post(
  p_post_id UUID,
  p_actor_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.posts
  SET deleted_at = timezone('utc', now()), updated_at = timezone('utc', now())
  WHERE id = p_post_id
    AND author_id = p_actor_id
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Post not found or not authorized';
  END IF;

  PERFORM public.write_audit_log(
    p_actor_id,
    'post.soft_deleted',
    'post',
    p_post_id,
    (SELECT community_id FROM public.posts WHERE id = p_post_id)
  );
END;
$$;

-- ── Triggers & membership consistency ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_community_member_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'active' THEN
    PERFORM public.adjust_counter('public.communities', NEW.community_id, 'member_count', 1);
  ELSIF TG_OP = 'DELETE' AND OLD.status = 'active' THEN
    PERFORM public.adjust_counter('public.communities', OLD.community_id, 'member_count', -1);
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status <> 'active' AND NEW.status = 'active' THEN
      PERFORM public.adjust_counter('public.communities', NEW.community_id, 'member_count', 1);
    ELSIF OLD.status = 'active' AND NEW.status <> 'active' THEN
      PERFORM public.adjust_counter('public.communities', OLD.community_id, 'member_count', -1);
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_community_member_count ON public.community_members;
CREATE TRIGGER trg_community_member_count
  AFTER INSERT OR UPDATE OR DELETE ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.trg_community_member_count();

CREATE OR REPLACE FUNCTION public.enforce_single_community_membership()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN
    IF NEW.community_id IS NULL THEN
      RETURN NEW;
    END IF;
  ELSIF TG_TABLE_NAME = 'community_members' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = NEW.user_id
        AND p.community_id = NEW.community_id
    ) THEN
      RAISE EXCEPTION 'community_members.community_id must match profiles.community_id';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_sync_community_member()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.community_id IS NULL THEN RETURN NEW; END IF;

  IF EXISTS (
    SELECT 1
    FROM public.communities c
    WHERE c.id = NEW.community_id
      AND c.owner_id = NEW.id
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.community_members cm
    WHERE cm.user_id = NEW.id
      AND cm.status = 'active'
  ) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.community_members (community_id, user_id, status, role, joined_at)
  VALUES (NEW.community_id, NEW.id, 'pending', 'member', NULL)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_single_mohalla ON public.profiles;
DROP TRIGGER IF EXISTS trg_mohalla_members_sync ON public.community_members;
DROP TRIGGER IF EXISTS trg_sync_mohalla_member ON public.profiles;

CREATE TRIGGER trg_profiles_single_community
  BEFORE INSERT OR UPDATE OF community_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_community_membership();

CREATE TRIGGER trg_community_members_sync
  BEFORE INSERT OR UPDATE ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_community_membership();

CREATE TRIGGER trg_sync_community_member
  AFTER INSERT OR UPDATE OF community_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.trg_sync_community_member();

CREATE OR REPLACE FUNCTION public.trg_validate_post_author_community()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = NEW.author_id AND p.community_id = NEW.community_id
  ) THEN
    RAISE EXCEPTION 'Post author must belong to the same community';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_post_author_mohalla ON public.posts;
CREATE TRIGGER trg_validate_post_author_community
  BEFORE INSERT OR UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.trg_validate_post_author_community();

-- ── Canonical community helper aliases ────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_user_community_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.get_auth_community_id(); $$;

CREATE OR REPLACE FUNCTION public.has_community()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.get_auth_community_id() IS NOT NULL; $$;

CREATE OR REPLACE FUNCTION public.complete_community_onboarding(
  p_user_id UUID,
  p_community_id UUID,
  p_display_name TEXT DEFAULT NULL,
  p_address_line TEXT DEFAULT NULL,
  p_unit_number TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.profiles
  SET
    display_name = COALESCE(p_display_name, display_name),
    address_line = COALESCE(p_address_line, address_line),
    unit_number = COALESCE(p_unit_number, unit_number),
    updated_at = timezone('utc', now())
  WHERE id = p_user_id;

  PERFORM public.request_join_community(p_community_id, NULL, NULL, 'join');
END;
$$;

-- Drop legacy mohalla policies that still reference get_user_mohalla_id()
DROP POLICY IF EXISTS comments_select_mohalla ON public.comments;
DROP POLICY IF EXISTS comments_insert_resident ON public.comments;
DROP POLICY IF EXISTS reports_insert_resident ON public.reports;
DROP POLICY IF EXISTS reports_select_own ON public.reports;
DROP POLICY IF EXISTS moderation_queue_select ON public.moderation_queue;
DROP POLICY IF EXISTS moderation_queue_update ON public.moderation_queue;
DROP POLICY IF EXISTS profiles_select_mohalla ON public.profiles;
DROP POLICY IF EXISTS mohalla_members_select_own ON public.community_members;
DROP POLICY IF EXISTS mohalla_members_select_mohalla ON public.community_members;
DROP POLICY IF EXISTS mohalla_members_update_admin ON public.community_members;
DROP POLICY IF EXISTS posts_select_mohalla ON public.posts;
DROP POLICY IF EXISTS posts_insert_resident ON public.posts;

-- Drop legacy mohalla-named functions
DROP FUNCTION IF EXISTS public.get_user_mohalla_id() CASCADE;
DROP FUNCTION IF EXISTS public.has_mohalla() CASCADE;
DROP FUNCTION IF EXISTS public.complete_mohalla_onboarding(UUID, UUID, TEXT, TEXT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.trg_mohalla_member_count() CASCADE;
DROP FUNCTION IF EXISTS public.trg_sync_mohalla_member() CASCADE;
DROP FUNCTION IF EXISTS public.enforce_single_mohalla_membership() CASCADE;
DROP FUNCTION IF EXISTS public.trg_validate_post_author_mohalla() CASCADE;

COMMENT ON VIEW public.v_feed_posts IS 'Community feed posts with author metadata';
COMMENT ON VIEW public.v_community_members IS 'Active members of communities';
COMMENT ON FUNCTION public.get_community_feed IS 'Cursor-paginated community feed';
COMMENT ON FUNCTION public.get_user_community_id IS 'Returns authenticated user community_id';
COMMENT ON FUNCTION public.complete_community_onboarding IS 'Submit community join request after signup';


-- ############################################################################
-- FILE: 00022_event_rsvps_and_content_storage.sql
-- ############################################################################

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


-- ############################################################################
-- FILE: 00023_content_interaction_rls.sql
-- ############################################################################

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


-- ############################################################################
-- FILE: 00024_auth_signup_and_realtime.sql
-- ############################################################################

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


NOTIFY pgrst, 'reload schema';
SELECT 'HomeCircle schema installed successfully' AS status;
