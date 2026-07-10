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
