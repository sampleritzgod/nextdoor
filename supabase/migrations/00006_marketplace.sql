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
