import type { AuthSession } from "@/features/auth/domain";
import { authClient } from "@/features/auth/infrastructure/api/auth-client";
import { fetchAuthProfile, upsertUserSession } from "@/features/auth/infrastructure/api/auth-repository";
import {
  clearAuthCache,
  readAuthCache,
  writeAuthCache,
} from "@/features/auth/application/lib/auth-session-cache";
import { syncOwnedCommunityAction } from "@/features/communities/application/actions/community.actions";
import { fetchOwnedCommunityId } from "@/features/communities/application/lib/resolve-user-community";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { isSupabaseConfigured } from "@/shared/lib/env";
import { createClient } from "@/shared/lib/supabase/client";

function getDeviceName() {
  if (typeof window === "undefined") return "Unknown device";
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return "iOS Device";
  if (/Android/.test(ua)) return "Android Device";
  if (/Mac/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows PC";
  if (/Linux/.test(ua)) return "Linux";
  return "Web Browser";
}

export async function trackUserSession(
  session: { user: { id: string }; access_token: string },
) {
  const supabase = createClient();
  const user = session.user;
  if (!user) return;

  try {
    const token = session.access_token;
    const signature = token.split(".")[2] ?? token.slice(-80);
    await upsertUserSession(supabase, {
      userId: user.id,
      authSessionId: `${user.id}:${signature.slice(0, 64)}`,
      deviceName: getDeviceName(),
      deviceType: "web",
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
    });
  } catch {
    // Session tracking table may not exist yet.
  }
}

async function fetchFullAuthSession(
  supabase: ReturnType<typeof createClient>,
  user: AuthSession["user"],
): Promise<AuthSession> {
  let profile = null;
  try {
    profile = await fetchAuthProfile(supabase, user.id);

    const needsPersistedLink =
      profile?.communityId &&
      (!profile.memberStatus || profile.memberStatus !== "active" || profile.role === "guest");

    if (!profile?.communityId || needsPersistedLink) {
      const sync = await syncOwnedCommunityAction();
      if (sync.synced || sync.communityId) {
        profile = await fetchAuthProfile(supabase, user.id);
      }
    }

    if (profile && !profile.communityId) {
      const ownedId = await fetchOwnedCommunityId(supabase, user.id);
      if (ownedId) {
        profile = {
          ...profile,
          communityId: ownedId,
          role: "owner" as const,
          memberStatus: "active",
          completed: true,
        };
      }
    }
  } catch {
    profile = null;
  }

  return { user, profile };
}

/**
 * Background refresh — returns cached session instantly when fresh,
 * otherwise fetches profile once and persists to sessionStorage.
 */
let inflightSession: Promise<AuthSession | null> | null = null;

async function loadAuthSessionInner(): Promise<AuthSession | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = createClient();
  const {
    data: { session: authSession },
  } = await supabase.auth.getSession();

  const user = authSession?.user;
  if (!user) {
    clearAuthCache();
    return null;
  }

  const cached = readAuthCache();
  if (
    cached?.session?.user?.id === user.id &&
    cached.session.profile &&
    Date.now() - cached.updatedAt < QUERY_CACHE.USER
  ) {
    return cached.session;
  }

  const fullSession = await fetchFullAuthSession(supabase, user);
  writeAuthCache({
    session: fullSession,
    community: cached?.community ?? null,
  });

  return fullSession;
}

/** Deduplicates concurrent session loads (login navigation + provider mount). */
export async function loadAuthSession(): Promise<AuthSession | null> {
  if (inflightSession) return inflightSession;

  inflightSession = loadAuthSessionInner().finally(() => {
    inflightSession = null;
  });

  return inflightSession;
}

export function subscribeAuthChanges(
  onSignedOut: () => void,
  onSignedIn: () => void,
) {
  if (!isSupabaseConfigured()) return () => {};

  const {
    data: { subscription },
  } = authClient.onAuthStateChange(async (event, authSession) => {
    if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;

    if (!authSession?.user) {
      clearAuthCache();
      onSignedOut();
      return;
    }

    if (event === "SIGNED_IN") {
      await trackUserSession(authSession);
      return;
    }

    onSignedIn();
  });

  return () => subscription.unsubscribe();
}
