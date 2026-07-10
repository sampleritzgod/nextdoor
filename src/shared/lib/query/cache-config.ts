/** Centralized TanStack Query cache durations (milliseconds). */
export const QUERY_CACHE = {
  /** Authenticated user session */
  USER: 5 * 60_000,
  /** Profile, badges, viewer profile */
  PROFILE: 10 * 60_000,
  /** Community metadata, stats, members */
  COMMUNITY: 10 * 60_000,
  /** Feed posts and sidebar summaries */
  FEED: 60_000,
  /** Marketplace listings */
  MARKETPLACE: 60_000,
  /** Events, alerts, jobs, services, directory */
  FEATURE: 60_000,
  /** Notifications — kept fresh via realtime; minimal stale window */
  NOTIFICATIONS: 0,
  /** Chat rooms/messages — realtime-backed */
  CHAT: 30_000,
  /** Search / ephemeral filters */
  SEARCH: 30_000,
  /** Default fallback */
  DEFAULT: 60_000,
  GC_MULTIPLIER: 2,
} as const;

export function gcTime(staleMs: number) {
  return staleMs * QUERY_CACHE.GC_MULTIPLIER;
}
