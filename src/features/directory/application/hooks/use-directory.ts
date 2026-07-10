"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchDirectoryMembers } from "@/features/directory/infrastructure/api/directory-repository";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";

export function useDirectory(search: string, roleFilter: string) {
  const profile = useProfile();
  const { community } = useCurrentCommunity();
  const communityId = profile?.communityId ?? community?.id;

  return useQuery({
    queryKey: [QUERY_KEYS.DIRECTORY, communityId, search, roleFilter],
    queryFn: async () => {
      if (!communityId) return [];
      const supabase = createClient();
      return fetchDirectoryMembers(supabase, { communityId, search, roleFilter });
    },
    enabled: Boolean(communityId),
    staleTime: QUERY_CACHE.FEATURE,
  });
}
