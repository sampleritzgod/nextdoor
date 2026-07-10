import type { SupabaseClient } from "@supabase/supabase-js";

export async function fetchOwnedCommunityId(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const { data: rpcId, error: rpcError } = await supabase.rpc("get_owned_community_id");

  if (!rpcError && rpcId) {
    return rpcId as string;
  }

  const { data, error } = await supabase
    .from("communities")
    .select("id")
    .eq("owner_id", userId)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data.id;
}

export async function isCommunityOwner(
  supabase: SupabaseClient,
  userId: string,
  communityId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("communities")
    .select("id")
    .eq("id", communityId)
    .eq("owner_id", userId)
    .maybeSingle();

  return Boolean(data);
}
