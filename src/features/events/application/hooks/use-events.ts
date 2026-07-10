"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  createCommunityEvent,
  deleteCommunityEvent,
  fetchCommunityEvents,
  rsvpCommunityEvent,
} from "@/features/events/infrastructure/api/events-repository";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";
import { ensureCommunityContextForWrite } from "@/shared/lib/supabase/ensure-community-context";
import { subscribeTableInvalidation } from "@/shared/lib/supabase/realtime";

export function useEvents() {
  const profile = useProfile();
  const { community } = useCurrentCommunity();
  const communityId = profile?.communityId ?? community?.id;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [QUERY_KEYS.EVENTS, communityId],
    queryFn: async () => {
      if (!communityId) return [];
      const supabase = createClient();
      return fetchCommunityEvents(supabase, communityId);
    },
    enabled: Boolean(communityId),
    staleTime: QUERY_CACHE.FEATURE,
  });

  useEffect(() => {
    if (!communityId) return;
    const supabase = createClient();
    return subscribeTableInvalidation({
      supabase,
      channelName: `events-${communityId}`,
      table: "events",
      filter: `community_id=eq.${communityId}`,
      queryClient,
      queryKey: [QUERY_KEYS.EVENTS, communityId],
    });
  }, [communityId, queryClient]);

  const rsvp = useMutation({
    mutationFn: async ({ eventId, joined }: { eventId: string; joined: boolean }) => {
      const supabase = createClient();
      await ensureCommunityContextForWrite(supabase);
      return rsvpCommunityEvent(supabase, eventId, joined ? "going" : "not_going");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.EVENTS, communityId] });
    },
  });

  const createEvent = useMutation({
    mutationFn: async (input: {
      title: string;
      description: string;
      location: string;
      startsAt: string;
      endsAt?: string;
      category?: string;
    }) => {
      const supabase = createClient();
      const communityId = await ensureCommunityContextForWrite(supabase);
      return createCommunityEvent(supabase, { communityId, ...input });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.EVENTS, communityId] });
    },
  });

  const removeEvent = useMutation({
    mutationFn: async (eventId: string) => {
      const supabase = createClient();
      return deleteCommunityEvent(supabase, eventId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.EVENTS, communityId] });
    },
  });

  return {
    events: query.data ?? [],
    isLoading: query.isLoading,
    rsvp,
    createEvent,
    removeEvent,
  };
}

export function formatEventDate(iso: string) {
  const date = new Date(iso);
  return {
    month: date.toLocaleString("en-US", { month: "short" }),
    day: date.getDate().toString(),
    time: date.toLocaleString("en-US", { hour: "numeric", minute: "2-digit" }),
  };
}
