"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchActiveAlerts } from "@/features/alerts/infrastructure/api/alerts-repository";
import { fetchDirectoryMembers } from "@/features/directory/infrastructure/api/directory-repository";
import { fetchCommunityEvents } from "@/features/events/infrastructure/api/events-repository";
import { fetchMarketplaceListings } from "@/features/marketplace/infrastructure/api/marketplace-repository";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE, gcTime } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";

const SIDEBAR_STALE_MS = QUERY_CACHE.COMMUNITY;

export function useFeedSidebarSummary() {
  const profile = useProfile();
  const { community } = useCurrentCommunity();
  const communityId = profile?.communityId ?? community?.id;

  return useQuery({
    queryKey: [QUERY_KEYS.FEED_SIDEBAR, communityId],
    queryFn: async () => {
      if (!communityId) {
        return { events: [], members: [], listings: [], alerts: [] };
      }

      const supabase = createClient();
      const [events, members, listings, alerts] = await Promise.all([
        fetchCommunityEvents(supabase, communityId),
        fetchDirectoryMembers(supabase, { communityId, search: "", roleFilter: "All" }),
        fetchMarketplaceListings(supabase, { communityId, search: "", category: "All" }),
        fetchActiveAlerts(supabase, communityId),
      ]);

      return {
        events: events.slice(0, 4),
        members: members.slice(0, 5),
        listings: listings.slice(0, 3),
        alerts: alerts.slice(0, 2),
      };
    },
    enabled: Boolean(communityId),
    staleTime: SIDEBAR_STALE_MS,
    gcTime: gcTime(SIDEBAR_STALE_MS),
  });
}
