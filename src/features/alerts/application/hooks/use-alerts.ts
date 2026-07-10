"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  createCommunityAlert,
  fetchActiveAlerts,
  mapAlertSeverity,
} from "@/features/alerts/infrastructure/api/alerts-repository";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { formatRelativeTime } from "@/features/feed/application/hooks/use-feed";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";
import { ensureCommunityContextForWrite } from "@/shared/lib/supabase/ensure-community-context";
import { subscribeTableInvalidation } from "@/shared/lib/supabase/realtime";

export { mapAlertSeverity };

export function useAlerts() {
  const profile = useProfile();
  const { community } = useCurrentCommunity();
  const communityId = profile?.communityId ?? community?.id;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [QUERY_KEYS.ALERTS, communityId],
    queryFn: async () => {
      if (!communityId) return [];
      const supabase = createClient();
      return fetchActiveAlerts(supabase, communityId);
    },
    enabled: Boolean(communityId),
    staleTime: QUERY_CACHE.FEATURE,
  });

  useEffect(() => {
    if (!communityId) return;
    const supabase = createClient();
    return subscribeTableInvalidation({
      supabase,
      channelName: `alerts-${communityId}`,
      table: "alerts",
      filter: `community_id=eq.${communityId}`,
      queryClient,
      queryKey: [QUERY_KEYS.ALERTS, communityId],
    });
  }, [communityId, queryClient]);

  const reportEmergency = useMutation({
    mutationFn: async (input: { title: string; body: string }) => {
      const supabase = createClient();
      const communityId = await ensureCommunityContextForWrite(supabase);
      return createCommunityAlert(supabase, {
        communityId,
        title: input.title,
        body: input.body,
        severity: "critical",
        alertType: "safety",
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ALERTS, communityId] });
    },
  });

  return {
    alerts: query.data ?? [],
    isLoading: query.isLoading,
    reportEmergency,
    formatTime: formatRelativeTime,
  };
}
