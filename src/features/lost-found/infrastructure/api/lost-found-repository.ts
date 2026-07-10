import type { SupabaseClient } from "@supabase/supabase-js";

type DbRow = Record<string, unknown>;

export type LostFoundItem = {
  id: string;
  title: string | null;
  body: string;
  status: "Found" | "Lost";
  location: string | null;
  reporterName: string;
  reporterId: string;
  createdAt: string;
};

function parseLostFoundStatus(body: string, title: string | null): "Found" | "Lost" {
  const text = `${title ?? ""} ${body}`.toLowerCase();
  if (text.includes("found")) return "Found";
  if (text.includes("lost")) return "Lost";
  return "Found";
}

export async function fetchLostFoundItems(
  supabase: SupabaseClient,
  params: { communityId: string; search?: string; status?: string },
): Promise<LostFoundItem[]> {
  let query = supabase
    .from("posts")
    .select("id, title, body, created_at, author_id, metadata, profiles:author_id(display_name, unit_number)")
    .eq("community_id", params.communityId)
    .eq("post_type", "lost_found")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (params.search?.trim()) {
    query = query.ilike("body", `%${params.search.trim()}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (data ?? [])
    .map((row) => {
      const r = row as DbRow;
      const profile = (r.profiles as DbRow | null) ?? null;
      const metadata = (r.metadata as DbRow | null) ?? {};
      const status = (metadata.status as string) === "lost" ? "Lost" : parseLostFoundStatus(
        r.body as string,
        (r.title as string) ?? null,
      );
      return {
        id: r.id as string,
        title: (r.title as string) ?? null,
        body: r.body as string,
        status,
        location: (metadata.location as string) ?? (profile?.unit_number as string) ?? null,
        reporterName: (profile?.display_name as string) ?? "Neighbor",
        reporterId: r.author_id as string,
        createdAt: r.created_at as string,
      };
    })
    .filter((item) => {
      if (!params.status || params.status === "All") return true;
      return item.status === params.status;
    });
}

export async function createLostFoundItem(
  supabase: SupabaseClient,
  input: {
    communityId: string;
    title: string;
    body: string;
    status: "Found" | "Lost";
    location?: string;
  },
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("posts")
    .insert({
      community_id: input.communityId,
      author_id: user.id,
      post_type: "lost_found",
      title: input.title,
      body: input.body,
      visibility: "community",
      metadata: {
        status: input.status.toLowerCase(),
        location: input.location ?? null,
      },
      published_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to report item");
  return { id: data.id as string };
}
