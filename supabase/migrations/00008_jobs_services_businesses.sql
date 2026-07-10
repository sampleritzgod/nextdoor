-- =============================================================================
-- Mohalla Connect — Migration 00008: Jobs, Services, Businesses, Reviews
-- =============================================================================

CREATE TABLE public.jobs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id        UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  poster_id         UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  post_id           UUID REFERENCES public.posts (id) ON DELETE SET NULL,
  title             TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  description       TEXT NOT NULL CHECK (char_length(description) BETWEEN 20 AND 10000),
  job_type          job_type NOT NULL DEFAULT 'gig',
  status            job_status NOT NULL DEFAULT 'open',
  compensation_text TEXT,
  contact_method    TEXT,
  location_notes    TEXT,
  expires_at        TIMESTAMPTZ,
  application_count INTEGER NOT NULL DEFAULT 0 CHECK (application_count >= 0),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.services (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id      UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  provider_id     UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  description     TEXT NOT NULL CHECK (char_length(description) BETWEEN 20 AND 5000),
  category        service_category NOT NULL DEFAULT 'other',
  price_text      TEXT,
  is_available    BOOLEAN NOT NULL DEFAULT TRUE,
  rating_avg      NUMERIC(3, 2) NOT NULL DEFAULT 0 CHECK (rating_avg BETWEEN 0 AND 5),
  review_count    INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  cover_media_id  UUID REFERENCES public.media (id) ON DELETE SET NULL,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.businesses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mohalla_id      UUID NOT NULL REFERENCES public.mohallas (id) ON DELETE CASCADE,
  owner_id        UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  name            TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 200),
  description     TEXT CHECK (description IS NULL OR char_length(description) <= 5000),
  category        business_category NOT NULL DEFAULT 'other',
  phone           TEXT,
  email           CITEXT,
  website         TEXT,
  address         TEXT,
  hours           JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_verified     BOOLEAN NOT NULL DEFAULT FALSE,
  rating_avg      NUMERIC(3, 2) NOT NULL DEFAULT 0 CHECK (rating_avg BETWEEN 0 AND 5),
  review_count    INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  cover_media_id  UUID REFERENCES public.media (id) ON DELETE SET NULL,
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE public.reviews (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewer_id       UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  reviewable_type   reviewable_type NOT NULL,
  business_id       UUID REFERENCES public.businesses (id) ON DELETE CASCADE,
  service_id        UUID REFERENCES public.services (id) ON DELETE CASCADE,
  rating            SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body              TEXT CHECK (body IS NULL OR char_length(body) <= 2000),
  is_visible        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT reviews_target_check CHECK (
    (reviewable_type = 'business' AND business_id IS NOT NULL AND service_id IS NULL)
    OR (reviewable_type = 'service' AND service_id IS NOT NULL AND business_id IS NULL)
  )
);

-- Extend bookmarks for businesses and services
ALTER TABLE public.bookmarks
  ADD CONSTRAINT bookmarks_business_fk
    FOREIGN KEY (business_id) REFERENCES public.businesses (id) ON DELETE CASCADE,
  ADD CONSTRAINT bookmarks_service_fk
    FOREIGN KEY (service_id) REFERENCES public.services (id) ON DELETE CASCADE,
  ADD CONSTRAINT bookmarks_business_check CHECK (
    bookmarkable_type <> 'business' OR business_id IS NOT NULL
  ),
  ADD CONSTRAINT bookmarks_service_check CHECK (
    bookmarkable_type <> 'service' OR service_id IS NOT NULL
  );

CREATE UNIQUE INDEX idx_reviews_reviewer_business
  ON public.reviews (reviewer_id, business_id)
  WHERE business_id IS NOT NULL;

CREATE UNIQUE INDEX idx_reviews_reviewer_service
  ON public.reviews (reviewer_id, service_id)
  WHERE service_id IS NOT NULL;

CREATE UNIQUE INDEX idx_bookmarks_user_business
  ON public.bookmarks (user_id, business_id)
  WHERE business_id IS NOT NULL;

CREATE UNIQUE INDEX idx_bookmarks_user_service
  ON public.bookmarks (user_id, service_id)
  WHERE service_id IS NOT NULL;

CREATE INDEX idx_jobs_mohalla_open ON public.jobs (mohalla_id, created_at DESC)
  WHERE status = 'open';
CREATE INDEX idx_jobs_poster ON public.jobs (poster_id, status, created_at DESC);
CREATE INDEX idx_jobs_type ON public.jobs (mohalla_id, job_type, created_at DESC)
  WHERE status = 'open';

CREATE INDEX idx_services_mohalla ON public.services (mohalla_id, category, created_at DESC)
  WHERE deleted_at IS NULL AND is_available = TRUE;
CREATE INDEX idx_services_provider ON public.services (provider_id, created_at DESC);
CREATE INDEX idx_services_rating ON public.services (mohalla_id, rating_avg DESC)
  WHERE deleted_at IS NULL AND review_count > 0;

CREATE INDEX idx_businesses_mohalla ON public.businesses (mohalla_id, category, created_at DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_businesses_owner ON public.businesses (owner_id, created_at DESC);
CREATE INDEX idx_businesses_verified ON public.businesses (mohalla_id, is_verified, rating_avg DESC)
  WHERE deleted_at IS NULL;
CREATE INDEX idx_businesses_name_trgm ON public.businesses USING gin (name gin_trgm_ops);

CREATE INDEX idx_reviews_business ON public.reviews (business_id, created_at DESC)
  WHERE is_visible = TRUE;
CREATE INDEX idx_reviews_service ON public.reviews (service_id, created_at DESC)
  WHERE is_visible = TRUE;

CREATE TRIGGER trg_jobs_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_businesses_updated_at
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMENT ON TABLE public.jobs IS 'Local job postings within a mohalla';
COMMENT ON TABLE public.services IS 'Neighborhood services offered by residents';
COMMENT ON TABLE public.businesses IS 'Local business directory entries';
COMMENT ON TABLE public.reviews IS 'Ratings and reviews for businesses and services';
