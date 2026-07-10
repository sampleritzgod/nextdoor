"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  attachMarketplaceImage,
  createMarketplaceListing,
  deleteMarketplaceListing,
  fetchMarketplaceListings,
  toggleListingBookmark,
} from "@/features/marketplace/infrastructure/api/marketplace-repository";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { QUERY_KEYS, STORAGE_BUCKETS } from "@/shared/constants";
import { prepareImageForUpload } from "@/shared/lib/images/prepare-image-upload";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";
import { ensureCommunityContextForWrite } from "@/shared/lib/supabase/ensure-community-context";
import { subscribeTableInvalidation } from "@/shared/lib/supabase/realtime";

export function useMarketplace(search: string, category: string) {
  const profile = useProfile();
  const { community } = useCurrentCommunity();
  const communityId = profile?.communityId ?? community?.id;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [QUERY_KEYS.MARKETPLACE, communityId, search, category],
    queryFn: async () => {
      if (!communityId) return [];
      const supabase = createClient();
      return fetchMarketplaceListings(supabase, { communityId, search, category });
    },
    enabled: Boolean(communityId),
    staleTime: QUERY_CACHE.MARKETPLACE,
  });

  useEffect(() => {
    if (!communityId) return;
    const supabase = createClient();
    return subscribeTableInvalidation({
      supabase,
      channelName: `marketplace-${communityId}`,
      table: "marketplace_items",
      filter: `community_id=eq.${communityId}`,
      queryClient,
      queryKey: [QUERY_KEYS.MARKETPLACE, communityId],
    });
  }, [communityId, queryClient]);

  const toggleBookmark = useMutation({
    mutationFn: async (itemId: string) => {
      const supabase = createClient();
      return toggleListingBookmark(supabase, itemId);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.MARKETPLACE, communityId] });
    },
  });

  const createListing = useMutation({
    mutationFn: async (input: {
      title: string;
      description: string;
      pricePaise: number;
      category?: string;
      condition?: string;
      locationNotes?: string;
      imageFile?: File | null;
    }) => {
      const supabase = createClient();
      const communityId = await ensureCommunityContextForWrite(supabase);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { imageFile, ...listingInput } = input;

      let preparedImage: File | null = null;
      if (imageFile) {
        preparedImage = await prepareImageForUpload(imageFile);
      }

      const created = await createMarketplaceListing(supabase, { communityId, ...listingInput });

      if (preparedImage) {
        try {
          const { uploadCommunityImage, createMediaRecord } = await import("@/shared/lib/supabase/storage");
          const uploadResult = await uploadCommunityImage(supabase, {
            bucket: STORAGE_BUCKETS.MARKETPLACE,
            userId: user.id,
            communityId,
            blob: preparedImage,
            prefix: "listing",
          });
          if (!uploadResult.success) throw new Error(uploadResult.error);

          const mediaResult = await createMediaRecord(supabase, {
            communityId,
            storagePath: uploadResult.data.storagePath,
            publicUrl: uploadResult.data.publicUrl,
            mimeType: preparedImage.type || "image/jpeg",
            fileSizeBytes: preparedImage.size,
          });
          if (!mediaResult.success) throw new Error(mediaResult.error);

          await attachMarketplaceImage(supabase, {
            itemId: created.id,
            mediaId: mediaResult.data.id,
            isCover: true,
          });
        } catch (error) {
          await deleteMarketplaceListing(supabase, created.id).catch(() => undefined);
          throw error;
        }
      }

      return created;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.MARKETPLACE, communityId] });
    },
  });

  const removeListing = useMutation({
    mutationFn: async (itemId: string) => {
      const supabase = createClient();
      return deleteMarketplaceListing(supabase, itemId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.MARKETPLACE, communityId] });
    },
  });

  return {
    listings: query.data ?? [],
    isLoading: query.isLoading,
    toggleBookmark,
    createListing,
    removeListing,
  };
}
