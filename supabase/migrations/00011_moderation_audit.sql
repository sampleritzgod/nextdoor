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
