"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchCommunityServices } from "@/features/services/infrastructure/api/services-repository";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";

export function useServices(search: string, category: string) {
  const profile = useProfile();
  const { community } = useCurrentCommunity();
  const communityId = profile?.communityId ?? community?.id;

  return useQuery({
    queryKey: [QUERY_KEYS.SERVICES, communityId, search, category],
    queryFn: async () => {
      if (!communityId) return [];
      const supabase = createClient();
      return fetchCommunityServices(supabase, { communityId, search, category });
    },
    enabled: Boolean(communityId),
    staleTime: QUERY_CACHE.FEATURE,
  });
}
