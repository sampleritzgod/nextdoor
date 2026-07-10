"use client";

import { useQuery } from "@tanstack/react-query";

import type { SearchCommunityInput } from "@/features/communities/schemas";
import { searchCommunities } from "@/features/communities/infrastructure/api/communities-repository";
import { QUERY_KEYS } from "@/shared/constants";
import { createClient } from "@/shared/lib/supabase/client";

export function useCommunitySearch(params: SearchCommunityInput, enabled = true) {
  return useQuery({
    queryKey: [QUERY_KEYS.COMMUNITY_SEARCH, params],
    queryFn: async () => {
      const supabase = createClient();
      return searchCommunities(supabase, params);
    },
    enabled: enabled && Boolean(params.query || params.pincode || params.city || params.inviteCode),
    staleTime: 30_000,
  });
}
