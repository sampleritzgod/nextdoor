"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import type { CommunityRequest } from "@/features/communities/domain";
import { useCommunityStore } from "@/features/communities/application/stores/community-store";
import { mapDbCommunityRole } from "@/features/communities/domain/constants";
import {
  fetchCommunity,
  fetchDashboardStats,
  fetchPendingRequests,
} from "@/features/communities/infrastructure/api/communities-repository";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { fetchOwnedCommunityId } from "@/features/communities/application/lib/resolve-user-community";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";

export function useCurrentCommunity() {
  const profile = useProfile();
  const { currentCommunity, setCurrentCommunity, userRole, setUserRole } =
    useCommunityStore();

  const profileCommunityId = profile?.communityId ?? null;

  const ownedCommunityQuery = useQuery({
    queryKey: [QUERY_KEYS.COMMUNITY, "owned", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      const supabase = createClient();
      return fetchOwnedCommunityId(supabase, profile.id);
    },
    enabled: Boolean(profile?.id) && !profileCommunityId,
    staleTime: QUERY_CACHE.COMMUNITY,
    refetchOnMount: false,
  });

  const communityId = profileCommunityId ?? ownedCommunityQuery.data ?? null;

  const query = useQuery({
    queryKey: [QUERY_KEYS.COMMUNITY, communityId],
    queryFn: async () => {
      if (!communityId) return null;
      const supabase = createClient();
      return fetchCommunity(supabase, communityId);
    },
    enabled: Boolean(communityId),
    staleTime: QUERY_CACHE.COMMUNITY,
    refetchOnMount: false,
    placeholderData: (previous) =>
      previous ?? (currentCommunity?.id === communityId ? currentCommunity : undefined),
  });

  const resolvedRole =
    profile?.role && profile.role !== "guest"
      ? mapDbCommunityRole(profile.role)
      : communityId && ownedCommunityQuery.data === communityId
        ? "owner"
        : mapDbCommunityRole(profile?.role);

  useEffect(() => {
    if (query.data) {
      if (!currentCommunity || currentCommunity.id !== query.data.id) {
        setCurrentCommunity(query.data);
      }
      return;
    }
    if (!communityId && currentCommunity) {
      setCurrentCommunity(null);
    }
  }, [query.data, currentCommunity, communityId, setCurrentCommunity]);

  useEffect(() => {
    if (resolvedRole !== userRole) {
      setUserRole(resolvedRole);
    }
  }, [resolvedRole, userRole, setUserRole]);

  const isResolvingCommunity =
    !currentCommunity &&
    !profile?.communityId &&
    Boolean(profile?.id) &&
    ownedCommunityQuery.isLoading;

  return {
    community: query.data ?? currentCommunity,
    role: resolvedRole,
    communityId,
    isLoading: isResolvingCommunity,
    refetch: query.refetch,
  };
}

export function useCommunityDashboard() {
  const { community } = useCurrentCommunity();

  return useQuery({
    queryKey: [QUERY_KEYS.COMMUNITY_STATS, community?.id],
    queryFn: async () => {
      if (!community) return null;
      const supabase = createClient();
      return fetchDashboardStats(supabase, community.id);
    },
    enabled: Boolean(community?.id),
  });
}

export function usePendingJoinRequests() {
  const { community } = useCurrentCommunity();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [QUERY_KEYS.COMMUNITY_REQUESTS, community?.id],
    queryFn: async () => {
      if (!community) return [];
      const supabase = createClient();
      return fetchPendingRequests(supabase, community.id);
    },
    enabled: Boolean(community?.id),
  });

  useEffect(() => {
    if (!community?.id) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`community-requests-${community.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "community_requests",
          filter: `community_id=eq.${community.id}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: [QUERY_KEYS.COMMUNITY_REQUESTS, community.id],
          });
          void queryClient.invalidateQueries({
            queryKey: [QUERY_KEYS.COMMUNITY_STATS, community.id],
          });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [community?.id, queryClient]);

  const approveMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const supabase = createClient();
      const { approveJoinRequest } = await import(
        "@/features/communities/infrastructure/api/communities-repository"
      );
      return approveJoinRequest(supabase, requestId);
    },
    onMutate: async (requestId) => {
      await queryClient.cancelQueries({
        queryKey: [QUERY_KEYS.COMMUNITY_REQUESTS, community?.id],
      });
      const previous = queryClient.getQueryData([
        QUERY_KEYS.COMMUNITY_REQUESTS,
        community?.id,
      ]);
      queryClient.setQueryData(
        [QUERY_KEYS.COMMUNITY_REQUESTS, community?.id],
        (old: CommunityRequest[] | undefined) =>
          (old ?? []).filter((r) => r.id !== requestId),
      );
      return { previous };
    },
    onError: (_err, _id, context) => {
      queryClient.setQueryData(
        [QUERY_KEYS.COMMUNITY_REQUESTS, community?.id],
        context?.previous,
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.COMMUNITY_REQUESTS] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.COMMUNITY_STATS] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const supabase = createClient();
      const { rejectJoinRequest } = await import(
        "@/features/communities/infrastructure/api/communities-repository"
      );
      return rejectJoinRequest(supabase, requestId);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.COMMUNITY_REQUESTS] });
    },
  });

  return {
    requests: query.data ?? [],
    isLoading: query.isLoading,
    approve: approveMutation.mutate,
    reject: rejectMutation.mutate,
    isApproving: approveMutation.isPending,
    isRejecting: rejectMutation.isPending,
  };
}
