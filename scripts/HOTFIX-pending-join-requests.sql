-- Run in Supabase SQL Editor if pending join requests are not visible to admins.
-- Fixes: applicants profiles are blocked by RLS until they join.

CREATE OR REPLACE FUNCTION public.list_pending_community_requests(p_community_id UUID)
RETURNS TABLE (
  id UUID,
  community_id UUID,
  user_id UUID,
  display_name TEXT,
  avatar_url TEXT,
  request_type join_request_type,
  status join_request_status,
  message TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    cr.id,
    cr.community_id,
    cr.user_id,
    COALESCE(NULLIF(trim(p.display_name), ''), 'Neighbor') AS display_name,
    p.avatar_url,
    cr.request_type,
    cr.status,
    cr.message,
    cr.created_at
  FROM public.community_requests cr
  LEFT JOIN public.profiles p ON p.id = cr.user_id
  WHERE cr.community_id = p_community_id
    AND cr.status = 'pending'
    AND public.is_community_admin(p_community_id)
  ORDER BY cr.created_at ASC;
$$;
