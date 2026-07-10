"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/features/notifications/infrastructure/api/notifications-repository";
import { formatRelativeTime } from "@/features/feed/application/hooks/use-feed";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";
import { subscribeTableInvalidation } from "@/shared/lib/supabase/realtime";

export function useNotifications() {
  const profile = useProfile();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [QUERY_KEYS.NOTIFICATIONS, profile?.id],
    queryFn: async () => {
      const supabase = createClient();
      return fetchNotifications(supabase);
    },
    enabled: Boolean(profile?.id),
    staleTime: QUERY_CACHE.NOTIFICATIONS,
  });

  useEffect(() => {
    if (!profile?.id) return;
    const supabase = createClient();
    return subscribeTableInvalidation({
      supabase,
      channelName: `notifications-${profile.id}`,
      table: "notifications",
      filter: `user_id=eq.${profile.id}`,
      queryClient,
      queryKey: [QUERY_KEYS.NOTIFICATIONS, profile.id],
    });
  }, [profile?.id, queryClient]);

  const markRead = useMutation({
    mutationFn: async (notificationId: string) => {
      const supabase = createClient();
      return markNotificationRead(supabase, notificationId);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.NOTIFICATIONS, profile?.id] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const supabase = createClient();
      return markAllNotificationsRead(supabase);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.NOTIFICATIONS, profile?.id] });
    },
  });

  return {
    notifications: query.data ?? [],
    isLoading: query.isLoading,
    markRead,
    markAllRead,
    formatTime: formatRelativeTime,
  };
}
