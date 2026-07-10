import type { SupabaseClient } from "@supabase/supabase-js";

type DbRow = Record<string, unknown>;

export type MarketplaceListing = {
  id: string;
  title: string;
  description: string;
  priceLabel: string;
  category: string | null;
  condition: string;
  sellerName: string;
  sellerId: string;
  locationNotes: string | null;
  coverUrl: string | null;
  isBookmarked: boolean;
};

function formatPrice(paise: number, currency: string) {
  if (currency === "INR") return `₹${(paise / 100).toLocaleString("en-IN")}`;
  return `${currency} ${(paise / 100).toFixed(2)}`;
}

function mapListing(row: DbRow, bookmarked: boolean): MarketplaceListing {
  const images = Array.isArray(row.images) ? (row.images as DbRow[]) : [];
  const cover = images.find((img) => img.is_cover) ?? images[0];
  return {
    id: row.id as string,
    title: row.title as string,
    description: row.description as string,
    priceLabel: formatPrice(Number(row.price_paise ?? 0), (row.currency as string) ?? "INR"),
    category: (row.category as string) ?? null,
    condition: (row.condition as string) ?? "good",
    sellerName: (row.seller_name as string) ?? "Neighbor",
    sellerId: (row.seller_id as string) ?? "",
    locationNotes: (row.location_notes as string) ?? null,
    coverUrl: (cover?.public_url as string) ?? null,
    isBookmarked: bookmarked,
  };
}

export async function fetchMarketplaceListings(
  supabase: SupabaseClient,
  params: { communityId: string; search?: string; category?: string },
): Promise<MarketplaceListing[]> {
  let query = supabase
    .from("v_marketplace_listings")
    .select("*")
    .eq("community_id", params.communityId)
    .order("created_at", { ascending: false });

  if (params.category && params.category !== "All") {
    query = query.ilike("category", params.category);
  }
  if (params.search?.trim()) {
    query = query.ilike("title", `%${params.search.trim()}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const listingIds = (data ?? []).map((row) => (row as DbRow).id as string);
  let bookmarked = new Set<string>();

  if (user && listingIds.length > 0) {
    const { data: bookmarks } = await supabase
      .from("bookmarks")
      .select("marketplace_item_id")
      .eq("user_id", user.id)
      .eq("bookmarkable_type", "marketplace_item")
      .in("marketplace_item_id", listingIds);
    bookmarked = new Set(
      (bookmarks ?? []).map((b) => (b as DbRow).marketplace_item_id as string).filter(Boolean),
    );
  }

  return (data ?? []).map((row) => mapListing(row as DbRow, bookmarked.has((row as DbRow).id as string)));
}

export async function toggleListingBookmark(supabase: SupabaseClient, itemId: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: existing } = await supabase
    .from("bookmarks")
    .select("id")
    .eq("user_id", user.id)
    .eq("bookmarkable_type", "marketplace_item")
    .eq("marketplace_item_id", itemId)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase.from("bookmarks").delete().eq("id", existing.id);
    if (error) throw new Error(error.message);
    return { bookmarked: false };
  }

  const { error } = await supabase.from("bookmarks").insert({
    user_id: user.id,
    bookmarkable_type: "marketplace_item",
    marketplace_item_id: itemId,
  });
  if (error) throw new Error(error.message);
  return { bookmarked: true };
}

export async function createMarketplaceListing(
  supabase: SupabaseClient,
  input: {
    communityId: string;
    title: string;
    description: string;
    pricePaise: number;
    category?: string;
    condition?: string;
    locationNotes?: string;
  },
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("marketplace_items")
    .insert({
      community_id: input.communityId,
      seller_id: user.id,
      title: input.title,
      description: input.description,
      price_paise: input.pricePaise,
      category: input.category ?? null,
      condition: input.condition ?? "good",
      location_notes: input.locationNotes ?? null,
      status: "active",
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to create listing");
  return { id: data.id as string };
}

export async function attachMarketplaceImage(
  supabase: SupabaseClient,
  params: { itemId: string; mediaId: string; isCover?: boolean },
) {
  const { error } = await supabase.from("marketplace_images").insert({
    item_id: params.itemId,
    media_id: params.mediaId,
    sort_order: 0,
    is_cover: params.isCover ?? true,
  });

  if (error) throw new Error(error.message);
}

export async function deleteMarketplaceListing(supabase: SupabaseClient, itemId: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase
    .from("marketplace_items")
    .update({ deleted_at: new Date().toISOString(), status: "removed" })
    .eq("id", itemId)
    .eq("seller_id", user.id);

  if (error) throw new Error(error.message);
}
