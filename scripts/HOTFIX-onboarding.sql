-- HomeCircle hotfix — fix onboarding "no unique or exclusion constraint
-- matching the ON CONFLICT specification"
-- Cause: 00019 replaced the full unique constraint with a PARTIAL unique index
-- (WHERE status = 'pending'). request_join_community still used ON CONFLICT
-- (community_id, user_id, request_type), which Postgres rejects for partial indexes.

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

-- Keep complete_community_onboarding in sync (passes pincode through message path)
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

NOTIFY pgrst, 'reload schema';
SELECT 'Onboarding hotfix applied' AS status;
