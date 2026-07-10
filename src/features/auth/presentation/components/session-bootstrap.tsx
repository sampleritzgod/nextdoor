"use client";

import type { ReactNode } from "react";

import { writeAuthCache } from "@/features/auth/application/lib/auth-session-cache";
import type { ServerBootstrapPayload } from "@/features/auth/application/server/bootstrap-types";
import { useCommunityStore } from "@/features/communities/application/stores/community-store";
import { QUERY_KEYS } from "@/shared/constants";
import { getQueryClient } from "@/shared/components/providers/query-provider";

type SessionBootstrapProps = {
  bootstrap: ServerBootstrapPayload | null;
  children: ReactNode;
};

/** Seeds React Query + Zustand + sessionStorage synchronously before children paint. */
export function SessionBootstrap({ bootstrap, children }: SessionBootstrapProps) {
  if (bootstrap) {
    const queryClient = getQueryClient();

    if (queryClient && !queryClient.getQueryData([QUERY_KEYS.USER])) {
      queryClient.setQueryData([QUERY_KEYS.USER], bootstrap.session);
    }

    if (bootstrap.community && queryClient) {
      if (!queryClient.getQueryData([QUERY_KEYS.COMMUNITY, bootstrap.community.id])) {
        queryClient.setQueryData(
          [QUERY_KEYS.COMMUNITY, bootstrap.community.id],
          bootstrap.community,
        );
      }

      const current = useCommunityStore.getState().currentCommunity;
      if (!current || current.id !== bootstrap.community.id) {
        useCommunityStore.getState().setCurrentCommunity(bootstrap.community);
      }
    }

    writeAuthCache({
      session: bootstrap.session,
      community: bootstrap.community
        ? { id: bootstrap.community.id, name: bootstrap.community.name }
        : null,
    });
  }

  return <>{children}</>;
}
