import { cache } from "react";

import type { AuthSession } from "@/features/auth/domain";
import { fetchAuthProfile } from "@/features/auth/infrastructure/api/auth-repository";
import type { ServerBootstrapPayload } from "@/features/auth/application/server/bootstrap-types";
import { fetchOwnedCommunityId } from "@/features/communities/application/lib/resolve-user-community";
import { fetchCommunity } from "@/features/communities/infrastructure/api/communities-repository";
import type { Community } from "@/features/communities/domain";
import { createClient } from "@/shared/lib/supabase/server";

async function enrichProfile(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  profile: Awaited<ReturnType<typeof fetchAuthProfile>>,
): Promise<AuthSession["profile"]> {
  if (!profile) return null;

  const communityId = profile.communityId;

  if (!communityId) {
    const ownedId = await fetchOwnedCommunityId(supabase, userId);
    if (ownedId) {
      return {
        ...profile,
        communityId: ownedId,
        role: "owner",
        memberStatus: "active",
        completed: true,
      };
    }
    return profile;
  }

  return profile;
}

export const getAuthenticatedBootstrap = cache(async (): Promise<ServerBootstrapPayload | null> => {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const user = session?.user;
  if (!user) return null;

  const rawProfile = await fetchAuthProfile(supabase, user.id);
  const profile = await enrichProfile(supabase, user.id, rawProfile);

  let community: Community | null = null;
  const communityId = profile?.communityId ?? null;

  if (communityId) {
    community = await fetchCommunity(supabase, communityId);
  }

  return {
    session: { user, profile },
    community,
    updatedAt: Date.now(),
  };
});

/** @deprecated Use getAuthenticatedBootstrap */
export const getServerAuthSession = cache(async (): Promise<AuthSession | null> => {
  const bootstrap = await getAuthenticatedBootstrap();
  return bootstrap?.session ?? null;
});

export async function requireAuth(returnPath = "/feed"): Promise<AuthSession> {
  const session = await getServerAuthSession();
  if (!session) {
    const { redirect } = await import("next/navigation");
    redirect(`/login?redirect=${encodeURIComponent(returnPath)}`);
    throw new Error("Unreachable");
  }
  return session;
}

export async function requireRole(requiredRole: "owner" | "admin" | "moderator" | "member") {
  const session = await requireAuth();
  const { hasMinimumRole } = await import("@/features/auth/domain/constants");

  if (!session.profile || !hasMinimumRole(session.profile.role, requiredRole)) {
    const { redirect } = await import("next/navigation");
    redirect("/feed");
  }

  return session;
}
