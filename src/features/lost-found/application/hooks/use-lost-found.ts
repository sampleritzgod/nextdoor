"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createLostFoundItem,
  fetchLostFoundItems,
} from "@/features/lost-found/infrastructure/api/lost-found-repository";
import { formatRelativeTime } from "@/features/feed/application/hooks/use-feed";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";
import { ensureCommunityContextForWrite } from "@/shared/lib/supabase/ensure-community-context";

export function useLostFound(search: string, status: string) {
  const profile = useProfile();
  const { community } = useCurrentCommunity();
  const communityId = profile?.communityId ?? community?.id;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [QUERY_KEYS.LOST_FOUND, communityId, search, status],
    queryFn: async () => {
      if (!communityId) return [];
      const supabase = createClient();
      return fetchLostFoundItems(supabase, { communityId, search, status });
    },
    enabled: Boolean(communityId),
    staleTime: QUERY_CACHE.FEATURE,
  });

  const reportItem = useMutation({
    mutationFn: async (input: {
      title: string;
      body: string;
      status: "Found" | "Lost";
      location?: string;
    }) => {
      const supabase = createClient();
      const communityId = await ensureCommunityContextForWrite(supabase);
      return createLostFoundItem(supabase, { communityId, ...input });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.LOST_FOUND, communityId] });
    },
  });

  return {
    items: query.data ?? [],
    isLoading: query.isLoading,
    reportItem,
    formatTime: formatRelativeTime,
  };
}
