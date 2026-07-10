"use client";

import type { UserRole } from "@/features/auth/domain/constants";
import { hasMinimumRole } from "@/features/auth/domain/constants";
import { useRole } from "@/features/auth/presentation/providers/auth-provider";

export function useHasRole(requiredRole: UserRole) {
  const role = useRole();
  return hasMinimumRole(role, requiredRole);
}

export function useIsAdmin() {
  return useHasRole("admin");
}

export function useIsModerator() {
  return useHasRole("moderator");
}

export function useIsMember() {
  return useHasRole("member");
}
