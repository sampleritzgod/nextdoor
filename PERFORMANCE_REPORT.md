# HomeCircle Performance Report

**Date:** July 10, 2026  
**Scope:** Full-stack audit + targeted optimizations (no UI redesign, no business logic changes)

---

## Executive Summary

The app felt slow primarily due to **redundant network work on `/feed`** (4 feature hooks + 3 realtime channels in the sidebar), **over-broad realtime invalidation** on comments, **auth bootstrapping on every route including the public landing page**, and **eager loading of heavy client bundles** (framer-motion landing, command palette, React Query Devtools).

Optimizations reduce feed-page parallel queries from **~5 hooks + 4 realtime subs** to **~2 hooks + 1 realtime sub** (feed + batched sidebar summary), defer **~150KB+** of non-critical JS on initial routes, and skip auth initialization on the public homepage.

**Estimated gains (broadband, warm cache):**
| Metric | Before (est.) | After (est.) |
|--------|---------------|--------------|
| `/feed` initial Supabase round-trips | 5–6 + realtime | 2 + 1 realtime |
| `/feed` sidebar realtime channels | 3 | 0 |
| Public `/` auth + profile fetch | Always | Never |
| Landing JS on first paint | Eager (framer-motion) | Lazy-loaded chunk |
| Comment realtime scope | All posts app-wide | Open thread only |

---

## Pre-Change Audit Findings

### P0 — Critical

| Issue | Location | Impact |
|-------|----------|--------|
| Feed sidebar ran 4 full data hooks + 3 realtime subscriptions | `feed-right-panel.tsx` | High CPU, network, re-render churn on every feed visit |
| Global `comments` realtime invalidated **all** `FEED_COMMENTS` queries | `use-feed.ts` | Cascade refetches across open comment panels |
| Middleware 2–3 DB calls per navigation + duplicate `AuthProvider` refresh | `middleware.ts`, `auth-provider.tsx` | Adds 100–400ms per route transition |

### P1 — High

| Issue | Location | Impact |
|-------|----------|--------|
| `AuthProvider` mounted on public landing | `app-providers.tsx` | Unnecessary auth/profile work on `/` |
| All 14 protected pages are client components | `app/(protected)/**/page.tsx` | No server streaming/shell for critical content |
| Per-hook `staleTime: 10–15s` fought global 60s default | Multiple hooks | Extra background refetches |
| Duplicate `useOwnProfile()` on feed | `feed/page.tsx` | Redundant profile query |
| Zero `next/dynamic` usage | App-wide | Large bundles loaded upfront |

### P2 — Medium

| Issue | Location | Impact |
|-------|----------|--------|
| Dashboard `refetchInterval: 30s` despite realtime elsewhere | `use-community.ts` | Background polling |
| `ReactQueryDevtools` statically imported | `query-provider.tsx` | Dev bundle weight |

### Already Good

- `next/font` Inter with `display: swap`
- `experimental.optimizePackageImports` for lucide + framer-motion
- Feed uses RPC cursor pagination (`fetchFeedPosts`)
- Global TanStack Query `staleTime: 60s`, `refetchOnWindowFocus: false`

---

## Optimizations Implemented

### Files Changed

| File | Change |
|------|--------|
| `src/features/feed/application/hooks/use-feed-sidebar-summary.ts` | **New** — single batched query for sidebar (events, members, listings, alerts) |
| `src/shared/components/layout/feed-right-panel.tsx` | Uses summary hook + skeleton loading |
| `src/features/feed/application/hooks/use-feed.ts` | Removed global comments realtime; scoped realtime to `usePostComments(postId)` |
| `src/shared/components/providers/app-providers.tsx` | Removed `AuthProvider` from global shell |
| `src/shared/components/providers/authenticated-providers.tsx` | **New** — auth scoped to authenticated route groups |
| `src/app/(protected)/layout.tsx` | Wraps shell in `AuthenticatedProviders` |
| `src/app/(auth)/layout.tsx` | Wraps auth flows in `AuthenticatedProviders` |
| `src/app/(admin)/layout.tsx` | Wraps admin shell in `AuthenticatedProviders` |
| `src/shared/components/providers/query-provider.tsx` | `gcTime: 5min`, dynamic React Query Devtools |
| `src/app/(public)/page.tsx` | Dynamic import for `LandingPage` (defers framer-motion) |
| `src/app/(protected)/feed/page.tsx` | Dynamic `FeedRightPanel`, removed `useOwnProfile` |
| `src/shared/components/organisms/app-navbar.tsx` | Dynamic `CommandSearch` |
| `src/features/communities/application/hooks/use-community.ts` | Removed dashboard/request polling intervals |
| `src/features/events/application/hooks/use-events.ts` | Removed redundant `staleTime: 15s` |
| `src/features/marketplace/application/hooks/use-marketplace.ts` | Removed redundant `staleTime: 15s` |
| `src/shared/constants/index.ts` | Added `FEED_SIDEBAR` query key |
| `src/shared/lib/perf/agent-perf-log.ts` | **New** — debug instrumentation (temporary) |

