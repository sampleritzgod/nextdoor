"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { AUTH_ROUTES } from "@/features/auth/domain/constants";
import { useAuth } from "@/features/auth/presentation/providers/auth-provider";

type AuthRedirectGuardProps = {
  children: ReactNode;
};

/**
 * Redirects signed-out users without blocking the persistent shell.
 * Middleware handles hard navigations; this covers client-side sign-out only.
 */
export function AuthRedirectGuard({ children }: AuthRedirectGuardProps) {
  const { isLoading, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading || isAuthenticated) return;

    const redirect =
      pathname && pathname !== AUTH_ROUTES.LOGIN
        ? `?redirect=${encodeURIComponent(pathname)}`
        : "";

    router.replace(`${AUTH_ROUTES.LOGIN}${redirect}`);
  }, [isLoading, isAuthenticated, pathname, router]);

  return <>{children}</>;
}
