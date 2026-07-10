-- Clear leftover user_sessions collision rows + SECURITY DEFINER touch RPC.
-- Run once in Supabase SQL Editor.

DELETE FROM public.user_sessions
WHERE auth_session_id IS NOT NULL
  AND position(':' IN auth_session_id) = 0;

DROP POLICY IF EXISTS user_sessions_insert_own ON public.user_sessions;
DROP POLICY IF EXISTS user_sessions_update_own ON public.user_sessions;

CREATE POLICY user_sessions_insert_own ON public.user_sessions
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY user_sessions_update_own ON public.user_sessions
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.touch_user_session(
  p_auth_session_id TEXT,
  p_device_name TEXT DEFAULT NULL,
  p_device_type TEXT DEFAULT 'web',
  p_user_agent TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce(trim(p_auth_session_id), '') = '' THEN
    RETURN;
  END IF;

  -- Reclaim or insert without exposing RLS conflict to the client
  DELETE FROM public.user_sessions
  WHERE auth_session_id = p_auth_session_id
    AND user_id IS DISTINCT FROM auth.uid();

  INSERT INTO public.user_sessions (
    user_id, auth_session_id, device_name, device_type, user_agent,
    is_current, last_active_at, revoked_at
  ) VALUES (
    auth.uid(),
    p_auth_session_id,
    COALESCE(NULLIF(trim(p_device_name), ''), 'Unknown device'),
    COALESCE(NULLIF(trim(p_device_type), ''), 'web'),
    p_user_agent,
    TRUE,
    timezone('utc', now()),
    NULL
  )
  ON CONFLICT (auth_session_id) DO UPDATE
    SET device_name = EXCLUDED.device_name,
        device_type = EXCLUDED.device_type,
        user_agent = EXCLUDED.user_agent,
        is_current = TRUE,
        last_active_at = timezone('utc', now()),
        revoked_at = NULL,
        updated_at = timezone('utc', now());

  UPDATE public.user_sessions
  SET is_current = FALSE, updated_at = timezone('utc', now())
  WHERE user_id = auth.uid()
    AND auth_session_id IS DISTINCT FROM p_auth_session_id
    AND revoked_at IS NULL
    AND is_current = TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.touch_user_session(TEXT, TEXT, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
SELECT 'Session hotfix applied' AS status;
