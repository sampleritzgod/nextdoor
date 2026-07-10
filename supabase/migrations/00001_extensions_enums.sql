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
