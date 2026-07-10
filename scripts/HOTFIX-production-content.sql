-- HomeCircle production hotfix — run in Supabase SQL Editor if create/post/listing/event fails
-- Run AFTER scripts/HOTFIX-create-community.sql (or on a DB that already has community tables)

-- 1) Owners count as approved members for all content RLS checks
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

-- 2) Auth community id must include owned-community fallback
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
SELECT 'Production content hotfix applied' AS status;