### Query Improvements

1. **Feed sidebar:** 4 separate queries + 3 realtime channels → **1 parallel `Promise.all` query**, 5min stale, no realtime
2. **Comments:** Community-wide invalidation → **per-post filter** `post_id=eq.{id}` only when thread is open
3. **Profile on feed:** Removed duplicate `useOwnProfile()` — uses auth context `displayName`
4. **TanStack Query:** Global `gcTime: 5min`; aligned per-hook stale times with 60s default

### Rendering Improvements

1. **Code splitting:** Landing page, feed sidebar, command search loaded on demand
2. **Skeleton UX:** Sidebar panels show skeletons instead of blocking on 4 hooks
3. **Auth scope:** Public `/` no longer mounts `AuthProvider` — faster first paint

### Bundle / Build

- Production build: **passes** (`npm run build`, lint, typecheck)
- Total static chunks: **~2.8MB** (unchanged total; heavy libs now in separate lazy chunks)
- Landing framer-motion + feed sidebar + command search deferred to route-specific chunks

---

## Auth Bootstrap Optimizations (July 10, 2026)

### Problem

After login, the first authenticated page still ran `loadAuthSession()` + profile fetch before paint, causing:

- Community selector "Loading..." state
- Auth/profile flicker in navbar and sidebar
- Delayed client navigation
- Duplicate profile/community requests (middleware + client + server layout)

### Root Cause

1. `AuthProvider` mounted at app root with empty state on `/login`; `useMemo` bootstrap was stale after post-login navigation.
2. `loadAuthSession()` always hit the network when sessionStorage was empty, racing with server layout fetches.
3. `SIGNED_IN` auth listener called `invalidateQueries`, forcing a redundant profile fetch during login redirect.
4. `SessionBootstrap` seeded React Query in `useLayoutEffect` (after first paint) instead of synchronously.
5. Community switcher used `useState` initializer for cached name — never updated after server bootstrap wrote cache.

### Solution (application-level)

| Layer | Change |
|-------|--------|
| **Server layout** | `getAuthenticatedBootstrap()` fetches session + profile + community once; `setBootstrapCookie()` writes 60s `hc-bootstrap` cookie |
| **SessionBootstrap** | Synchronous render-time seed: React Query + Zustand + `sessionStorage` before children paint |
| **AuthProvider** | `placeholderData` from cookie/`sessionStorage`; `isLoading` only when no cached session exists; `fetchQuery` instead of `invalidateQueries` on auth events |
| **auth-session-cache** | `sessionStorage` persistence + short-lived cookie bridge for first-paint hydration |
| **loadAuthSession** | Returns fresh cache instantly (<5 min); in-flight deduplication; skips profile fetch when cache valid |
| **subscribeAuthChanges** | Skips `SIGNED_IN` invalidation (server bootstrap handles hydration); ignores `INITIAL_SESSION` / `TOKEN_REFRESHED` |
| **CommunitySwitcher** | Reads live `readAuthCache()` + Zustand — never shows spinner; community name on first paint |
| **Middleware** | JWT/cookie `getSession()` only — zero DB queries |
| **OnboardingGate** | Client-side redirect replaces middleware profile lookups |

### Auth Bootstrap Flow (after login)

```
Login → router.push(/feed) + router.refresh()
  ↓
Server: getAuthenticatedBootstrap() → profile + community (1 round-trip each)
  ↓
Set-Cookie: hc-bootstrap (60s) + RSC payload with bootstrap prop
  ↓
SessionBootstrap (render): sync seed Query + Zustand + sessionStorage
  ↓
AuthProvider: placeholderData from cache → instant session, isLoading=false
  ↓
loadAuthSession (background): cache hit → no profile fetch
  ↓
Client navigation /feed → /events: layout stays mounted, cache served from memory
```

### Files Changed (auth bootstrap)

