"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createCommunityJob, fetchCommunityJobs } from "@/features/jobs/infrastructure/api/jobs-repository";
import { formatRelativeTime } from "@/features/feed/application/hooks/use-feed";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";
import { ensureCommunityContextForWrite } from "@/shared/lib/supabase/ensure-community-context";

export function useJobs(search: string, category: string) {
  const profile = useProfile();
  const { community } = useCurrentCommunity();
  const communityId = profile?.communityId ?? community?.id;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [QUERY_KEYS.JOBS, communityId, search, category],
    queryFn: async () => {
      if (!communityId) return [];
      const supabase = createClient();
      return fetchCommunityJobs(supabase, { communityId, search, category });
    },
    enabled: Boolean(communityId),
    staleTime: QUERY_CACHE.FEATURE,
  });

  const createJob = useMutation({
    mutationFn: async (input: {
      title: string;
      description: string;
      compensationText?: string;
      jobType?: string;
      locationNotes?: string;
    }) => {
      const supabase = createClient();
      const communityId = await ensureCommunityContextForWrite(supabase);
      return createCommunityJob(supabase, { communityId, ...input });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.JOBS, communityId] });
    },
  });

  return {
    jobs: query.data ?? [],
    isLoading: query.isLoading,
    createJob,
    formatTime: formatRelativeTime,
  };
}
