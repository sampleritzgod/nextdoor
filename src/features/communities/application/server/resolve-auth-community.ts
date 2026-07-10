import { fetchOwnedCommunityId } from "@/features/communities/application/lib/resolve-user-community";
import type { ServerSupabaseClient } from "@/shared/lib/supabase/server";

async function linkProfileToCommunity(
  supabase: ServerSupabaseClient,
  userId: string,
  communityId: string,
) {
  const { error } = await supabase
    .from("profiles")
    .update({
      community_id: communityId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (error) {
    return { error: error.message };
  }

  return { success: true as const };
}

async function syncOwnedCommunityMembership(
  supabase: ServerSupabaseClient,
  userId: string,
): Promise<{ communityId?: string; error?: string }> {
  const ownedCommunityId = await fetchOwnedCommunityId(supabase, userId);
  if (!ownedCommunityId) {
    return {};
  }

  const { error: finalizeError } = await supabase.rpc("finalize_community_owner", {
    p_community_id: ownedCommunityId,
  });

  if (finalizeError) {
    const missingFinalize =
      /could not find|PGRST205|schema cache|function .* does not exist/i.test(
        finalizeError.message,
      );
    if (!missingFinalize) {
      return { error: finalizeError.message };
    }

    const linkResult = await linkProfileToCommunity(supabase, userId, ownedCommunityId);
    if (linkResult.error) {
      return { error: linkResult.error, communityId: ownedCommunityId };
    }
  } else {
    const linkResult = await linkProfileToCommunity(supabase, userId, ownedCommunityId);
    if (linkResult.error) {
      return { error: linkResult.error, communityId: ownedCommunityId };
    }
  }

  return { communityId: ownedCommunityId };
}

/**
 * Ensures profiles.community_id and membership are aligned before content inserts.
 * Posts RLS + trg_validate_post_author_community require profile.community_id = posts.community_id.
 */
export async function resolveAuthCommunityForContent(
  supabase: ServerSupabaseClient,
  userId: string,
): Promise<{ communityId: string } | { error: string }> {
  const { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .select("community_id")
    .eq("id", userId)
    .maybeSingle();

  if (profileErr) {
    return { error: profileErr.message };
  }

  let communityId = profile?.community_id ?? null;

  if (!communityId) {
    const syncResult = await syncOwnedCommunityMembership(supabase, userId);
    if (syncResult.error) {
      return { error: syncResult.error };
    }
    communityId = syncResult.communityId ?? null;
  }

  if (!communityId) {
    const { data: authCommunityId, error: authCommunityErr } = await supabase.rpc(
      "get_auth_community_id",
    );
    if (!authCommunityErr && authCommunityId) {
      communityId = authCommunityId as string;
      const linkResult = await linkProfileToCommunity(supabase, userId, communityId);
      if (linkResult.error) {
        return { error: linkResult.error };
      }
    }
  }

  if (!communityId) {
    return { error: "No community assigned. Join or create a community first." };
  }

  const { data: refreshedProfile, error: refreshErr } = await supabase
    .from("profiles")
    .select("community_id")
    .eq("id", userId)
    .maybeSingle();

  if (refreshErr) {
    return { error: refreshErr.message };
  }

  if (refreshedProfile?.community_id !== communityId) {
    const linkResult = await linkProfileToCommunity(supabase, userId, communityId);
    if (linkResult.error) {
      return { error: linkResult.error };
    }
  }

  return { communityId };
}
