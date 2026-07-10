import type { SupabaseClient } from "@supabase/supabase-js";

type DbRow = Record<string, unknown>;

export type SearchResult = {
  id: string;
  title: string;
  type: "Marketplace" | "Event" | "Post" | "Member";
  description: string;
  price?: string;
};

function formatPrice(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN")}`;
}

export async function searchCommunityContent(
  supabase: SupabaseClient,
  params: { communityId: string; query: string },
): Promise<SearchResult[]> {
  const q = params.query.trim();
  if (!q) return [];

  const [marketplace, events, posts, members] = await Promise.all([
    supabase
      .from("v_marketplace_listings")
      .select("id, title, description, price_paise")
      .eq("community_id", params.communityId)
      .ilike("title", `%${q}%`)
      .limit(5),
    supabase
      .from("events")
      .select("id, title, description")
      .eq("community_id", params.communityId)
      .in("status", ["published", "completed"])
      .ilike("title", `%${q}%`)
      .limit(5),
    supabase
      .from("posts")
      .select("id, title, body")
      .eq("community_id", params.communityId)
      .is("deleted_at", null)
      .or(`title.ilike.%${q}%,body.ilike.%${q}%`)
      .limit(5),
    supabase
      .from("profiles")
      .select("id, display_name")
      .eq("community_id", params.communityId)
      .ilike("display_name", `%${q}%`)
      .limit(5),
  ]);

  const results: SearchResult[] = [];

  for (const row of marketplace.data ?? []) {
    const r = row as DbRow;
    results.push({
      id: r.id as string,
      title: r.title as string,
      type: "Marketplace",
      description: (r.description as string) ?? "",
      price: formatPrice(Number(r.price_paise ?? 0)),
    });
  }

  for (const row of events.data ?? []) {
    const r = row as DbRow;
    results.push({
      id: r.id as string,
      title: r.title as string,
      type: "Event",
      description: (r.description as string) ?? "",
    });
  }

  for (const row of posts.data ?? []) {
    const r = row as DbRow;
    results.push({
      id: r.id as string,
      title: (r.title as string) ?? "Community Post",
      type: "Post",
      description: (r.body as string) ?? "",
    });
  }

  for (const row of members.data ?? []) {
    const r = row as DbRow;
    results.push({
      id: r.id as string,
      title: r.display_name as string,
      type: "Member",
      description: "Verified community member",
    });
  }

  return results;
}
