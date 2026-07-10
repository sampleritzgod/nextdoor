"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { PROFILE_QUERY_KEYS } from "@/features/profile/domain/constants";
import type { UserProfile } from "@/features/profile/domain";
import {
  fetchMutualCommunity,
  fetchOwnProfile,
  fetchProfileBadges,
  fetchProfileForViewer,
  fetchProfileStats,
  fetchRecentActivity,
  touchLastActive,
  updateProfileImageUrl,
} from "@/features/profile/infrastructure/api/profile-repository";
import { uploadProfileImage } from "@/features/profile/infrastructure/api/profile-storage";
import { processProfileImage } from "@/features/profile/infrastructure/utils/image-processing";
import { useProfile as useAuthProfile } from "@/features/auth/presentation/providers/auth-provider";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";

export function useOwnProfile() {
  const authProfile = useAuthProfile();

  return useQuery({
    queryKey: [PROFILE_QUERY_KEYS.OWN, authProfile?.id],
    queryFn: async () => {
      if (!authProfile?.id) return null;
      const supabase = createClient();
      return fetchOwnProfile(supabase, authProfile.id);
    },
    enabled: Boolean(authProfile?.id),
    staleTime: QUERY_CACHE.PROFILE,
  });
}

export function useUserProfile(userId: string) {
  return useQuery({
    queryKey: [PROFILE_QUERY_KEYS.VIEW, userId],
    queryFn: async () => {
      const supabase = createClient();
      return fetchProfileForViewer(supabase, userId);
    },
    enabled: Boolean(userId),
    staleTime: QUERY_CACHE.PROFILE,
  });
}

export function useProfileStats(userId: string) {
  return useQuery({
    queryKey: [PROFILE_QUERY_KEYS.STATS, userId],
    queryFn: async () => {
      const supabase = createClient();
      return fetchProfileStats(supabase, userId);
    },
    enabled: Boolean(userId),
    staleTime: QUERY_CACHE.PROFILE,
  });
}

export function useProfileBadges(userId: string) {
  return useQuery({
    queryKey: [PROFILE_QUERY_KEYS.BADGES, userId],
    queryFn: async () => {
      const supabase = createClient();
      return fetchProfileBadges(supabase, userId);
    },
    enabled: Boolean(userId),
    staleTime: QUERY_CACHE.PROFILE,
  });
}

export function useProfileActivity(userId: string) {
  return useQuery({
    queryKey: [PROFILE_QUERY_KEYS.ACTIVITY, userId],
    queryFn: async () => {
      const supabase = createClient();
      return fetchRecentActivity(supabase, userId);
    },
    enabled: Boolean(userId),
    staleTime: QUERY_CACHE.PROFILE,
  });
}

export function useMutualCommunity(userId: string) {
  const authProfile = useAuthProfile();

  return useQuery({
    queryKey: ["profile-mutual-community", userId, authProfile?.communityId],
    queryFn: async () => {
      const supabase = createClient();
      return fetchMutualCommunity(supabase, userId, authProfile?.communityId ?? null);
    },
    enabled: Boolean(userId) && Boolean(authProfile?.communityId),
  });
}

export function useTouchLastActive() {
  useEffect(() => {
    const supabase = createClient();
    void touchLastActive(supabase);
  }, []);
}

export function useUploadProfileImage() {
  const queryClient = useQueryClient();
  const authProfile = useAuthProfile();

  return useMutation({
    mutationFn: async ({
      file,
      type,
    }: {
      file: File;
      type: "avatar" | "cover";
    }) => {
      if (!authProfile?.id) throw new Error("Not authenticated");

      const blob = await processProfileImage(file, type);
      const supabase = createClient();
      const upload = await uploadProfileImage(supabase, authProfile.id, type, blob);

      if (upload.error || !upload.publicUrl) {
        throw new Error(upload.error ?? "Upload failed");
      }

      const field = type === "avatar" ? "avatar_url" : "cover_url";
      const update = await updateProfileImageUrl(
        supabase,
        authProfile.id,
        field,
        upload.publicUrl,
      );

      if (update.error) throw new Error(update.error);

      return upload.publicUrl;
    },
    onMutate: async ({ type, file }) => {
      await queryClient.cancelQueries({ queryKey: [PROFILE_QUERY_KEYS.OWN] });
      const previous = queryClient.getQueryData<UserProfile | null>([
        PROFILE_QUERY_KEYS.OWN,
        authProfile?.id,
      ]);

      const previewUrl = URL.createObjectURL(file);
      queryClient.setQueryData<UserProfile | null>(
        [PROFILE_QUERY_KEYS.OWN, authProfile?.id],
        (old) =>
          old
            ? {
                ...old,
                ...(type === "avatar"
                  ? { avatarUrl: previewUrl }
                  : { coverUrl: previewUrl }),
              }
            : old,
      );

      return { previous, previewUrl };
    },
    onError: (_err, _vars, context) => {
      queryClient.setQueryData(
        [PROFILE_QUERY_KEYS.OWN, authProfile?.id],
        context?.previous,
      );
      if (context?.previewUrl) URL.revokeObjectURL(context.previewUrl);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PROFILE_QUERY_KEYS.OWN] });
      queryClient.invalidateQueries({ queryKey: [PROFILE_QUERY_KEYS.STATS] });
    },
  });
}
