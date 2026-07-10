import type { SupabaseClient } from "@supabase/supabase-js";

import { humanizeDbConstraintError } from "@/shared/lib/validation/content-constraints";

/**
 * Syncs profile/membership with the owned community (if needed) and returns the
 * community id that satisfies RLS (`get_auth_community_id()` + `is_approved_member`).
 */
export async function ensureCommunityContextForWrite(
  supabase: SupabaseClient,
): Promise<string> {
  const { syncOwnedCommunityAction } = await import(
    "@/features/communities/application/actions/community.actions"
  );

  const syncResult = await syncOwnedCommunityAction();
  if (syncResult.error) {
    throw new Error(syncResult.error);
  }

  const { data: authCommunityId, error: rpcError } = await supabase.rpc("get_auth_community_id");
  if (!rpcError && authCommunityId) {
    return authCommunityId as string;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("Not authenticated");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("community_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(profileError.message);
  }

  if (profile?.community_id) {
    return profile.community_id;
  }

  if (syncResult.communityId) {
    return syncResult.communityId;
  }

  const { data: ownedId, error: ownedError } = await supabase.rpc("get_owned_community_id");
  if (!ownedError && ownedId) {
    return ownedId as string;
  }

  throw new Error("No community assigned. Join or create a community first.");
}

export function getMutationErrorMessage(error: unknown, fallback = "Please try again."): string {
  if (error instanceof Error && error.message.trim()) {
    return humanizeDbConstraintError(error.message.trim());
  }
  return fallback;
}
