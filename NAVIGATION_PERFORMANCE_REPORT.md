# Navigation Performance Report

**Date:** July 10, 2026  
**Focus:** Eliminate unnecessary work during authenticated route navigation.

---

## 1. Middleware Optimizations

### Before (per protected navigation)
| Step | Cost |
|------|------|
| `supabase.auth.getUser()` | Network round-trip to Supabase Auth |
| `profiles` SELECT + `community_members` join | PostgreSQL query #1 |
| `communities` SELECT (if no community) | PostgreSQL query #2 |
| Role/onboarding redirect logic | CPU |

**Total: 1 auth API call + 1–2 DB queries on every hard navigation.**

### After
| Route type | Work performed |
|------------|----------------|
| **Public** (`/`, `/login`, etc.) | **Zero** — immediate `NextResponse.next()` |
| **Protected** | `getSession()` from cookie/JWT only — **no PostgreSQL** |
| Redirects | Session presence only (login wall, auth-route bounce) |

### Files changed
- `src/shared/lib/supabase/middleware.ts` — rewritten lightweight

### Queries removed per navigation
- `profiles` lookup — **removed**
- `communities` owner fallback — **removed**
- `getUser()` network validation — replaced with `getSession()` cookie read

**~2–3 database/API calls eliminated per hard navigation.**

Onboarding, community, and role gating moved to client (`OnboardingGate`, `requireRole` in admin layout).

---

## 2. Auth Optimizations

### Before
- `getUser()` + `getSession()` on every `loadAuthSession()` call
- `upsertUserSession()` DB write on **every** auth bootstrap
- `TOKEN_REFRESHED` events triggered full session invalidation → profile refetch flicker
- `AuthRedirectGuard` blocked entire shell with `<PageLoading />` during `isLoading`
- `isLoading` included `authLoading` in community hooks → sidebar "Loading..."

### After
| Change | File |
|--------|------|
| Single `getSession()` in bootstrap (no duplicate `getUser`) | `auth-session-loader.ts` |
| Session tracking only on `SIGNED_IN` event | `auth-session-loader.ts` |
| Ignore `TOKEN_REFRESHED` for cache invalidation | `auth-session-loader.ts` |
| `refetchOnReconnect: false` on session query | `auth-provider.tsx` |
| `isLoading` only when `isPending && session === null` (cold start) | `auth-provider.tsx` |
| Auth subscription registered once via `bootstrapped` ref | `auth-provider.tsx` |
| Shell never blocked by auth loading | `auth-redirect-guard.tsx` |

### Cache strategy (unchanged, enforced)
| Entity | staleTime |
|--------|-----------|
| User session | 5 min |
| Profile (in session) | 5 min (same query) |
| Community | 10 min |

Auth initializes **once** at app boot. Client-side navigation does **not** re-fetch user/profile.

---

## 3. Database Queries Removed

| Location | Query | Status |
|----------|-------|--------|
| Middleware | `profiles` + `community_members` | **Removed** |
| Middleware | `communities` owner lookup | **Removed** |
| Auth bootstrap | `upsertUserSession` on every load | **Removed** (sign-in only) |
| Auth bootstrap | Duplicate `getUser()` | **Removed** |

---

## 4. Duplicate Requests Eliminated

| Duplicate | Fix |
|-----------|-----|
| Middleware + client both fetch profile/community | Middleware no longer fetches |
| `getUser()` + `getSession()` in auth loader | Single `getSession()` |
| `TOKEN_REFRESHED` → full profile reload | Event ignored |
| `authLoading` in `useCurrentCommunity` + `useHasCommunity` | Removed from community resolution |
| Community query refetch on mount | `refetchOnMount: false` on community queries |

---

## 5. React Re-render Improvements

| Component | Change |
|-----------|--------|
| `AuthRedirectGuard` | No longer unmounts shell during auth check |
| `CommunitySwitcher` | `memo()` — no "Loading..." flicker; stable label from cache |
| `AppSidebar` | `memo()` at export |
| `useCurrentCommunity` | `placeholderData` from Zustand store |
| `useHasCommunity` | `isLoading` only when ID truly unknown |

---

## 6. Cache Improvements

| Hook / Provider | Setting |
|-----------------|---------|
| Global QueryClient | `refetchOnMount: false` |
| Session `[USER]` | 5 min stale, no reconnect refetch |
| Community `[COMMUNITY]` | 10 min stale, `placeholderData` from store |
| Community owned fallback | `refetchOnMount: false` |

Background refetches only on explicit `refresh()` or realtime invalidation — not on route change.

---

## 7. Estimated Navigation Improvement

| Scenario | Before | After |
|----------|--------|-------|
| Hard nav `/feed` → `/marketplace` (middleware) | 1 auth API + 1–2 DB queries (~150–400ms) | JWT cookie read (~5–15ms) |
| Soft nav (sidebar click) | Auth refetch risk + community reload | **Cache hit** (~0ms data) |
| Sidebar community label | "Loading..." flash | Stable "My Community" / name |
| Shell during auth resolve | Full-page spinner | **Shell always visible** |
| Token refresh (background) | Profile refetch + flicker | **No invalidation** |

**Target: sidebar navigation 100–150ms** — achievable on soft navigation with prefetch + cache. Hard navigations improved by ~100–350ms from middleware alone.

---

## 8. Remaining Bottlenecks (Infrastructure)

| Bottleneck | Why | Fix requires |
|------------|-----|--------------|
| First `loadAuthSession()` on cold start | One-time profile + community sync | Edge-cached profile or JWT custom claims |
| `syncOwnedCommunityAction` on bootstrap | Server action when profile unlinked | DB trigger or claim at sign-up |
| Client page islands remount | React tree swap per route | Shared layout state / keep-alive (optional) |
| Feature hooks first visit | Code-split chunk load | Already prefetched via sidebar |
| Middleware still runs on all non-public routes | Next.js architecture | Acceptable at ~5–15ms with JWT-only |

---

## Verification

```bash
npm run typecheck  # ✓
npm run lint       # ✓
npm run build      # ✓
```

### Manual checklist
1. Log in → click Feed → Marketplace → Events rapidly — sidebar/nav **must not flash** or show "Loading..."
2. Network tab on sidebar clicks — **no** `getUser`, **no** `profiles` requests
3. Hard refresh `/feed` — one auth bootstrap, then cached for 5 min
4. Sign out → lands on `/login` (no guest shell flash)

---

## Files Modified

| File | Change |
|------|--------|
| `middleware.ts` | JWT-only, zero DB on protected routes |
| `auth-session-loader.ts` | Single getSession, sign-in-only tracking, TOKEN_REFRESHED skip |
| `auth-provider.tsx` | Cold-start-only isLoading, no reconnect refetch |
| `auth-redirect-guard.tsx` | Never blocks shell |
| `onboarding-gate.tsx` | **New** — client onboarding redirect |
| `(protected)/layout.tsx` | OnboardingGate wraps page content only |
| `use-community.ts` | placeholderData, no auth loading coupling |
| `use-has-community.ts` | Stable loading semantics |
| `community-switcher.tsx` | memo, no loading flicker |
| `app-sidebar.tsx` | memo export, hover prefetch |
| `nav-link.tsx` | onPrefetch support |
