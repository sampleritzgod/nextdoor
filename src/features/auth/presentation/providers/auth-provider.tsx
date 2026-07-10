"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";

import type { AuthProfile, AuthSession } from "@/features/auth/domain";
import { AUTH_ROUTES } from "@/features/auth/domain/constants";
import {
  clearAuthCache,
  resolveInitialBootstrap,
  writeAuthCache,
} from "@/features/auth/application/lib/auth-session-cache";
import { authClient } from "@/features/auth/infrastructure/api/auth-client";
import {
  loadAuthSession,
  subscribeAuthChanges,
} from "@/features/auth/infrastructure/api/auth-session-loader";
import { useCommunityStore } from "@/features/communities/application/stores/community-store";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { isSupabaseConfigured } from "@/shared/lib/env";
import { createClient } from "@/shared/lib/supabase/client";

type AuthContextValue = {
  session: AuthSession | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function hasAuthCookie() {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((c) => c.trim().startsWith("sb-"));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const bootstrapped = useRef(false);
  const initialBootstrap = useMemo(() => resolveInitialBootstrap(), []);

  useLayoutEffect(() => {
    if (!initialBootstrap || queryClient.getQueryData([QUERY_KEYS.USER])) return;
    queryClient.setQueryData([QUERY_KEYS.USER], initialBootstrap.session);
  }, [initialBootstrap, queryClient]);

  const sessionQuery = useQuery({
    queryKey: [QUERY_KEYS.USER],
    queryFn: loadAuthSession,
    placeholderData: (previous) =>
      previous ?? initialBootstrap?.session ?? resolveInitialBootstrap()?.session,
    initialDataUpdatedAt: initialBootstrap?.updatedAt,
    staleTime: QUERY_CACHE.USER,
    gcTime: QUERY_CACHE.USER * QUERY_CACHE.GC_MULTIPLIER,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: 1,
    enabled: hasAuthCookie(),
  });

  const session = sessionQuery.data ?? null;

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.USER] });
  }, [queryClient]);

  const signOut = useCallback(async () => {
    await authClient.signOut();
    clearAuthCache();
    queryClient.setQueryData([QUERY_KEYS.USER], null);
    useCommunityStore.getState().setCurrentCommunity(null);
    window.location.assign(AUTH_ROUTES.LOGIN);
  }, [queryClient]);

  useEffect(() => {
    if (!session?.user) return;
    const community = useCommunityStore.getState().currentCommunity;
    writeAuthCache({
      session,
      community: community ? { id: community.id, name: community.name } : null,
    });
  }, [session]);

  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;

    return subscribeAuthChanges(
      () => {
        clearAuthCache();
        queryClient.setQueryData([QUERY_KEYS.USER], null);
        useCommunityStore.getState().setCurrentCommunity(null);
      },
      () => {
        void queryClient.fetchQuery({
          queryKey: [QUERY_KEYS.USER],
          queryFn: loadAuthSession,
        });
      },
    );
  }, [queryClient]);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || session?.profile?.communityId || !isSupabaseConfigured()) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`profile-onboarding-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${userId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.USER] });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [session?.user?.id, session?.profile?.communityId, queryClient]);

  const isLoading =
    sessionQuery.isFetching &&
    session === null &&
    hasAuthCookie() &&
    !resolveInitialBootstrap()?.session;

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isLoading,
      isAuthenticated: Boolean(session?.user),
      refresh,
      signOut,
    }),
    [session, isLoading, refresh, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

export function useProfile(): AuthProfile | null {
  return useAuth().session?.profile ?? null;
}

export function useRole() {
  const profile = useProfile();
  return profile?.role ?? "guest";
}
