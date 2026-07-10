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
