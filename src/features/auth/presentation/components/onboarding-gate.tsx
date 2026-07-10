"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import {
  AUTH_ROUTES,
  COMMUNITY_OPTIONAL_ROUTES,
} from "@/features/auth/domain/constants";
import { useAuth, useProfile } from "@/features/auth/presentation/providers/auth-provider";

function isCommunityOptionalRoute(pathname: string) {
  return COMMUNITY_OPTIONAL_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

type OnboardingGateProps = {
  children: ReactNode;
};

/** Client-side onboarding/community gate — replaces middleware DB lookups. */
export function OnboardingGate({ children }: OnboardingGateProps) {
  const { isLoading } = useAuth();
  const profile = useProfile();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading || !profile) return;

    const hasCommunity = Boolean(profile.communityId);
    const onboardingDone = profile.completed || hasCommunity;

    if (!onboardingDone && !isCommunityOptionalRoute(pathname)) {
      router.replace(AUTH_ROUTES.ONBOARDING);
    }
  }, [isLoading, profile, pathname, router]);

  return <>{children}</>;
}
