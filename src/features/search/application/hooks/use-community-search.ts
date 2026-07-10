"use client";

import { useQuery } from "@tanstack/react-query";

import { searchCommunityContent } from "@/features/search/infrastructure/api/search-repository";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { QUERY_KEYS } from "@/shared/constants";
import { createClient } from "@/shared/lib/supabase/client";

export function useCommunitySearch(query: string) {
  const profile = useProfile();
  const { community } = useCurrentCommunity();
  const communityId = profile?.communityId ?? community?.id;

  return useQuery({
    queryKey: [QUERY_KEYS.SEARCH, communityId, query],
    queryFn: async () => {
      if (!communityId || !query.trim()) return [];
      const supabase = createClient();
      return searchCommunityContent(supabase, { communityId, query });
    },
    enabled: Boolean(communityId) && query.trim().length > 1,
    staleTime: 10_000,
  });
}
