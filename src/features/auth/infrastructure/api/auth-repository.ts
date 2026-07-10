import type { SupabaseClient } from "@supabase/supabase-js";

import {
  mapDbRole,
  type AuthProfile,
  type UserSessionDevice,
} from "@/features/auth/domain";
import { isOnboardingCompleted } from "@/features/auth/domain/onboarding";
import {
  fetchOwnedCommunityId,
  isCommunityOwner,
} from "@/features/communities/application/lib/resolve-user-community";
import { isDatabaseSchemaReady } from "@/shared/lib/supabase/schema-ready";

type ProfileRow = {
  id: string;
  community_id: string | null;
  display_name: string;
  avatar_url: string | null;
  email: string | null;
  phone: string | null;
  is_verified: boolean;
  verification_status: string;
  privacy_settings: Record<string, unknown> | null;
};

type MembershipRow = {
  role: string;
  status: string;
};

function buildAuthProfile(
  row: ProfileRow,
  membership: MembershipRow | null,
  ownedCommunityId: string | null,
): AuthProfile {
  let communityId = row.community_id ?? ownedCommunityId;
  let membershipRole =
    membership?.status === "active" ? membership?.role ?? null : null;
  let memberStatus = membership?.status ?? null;

  if (ownedCommunityId && (!communityId || ownedCommunityId === communityId)) {
    communityId = ownedCommunityId;
    membershipRole = "owner";
    memberStatus = "active";
  } else if (communityId && membership?.status !== "active") {
    if (ownedCommunityId === communityId) {
      membershipRole = "owner";
      memberStatus = "active";
    }
  }

  const role = communityId ? mapDbRole(membershipRole ?? "guest") : "guest";

  return {
    id: row.id,
    communityId,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    email: row.email,
    phone: row.phone,
    isVerified: row.is_verified,
    verificationStatus: row.verification_status,
    role,
    memberStatus,
    completed: isOnboardingCompleted(row.privacy_settings, Boolean(communityId)),
  };
}

export async function fetchAuthProfile(
  supabase: SupabaseClient,
  userId: string,
): Promise<AuthProfile | null> {
  if (!(await isDatabaseSchemaReady(supabase))) {
    return null;
  }

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select(
      `
      id,
      community_id,
      display_name,
      avatar_url,
      email,
      phone,
      is_verified,
      verification_status,
      privacy_settings
    `,
    )
    .eq("id", userId)
    .maybeSingle();

  const ownedCommunityId = await fetchOwnedCommunityId(supabase, userId);

  if (profileError || !profileRow) {
    if (!ownedCommunityId) {
      return null;
    }

    return {
      id: userId,
      communityId: ownedCommunityId,
      displayName: "Neighbor",
      avatarUrl: null,
      email: null,
      phone: null,
      isVerified: false,
      verificationStatus: "unverified",
      role: "owner",
      memberStatus: "active",
      completed: true,
    };
  }

  const { data: membershipRow } = await supabase
    .from("community_members")
    .select("role, status")
    .eq("user_id", userId)
    .maybeSingle();

  let profile = buildAuthProfile(
    profileRow as ProfileRow,
    (membershipRow as MembershipRow | null) ?? null,
    ownedCommunityId,
  );

  if (
    profile.communityId &&
    profile.role === "guest" &&
    (await isCommunityOwner(supabase, userId, profile.communityId))
  ) {
    profile = {
      ...profile,
      role: "owner",
      memberStatus: "active",
    };
  }

  return profile;
}

export async function fetchUserSessions(
  supabase: SupabaseClient,
  userId: string,
): Promise<UserSessionDevice[]> {
  const { data, error } = await supabase
    .from("user_sessions")
    .select("id, device_name, device_type, ip_address, is_current, last_active_at, created_at")
    .eq("user_id", userId)
    .is("revoked_at", null)
    .order("last_active_at", { ascending: false });

  if (error || !data) return [];

  return data.map((session) => ({
    id: session.id,
    deviceName: session.device_name,
    deviceType: session.device_type,
    ipAddress: session.ip_address,
    isCurrent: session.is_current,
    lastActiveAt: session.last_active_at,
    createdAt: session.created_at,
  }));
}

const sessionTouchInFlight = new Set<string>();

/** null = unknown, false = RPC missing (run HOTFIX-user-sessions.sql), true = ready */
let touchUserSessionRpcReady: boolean | null = null;

export async function upsertUserSession(
  supabase: SupabaseClient,
  params: {
    userId: string;
    authSessionId?: string;
    deviceName?: string;
    deviceType?: string;
    userAgent?: string;
  },
) {
  if (!params.authSessionId) return;
  if (touchUserSessionRpcReady === false) return;
  if (sessionTouchInFlight.has(params.authSessionId)) return;
  sessionTouchInFlight.add(params.authSessionId);

  try {
    if (!(await isDatabaseSchemaReady(supabase))) return;

    const { error: rpcError } = await supabase.rpc("touch_user_session", {
      p_auth_session_id: params.authSessionId,
      p_device_name: params.deviceName ?? "Unknown device",
      p_device_type: params.deviceType ?? "web",
      p_user_agent: params.userAgent ?? null,
    });

    if (!rpcError) {
      touchUserSessionRpcReady = true;
      return;
    }

    const missing =
      rpcError.code === "PGRST202" ||
      rpcError.code === "42883" ||
      /could not find the function|does not exist|404/i.test(rpcError.message ?? "");

    if (missing) {
      touchUserSessionRpcReady = false;
      return;
    }
  } catch {
    // Session tracking is best-effort.
  } finally {
    sessionTouchInFlight.delete(params.authSessionId);
  }
}

export async function revokeUserSession(
  supabase: SupabaseClient,
  userId: string,
  sessionId: string,
) {
  return supabase
    .from("user_sessions")
    .update({ revoked_at: new Date().toISOString(), is_current: false })
    .eq("id", sessionId)
    .eq("user_id", userId);
}

export async function revokeAllOtherSessions(
  supabase: SupabaseClient,
  userId: string,
  currentSessionId?: string,
) {
  let query = supabase
    .from("user_sessions")
    .update({ revoked_at: new Date().toISOString(), is_current: false })
    .eq("user_id", userId)
    .is("revoked_at", null);

  if (currentSessionId) {
    query = query.neq("auth_session_id", currentSessionId);
  }

  return query;
}
