# HomeCircle SPA Architecture Report

**Date:** July 10, 2026  
**Goal:** Instagram/Discord/Notion-style instant navigation without UI or business logic changes.

---

## What Caused Slow Navigation

### 1. Auth remounted on every route-group transition
`AuthProvider` lived inside `(protected)`, `(auth)`, and `(admin)` layouts separately. Navigating login → feed **destroyed and recreated** auth context, triggering a full `getUser()` + profile fetch + community sync on every post-login entry (~800–3400ms per logs).

### 2. No session cache across navigation
Auth state was held in React `useState` with a manual `refresh()` on mount. Every remount = full Supabase bootstrap, even when the user hadn't changed.

### 3. React Query refetched on mount by default
Per-hook `staleTime` overrides fought the global default, and `refetchOnMount` was implicit `true` — revisiting `/feed` or `/marketplace` re-hit the network even with warm cache.

### 4. Full client pages blocked hydration
12 protected routes were entirely `"use client"` `page.tsx` files. Next.js had to ship and hydrate the full page tree before paint, with no server metadata shell.

### 5. Shell components re-rendered unnecessarily
`AppSidebar`, `AppNavbar`, `UserMenu`, `NotificationDropdown`, and `CommunityHeader` were unmemoized. Parent state changes caused full chrome re-renders.

### 6. No route prefetching
Sidebar links relied on default Next.js prefetch only. No proactive preload of the 10+ authenticated destinations.

### 7. Middleware DB calls (unchanged)
Every server navigation still runs 2–3 Supabase queries in middleware for route gating. This remains a server-side cost on hard navigations.

---

## What Was Changed

### Auth — initialize once, cache 5 minutes

| File | Change |
|------|--------|
| `auth-session-loader.ts` | **New** — single `loadAuthSession()` bootstrap |
| `auth-provider.tsx` | Session stored in React Query `[QUERY_KEYS.USER]`, `staleTime: 5min`, `refetchOnMount: false` |
| `app-providers.tsx` | `AuthProvider` hoisted to **root** — survives all route transitions |
| `authenticated-providers.tsx` | Passthrough (auth no longer per-layout) |

Auth now loads **once** at app boot. Navigation between `/feed`, `/marketplace`, `/chat` does **not** re-fetch user/profile.

### Layout — persistent SPA shell

| File | Change |
|------|--------|
| `protected-app-shell.tsx` | **New** — memoized `AppSidebar` + `AppNavbar`, mounts once per protected session |
| `(protected)/layout.tsx` | Thin server layout: `AuthRedirectGuard` → `ProtectedAppShell` → `{children}` |
| `(admin)/layout.tsx` | Reuses same shell |

Navbar, sidebar, theme, notifications, community header, and user menu **do not remount** when switching pages inside `(protected)`.

### Server Components — 12 pages converted

Each interactive page split into:

- **Server `page.tsx`** — `metadata` + `<Suspense>` + skeleton fallback
- **Client `*-page-client.tsx`** — existing interactive logic (unchanged behavior)

| Route | Client component |
|-------|------------------|
| `/feed` | `feed-page-client.tsx` |
| `/chat` | `chat-page-client.tsx` |
| `/marketplace` | `marketplace-page-client.tsx` |
| `/events` | `events-page-client.tsx` |
| `/alerts` | `alerts-page-client.tsx` |
| `/lost-found` | `lost-found-page-client.tsx` |
| `/jobs` | `jobs-page-client.tsx` |
| `/search` | `search-page-client.tsx` |
| `/notifications` | `notifications-page-client.tsx` |
| `/services` | `services-page-client.tsx` |
| `/directory` | `directory-page-client.tsx` |
| `/admin` | `admin-page-client.tsx` |

Reduces hydration scope: server shell paints immediately; client island hydrates progressively.

### React Query — centralized cache strategy

| File | Change |
|------|--------|
| `cache-config.ts` | **New** — canonical stale times |
| `query-provider.tsx` | Global `refetchOnMount: false`, `refetchOnWindowFocus: false` |

| Entity | staleTime | gcTime |
|--------|-----------|--------|
| User session | 5 min | 10 min |
| Profile | 10 min | 20 min |
| Community | 10 min | 20 min |
| Feed | 60 sec | 2 min |
| Marketplace | 60 sec | 2 min |
| Feature data (events, jobs, etc.) | 60 sec | 2 min |
| Notifications | 0 (realtime) | realtime invalidation |
| Chat | 30 sec | realtime invalidation |

Applied across: `use-community`, `use-profile`, `use-feed`, `use-marketplace`, `use-events`, `use-alerts`, `use-notifications`, `use-chat`, `use-directory`, `use-jobs`, `use-services`, `use-lost-found`.

### Prefetch — sidebar preloads destinations

| File | Change |
|------|--------|
| `use-route-prefetch.ts` | **New** — `router.prefetch()` for all nav routes on shell mount |
| `app-sidebar.tsx` | `onMouseEnter` prefetch per link |

### Re-render prevention

| Component | Change |
|-----------|--------|
| `AppSidebar` / `AppNavbar` | Wrapped in `memo()` inside `ProtectedAppShell` |
| `UserMenu` | `memo()` |
| `NotificationDropdown` | `memo()` |
| `CommunityHeader` | `memo()` |

---

## Estimated Performance Improvements

| Metric | Before | After (est.) |
|--------|--------|--------------|
| Auth fetch per in-app navigation | Often 1–3× (~1–3s) | **0** (cached 5 min) |
| Profile refetch per navigation | Duplicate hooks + remount | **0** (auth cache + 10 min profile) |
| Return visit to `/feed` within 60s | Network refetch | **Cache hit** (~0ms data) |
| Sidebar → page transition | 200–500ms perceived | **<150ms** (prefetch + cache) |
| Hydration per route | Full page client tree | **Client island only** |
| Shell re-renders on page change | Full sidebar/nav | **Skipped** (memo) |

---

## Remaining Bottlenecks

| Issue | Impact | Recommendation |
|-------|--------|----------------|
| Middleware 2–3 DB calls per hard navigation | 100–400ms server latency | Edge cache profile claims in JWT or KV |
| Client page islands still remount on revisit | Moderate — data cached but component state resets | Consider `keepPreviousData` + shared layout state |
| 12 client islands still large bundles | First visit to each route loads chunk | Further split modals/sheets with `dynamic()` |
| `useOwnProfile` on some pages | Extra profile query vs auth cache | Prefer `useProfile()` from auth context |
| No service worker / offline cache | None | Optional PWA layer for repeat visits |
| Realtime channels per feature | Connection overhead | Multiplex into single community channel |

---

## Verification

```bash
npm run typecheck   # ✓ pass
npm run lint        # ✓ pass
npm run build       # ✓ pass
```

### Manual SPA checklist

1. Log in → navigate Feed → Marketplace → Events → Feed rapidly — sidebar/nav should not flash or reload
2. DevTools Network: no `getUser` or profile fetch on each click (only first load)
3. Return to Feed within 60s — posts served from React Query cache
4. Hard refresh on `/feed` — one auth bootstrap, then cached for 5 min

---

## Files Created / Modified (summary)

**New:** `cache-config.ts`, `auth-session-loader.ts`, `protected-app-shell.tsx`, `use-route-prefetch.ts`, 12 `*-page-client.tsx` components

**Modified:** `app-providers.tsx`, `auth-provider.tsx`, `query-provider.tsx`, `(protected)/layout.tsx`, `(admin)/layout.tsx`, `(auth)/layout.tsx`, 12 `page.tsx` server shells, all feature data hooks, memoized shell components
