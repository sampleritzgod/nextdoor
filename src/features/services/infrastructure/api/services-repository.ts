import type { SupabaseClient } from "@supabase/supabase-js";

type DbRow = Record<string, unknown>;

export type CommunityService = {
  id: string;
  title: string;
  description: string;
  category: string;
  priceText: string | null;
  ratingAvg: number;
  reviewCount: number;
  providerName: string;
  providerId: string;
  providerPhone: string | null;
};

export async function fetchCommunityServices(
  supabase: SupabaseClient,
  params: { communityId: string; search?: string; category?: string },
): Promise<CommunityService[]> {
  let query = supabase
    .from("services")
    .select(
      "id, title, description, category, price_text, rating_avg, review_count, provider_id, profiles:provider_id(display_name, phone, privacy_settings)",
    )
    .eq("community_id", params.communityId)
    .eq("is_available", true)
    .is("deleted_at", null)
    .order("rating_avg", { ascending: false });

  if (params.search?.trim()) {
    query = query.ilike("title", `%${params.search.trim()}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (data ?? [])
    .map((row) => {
      const r = row as DbRow;
      const profile = (r.profiles as DbRow | null) ?? null;
      const privacy = (profile?.privacy_settings as DbRow | null) ?? {};
      const showPhone = Boolean(privacy.show_phone);
      return {
        id: r.id as string,
        title: r.title as string,
        description: r.description as string,
        category: r.category as string,
        priceText: (r.price_text as string) ?? null,
        ratingAvg: Number(r.rating_avg ?? 0),
        reviewCount: Number(r.review_count ?? 0),
        providerName: (profile?.display_name as string) ?? "Provider",
        providerId: r.provider_id as string,
        providerPhone: showPhone ? ((profile?.phone as string) ?? null) : null,
      };
    })
    .filter((service) => {
      if (!params.category || params.category === "All") return true;
      return service.category.toLowerCase().includes(params.category.toLowerCase());
    });
}
