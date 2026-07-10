"use client";

import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";

export function useHasCommunity() {
  const profile = useProfile();
  const { community, communityId, isLoading } = useCurrentCommunity();
  const resolvedCommunityId = communityId ?? community?.id ?? profile?.communityId ?? null;

  return {
    communityId: resolvedCommunityId,
    hasCommunity: Boolean(resolvedCommunityId),
    isLoading: isLoading && !resolvedCommunityId,
  };
}