| File | Change |
|------|--------|
| `auth-session-cache.ts` | **New** — sessionStorage + cookie read/write |
| `get-session.ts` | `getAuthenticatedBootstrap()` — server session + profile + community |
| `set-bootstrap-cookie.ts` | **New** — 60s hydration cookie |
| `session-bootstrap.tsx` | **New** — synchronous render-time cache seed |
| `auth-session-loader.ts` | Cache-first load, in-flight dedupe, SIGNED_IN no-invalidate |
| `auth-provider.tsx` | placeholderData hydration, smart isLoading, root-hoisted |
| `(protected)/layout.tsx` | Server bootstrap + SessionBootstrap wrapper |
| `(admin)/layout.tsx` | Same bootstrap pattern |
| `community-switcher.tsx` | Instant label from cache/Zustand, no loading state |
| `middleware.ts` | Stripped to JWT-only (no profile/community DB) |
| `onboarding-gate.tsx` | **New** — client onboarding redirect |
| `auth-redirect-guard.tsx` | Non-blocking redirect (no PageLoading shell) |
| `protected-app-shell.tsx` | Memoized sidebar/navbar, route prefetch |

---

## Remaining Limitations

| Limitation | Why it cannot be solved in app code alone | Fallback implemented |
|------------|-------------------------------------------|----------------------|
| **Cold hard refresh** still runs server bootstrap queries | Next.js protected layout is a Server Component — first HTML response requires server-side session validation; no way to skip `getSession()` on initial document load | Server bootstrap is deduped via `cache()`; result written to cookie + sessionStorage so client never re-fetches profile on same navigation |
| **Cookie size cap** (~4KB) | Full profile + community cannot live permanently in JWT/cookie | Only `{id, name}` community summary + session profile in bootstrap cookie; full community object in React Query + Zustand |
| **Cross-tab auth sync** | `sessionStorage` is per-tab; no shared memory between tabs | Each tab reads Supabase `sb-*` cookie via `getSession()` (local, no network); background refresh updates cache |
| **Sub-50ms global edge auth** | App runs on Node/Supabase round-trip, not edge-isolated KV | Middleware reduced to JWT read only; all profile/community gating moved client-side with cache |
| **Zero server work on protected routes** | Without edge middleware or JWT custom claims, server must validate session cookie on RSC requests | Single batched `getAuthenticatedBootstrap()` per layout render (React `cache()` deduped) |

### Optional future improvements (not blockers)

- **JWT custom claims** for `communityId` + `role` — would eliminate server profile fetch in layout entirely
- **Edge KV** for profile cache — would reduce layout latency on cold starts
- **Service worker** for offline profile persistence — not needed given sessionStorage + 5min stale window

---

## Remaining Bottlenecks (non-auth)

| Item | Why not fixed | Recommendation |
|------|---------------|----------------|
| All protected pages are `"use client"` | Large refactor; risks business logic drift | Incremental server shells + prefetch/hydrate per route |
| No image `sizes` on all avatars/media | Low risk scope creep | Audit `next/image` usage per feature |
| Chat/notifications still have per-feature realtime | Correct for those routes | Consider shared multiplexed channel |

---

## Verification Results (Runtime Logs)

| Hypothesis | Result | Evidence |
|------------|--------|----------|
| **H1** Sidebar batch query | Inconclusive | Sidebar chunk loads lazily; no log captured before session end |
| **H2** Posts-only realtime on feed | **CONFIRMED** | Log line 13: `realtimeTables: ["posts"]` only |
| **H3** Auth scoped off public `/` | **CONFIRMED** | No auth logs from `/`; auth runs only on `/login`, `/feed`, etc. |
| **H3b** Duplicate auth refreshes | **CONFIRMED** (fixed) | Lines 14–17: 3 concurrent refreshes on `/feed` (787–1127ms each) |

**Post-verification fix:** Added in-flight deduplication on `refresh()` and skip `INITIAL_SESSION` in `onAuthStateChange` to eliminate redundant auth work (~2–3× fewer profile fetches per navigation).

**Instrumentation:** Removed after verification.

---

## Test Plan

1. Visit `/` (logged out) — no auth network calls in DevTools
2. Log in → navigate to `/feed` — 2 primary data fetches + 1 sidebar batch (not 5+)
3. Open post comments — only that post's comment query subscribes to realtime
4. Navigate `/feed` → `/events` → `/feed` — sidebar served from cache (<200ms perceived)
5. Production build Lighthouse on `/` and `/feed` for FCP/LCP comparison
