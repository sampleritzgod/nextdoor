# HomeCircle Rebrand Refactor Report

**Date:** 2026-07-08  
**Scope:** Mohalla Connect → HomeCircle rebrand; mohalla → community domain normalization  
**Build status:** ✅ `npm run build` passes  
**TypeScript:** ✅ No errors  

---

## Summary

The codebase has been refactored to use **HomeCircle** as the product brand and **community** as the internal domain model. All application source (`src/`) is free of `mohalla` references. A new SQL migration (`00021`) repairs views, functions, triggers, and indexes that still referenced pre-rename schema objects.

---

## Branding Changes

| Before | After |
|--------|-------|
| Mohalla Connect | **HomeCircle** |
| Your HomeCircle / My Mohalla | **My Community** |
| Search your HomeCircle | **Search your community** |
| Join your HomeCircle | **Join your community** |
| Tagline (various) | **India's Trusted Private Community Network** |

**Application title:** HomeCircle (via `NEXT_PUBLIC_APP_NAME`)  
**Logo:** 🏠 emoji in navbar, sidebar, footer, auth layout (replaced "M" monogram)

---

## Files Changed

### Configuration & Docs
- `package.json` — package name `homecircle`
- `.env.example` — `NEXT_PUBLIC_APP_NAME=HomeCircle`
- `README.md` — updated tagline
- `supabase/config.toml` — project_id `homecircle`
- `docs/HOMECIRCLE.md` — terminology update

### Shared / Design System
- `src/shared/config/site.ts` — tagline + description
- `src/shared/lib/env.ts` — default app name
- `src/shared/config/navigation.ts` — "My Community" nav item
- `src/shared/components/organisms/app-navbar.tsx`
- `src/shared/components/organisms/app-sidebar.tsx`
- `src/shared/components/organisms/loading.tsx`
- `src/shared/components/molecules/search-input.tsx`
- `src/shared/components/layout/public-footer.tsx`
- `src/shared/design-system/tokens/index.ts`
- `src/app/globals.css`

### Auth (minimal)
- `src/features/auth/application/server/get-session.ts` — removed deprecated `requireMohalla` alias

### Landing & Pages
- `src/features/landing/presentation/components/landing-page.tsx`
- `src/app/not-found.tsx` — HomeCircle branding
- `src/app/(auth)/login|register|onboarding/*` — community copy
- `src/app/(protected)/community/page.tsx`
- `src/app/(protected)/profile/page.tsx`

### Communities & Profile (copy only)
- `src/features/communities/presentation/components/*` — UI strings
- `src/features/auth/presentation/components/onboarding-form.tsx`
- `src/features/profile/domain/constants.ts`

### Database
- **NEW:** `supabase/migrations/00021_community_rename_cleanup.sql`

---

## Database Changes (Migration 00021)

### Enum
- `post_visibility`: `'mohalla'` → `'community'`

### Views recreated
- `v_feed_posts` — uses `community_id`, visibility `'community'`
- `v_community_members` — replaces broken `v_mohalla_members`
- `v_marketplace_listings`, `v_active_alerts`, `v_upcoming_events`, `v_poll_results`, `v_moderation_pending`, `v_business_directory`

### Functions
| Legacy (dropped) | Canonical |
|----------------|-----------|
| `get_mohalla_feed` | `get_community_feed` |
| `get_user_mohalla_id` | `get_user_community_id` |
| `has_mohalla` | `has_community` |
| `complete_mohalla_onboarding` | `complete_community_onboarding` |
| `enforce_single_mohalla_membership` | `enforce_single_community_membership` |
| `trg_sync_mohalla_member` | `trg_sync_community_member` |
| `trg_validate_post_author_mohalla` | `trg_validate_post_author_community` |

Updated: `search_businesses`, `get_or_create_direct_chat`, `soft_delete_post` — all use `community_id`.

### Indexes renamed
All `idx_*_mohalla_*` indexes on content tables renamed to `idx_*_community_*`.

### Triggers renamed
- `trg_profiles_single_community`
- `trg_community_members_sync`
- `trg_sync_community_member`
- `trg_validate_post_author_community`
- `trg_community_member_count`

---

## RLS

No new RLS policies added. Migration `00018`/`00019` already use community helpers:
- `get_auth_community_id()`
- `is_approved_member()`
- `is_community_admin()`

Migration `00021` drops legacy mohalla-named helper functions that were only kept as aliases.

---

## Routes

No route path changes. All existing routes preserved:

| Route | Status |
|-------|--------|
| `/community`, `/communities/*` | ✅ Unchanged |
| `/profile`, `/profile/[userId]`, `/profile/settings` | ✅ Unchanged |
| `/onboarding`, `/onboarding/pending` | ✅ Unchanged |
| Auth routes | ✅ Unchanged |

---

## TypeScript / State

- Removed `requireMohalla` deprecated export
- No `mohallaId` types remain in `src/`
- Auth profile uses `communityId`
- Community store uses `currentCommunity`
- Query keys use `COMMUNITY_*` constants in communities feature

---

## Verification

| Check | Result |
|-------|--------|
| `npm run build` | ✅ Pass (34 routes) |
| TypeScript | ✅ Pass |
| `mohalla` in `src/` | ✅ None |
| ESLint | ⚠️ 7 pre-existing errors in auth/shared hooks (not introduced by this refactor) |

### ESLint (pre-existing, not modified per scope)
- `auth-provider.tsx`, `session-manager.tsx`, `alt-auth-forms.tsx`
- `theme-toggle.tsx`, `use-mobile.ts`, `use-mounted.ts`
- `invite-panel.tsx` (communities)

---

## Remaining Issues

1. **Apply migrations:** Run `supabase db reset` or apply `00021` on your Supabase instance before testing DB-dependent features.
2. **`.env.local`:** Update `NEXT_PUBLIC_APP_NAME=HomeCircle` if still set to Mohalla Connect.
3. **Historical migrations (00001–00017):** Still contain `mohalla` in filenames/comments as migration history — intentional; runtime schema is fixed by 00018 + 00021.
4. **ESLint react-hooks rules:** Pre-existing violations in auth and shared hooks need a separate cleanup pass.
5. **Supabase local project_id:** Changed to `homecircle` — may require `supabase link` reconfiguration for existing projects.

---

## Recommendations Before Continuing Development

1. Run `supabase db reset` locally and verify views/RPCs work.
2. Seed test communities and walk through: register → onboarding → join request → approval → feed.
3. Fix pre-existing ESLint errors in auth module in a dedicated PR.
4. Generate `database.types.ts` from Supabase CLI for stricter query typing.
5. Add redirect middleware for any legacy URLs if you had external links to old branding (none in codebase).
6. Update production `NEXT_PUBLIC_APP_NAME` and OG metadata in deployment environment.

---

## Intentionally Not Changed

- Feature module logic (auth, communities, profile) — only copy/branding
- `/settings` page (account settings shell)
- Placeholder feature modules (feed, marketplace, etc.)
- Migration files 00001–00020 content (append-only history)
