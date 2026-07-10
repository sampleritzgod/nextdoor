"use client";

import type { ReactNode } from "react";

import type { UserRole } from "@/features/auth/domain/constants";
import { hasMinimumRole } from "@/features/auth/domain/constants";
import { useAuth, useRole } from "@/features/auth/presentation/providers/auth-provider";
import { PageLoading } from "@/shared/components/organisms";

type RoleGuardProps = {
  children: ReactNode;
  minimumRole?: UserRole;
  fallback?: ReactNode;
};

export function RoleGuard({
  children,
  minimumRole = "member",
  fallback = null,
}: RoleGuardProps) {
  const { isLoading } = useAuth();
  const role = useRole();

  if (isLoading) return <PageLoading message="Checking permissions..." />;
  if (!hasMinimumRole(role, minimumRole)) return <>{fallback}</>;
  return <>{children}</>;
}

type AuthGuardProps = {
  children: ReactNode;
  fallback?: ReactNode;
};

export function AuthGuard({ children, fallback = null }: AuthGuardProps) {
  const { isLoading, isAuthenticated } = useAuth();

  if (isLoading) return <PageLoading />;
  if (!isAuthenticated) return <>{fallback}</>;
  return <>{children}</>;
}
