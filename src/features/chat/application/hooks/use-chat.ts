"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  fetchChatRooms,
  fetchRoomMessages,
  getOrCreateDirectChat,
  sendRoomMessage,
} from "@/features/chat/infrastructure/api/chat-repository";
import { formatRelativeTime } from "@/features/feed/application/hooks/use-feed";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";
import { ensureCommunityContextForWrite } from "@/shared/lib/supabase/ensure-community-context";
import { subscribeTableInvalidation } from "@/shared/lib/supabase/realtime";

export function useChatRooms() {
  const profile = useProfile();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [QUERY_KEYS.CHAT_ROOMS, profile?.id],
    queryFn: async () => {
      const supabase = createClient();
      return fetchChatRooms(supabase);
    },
    enabled: Boolean(profile?.id),
    staleTime: QUERY_CACHE.CHAT,
  });

  useEffect(() => {
    if (!profile?.id) return;
    const supabase = createClient();
    return subscribeTableInvalidation({
      supabase,
      channelName: `chat-rooms-${profile.id}`,
      table: "chat_rooms",
      queryClient,
      queryKey: [QUERY_KEYS.CHAT_ROOMS, profile.id],
    });
  }, [profile?.id, queryClient]);

  return {
    rooms: query.data ?? [],
    isLoading: query.isLoading,
    formatTime: formatRelativeTime,
  };
}

export function useChatMessages(roomId: string | null) {
  const profile = useProfile();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [QUERY_KEYS.CHAT_MESSAGES, roomId],
    queryFn: async () => {
      if (!roomId) return [];
      const supabase = createClient();
      return fetchRoomMessages(supabase, roomId);
    },
    enabled: Boolean(roomId),
    staleTime: QUERY_CACHE.CHAT,
  });

  useEffect(() => {
    if (!roomId) return;
    const supabase = createClient();
    return subscribeTableInvalidation({
      supabase,
      channelName: `chat-messages-${roomId}`,
      table: "messages",
      filter: `room_id=eq.${roomId}`,
      queryClient,
      queryKey: [QUERY_KEYS.CHAT_MESSAGES, roomId],
    });
  }, [roomId, queryClient]);

  const sendMessage = useMutation({
    mutationFn: async (body: string) => {
      if (!roomId) throw new Error("No room selected");
      const supabase = createClient();
      return sendRoomMessage(supabase, roomId, body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.CHAT_MESSAGES, roomId] });
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.CHAT_ROOMS, profile?.id] });
    },
  });

  return {
    messages: query.data ?? [],
    isLoading: query.isLoading,
    sendMessage,
  };
}

export function useStartDirectChat() {
  const queryClient = useQueryClient();
  const profile = useProfile();

  return useMutation({
    mutationFn: async (otherUserId: string) => {
      const supabase = createClient();
      await ensureCommunityContextForWrite(supabase);
      return getOrCreateDirectChat(supabase, otherUserId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.CHAT_ROOMS, profile?.id] });
    },
  });
}
