export const AUTH_ROUTES = {
  LOGIN: "/login",
  REGISTER: "/register",
  FORGOT_PASSWORD: "/forgot-password",
  RESET_PASSWORD: "/reset-password",
  VERIFY_EMAIL: "/verify-email",
  CALLBACK: "/auth/callback",
  ONBOARDING: "/onboarding",
} as const;

export const PUBLIC_ROUTES = [
  "/",
  AUTH_ROUTES.LOGIN,
  AUTH_ROUTES.REGISTER,
  AUTH_ROUTES.FORGOT_PASSWORD,
  AUTH_ROUTES.RESET_PASSWORD,
  AUTH_ROUTES.VERIFY_EMAIL,
  AUTH_ROUTES.CALLBACK,
] as const;

export const AUTH_ONLY_ROUTES = [
  AUTH_ROUTES.LOGIN,
  AUTH_ROUTES.REGISTER,
  AUTH_ROUTES.FORGOT_PASSWORD,
] as const;

export const ONBOARDING_ROUTES = [AUTH_ROUTES.ONBOARDING, "/onboarding/pending"] as const;

export const PROTECTED_ROUTES = [
  "/feed",
  "/dashboard",
  "/marketplace",
  "/lost-found",
  "/events",
  "/alerts",
  "/jobs",
  "/services",
  "/directory",
  "/chat",
  "/notifications",
  "/profile",
  "/settings",
  "/search",
  "/community",
  "/communities",
] as const;

/** Authenticated routes that do not require an active community membership */
export const COMMUNITY_OPTIONAL_ROUTES = [
  "/dashboard",
  "/profile",
  "/settings",
  "/notifications",
  "/search",
  "/communities/search",
  "/communities/create",
  "/communities/join",
  "/onboarding",
  "/onboarding/pending",
] as const;

export const ADMIN_ROUTES = ["/admin"] as const;

export const MODERATOR_ROUTES = ["/admin", "/moderation"] as const;

export type UserRole = "owner" | "admin" | "moderator" | "member" | "guest";

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  guest: 0,
  member: 1,
  moderator: 2,
  admin: 3,
  owner: 4,
};

export function hasMinimumRole(userRole: UserRole, requiredRole: UserRole): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}

/** Maps DB member_role enum to application role */
export function mapDbRole(dbRole: string | null | undefined): UserRole {
  switch (dbRole) {
    case "owner":
      return "owner";
    case "admin":
      return "admin";
    case "moderator":
      return "moderator";
    case "resident":
    case "member":
      return "member";
    case "guest":
      return "guest";
    default:
      return "guest";
  }
}
