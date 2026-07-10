-- HomeCircle hotfix — run once in Supabase SQL Editor if post/create content fails with RLS errors
-- Ensures community owners can create posts when profile.community_id was not synced.

CREATE OR REPLACE FUNCTION public.is_approved_member(p_community_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    public.is_community_member(p_community_id)
    AND public.get_community_role(p_community_id) IN ('owner', 'admin', 'moderator', 'member', 'resident')
  ) OR (
    p_community_id IS NOT NULL
    AND public.is_community_owner(p_community_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_auth_community_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT p.community_id FROM public.profiles p WHERE p.id = auth.uid()),
    (SELECT c.id FROM public.communities c WHERE c.owner_id = auth.uid() AND c.is_active = TRUE ORDER BY c.created_at DESC LIMIT 1)
  );
$$;

NOTIFY pgrst, 'reload schema';
SELECT 'Post create hotfix applied' AS status;
