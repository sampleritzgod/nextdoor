export const COMMUNITY_ROUTES = {
  DASHBOARD: "/community",
  SETTINGS: "/community/settings",
  MEMBERS: "/community/members",
  INVITES: "/community/invites",
  CREATE: "/communities/create",
  SEARCH: "/communities/search",
  JOIN: "/communities/join",
} as const;

export type CommunityRole = "owner" | "admin" | "moderator" | "member" | "guest";

export const COMMUNITY_ROLE_HIERARCHY: Record<CommunityRole, number> = {
  guest: 0,
  member: 1,
  moderator: 2,
  admin: 3,
  owner: 4,
};

export function hasMinimumCommunityRole(
  userRole: CommunityRole,
  requiredRole: CommunityRole,
): boolean {
  return COMMUNITY_ROLE_HIERARCHY[userRole] >= COMMUNITY_ROLE_HIERARCHY[requiredRole];
}

export function mapDbCommunityRole(dbRole: string | null | undefined): CommunityRole {
  switch (dbRole) {
    case "owner":
      return "owner";
    case "admin":
      return "admin";
    case "moderator":
      return "moderator";
    case "member":
    case "resident":
      return "member";
    default:
      return "guest";
  }
}

export const COMMUNITY_PERMISSIONS = {
  owner: [
    "community.delete",
    "community.transfer_ownership",
    "community.manage_admins",
    "community.manage_settings",
    "members.approve",
    "members.remove",
    "members.manage_roles",
    "content.moderate",
    "announcements.manage",
    "events.manage",
    "marketplace.manage",
    "invites.manage",
  ],
  admin: [
    "community.manage_settings",
    "members.approve",
    "members.remove",
    "members.manage_roles",
    "content.moderate",
    "announcements.manage",
    "events.manage",
    "marketplace.manage",
    "invites.manage",
  ],
  moderator: ["content.moderate", "reports.review", "members.warn"],
  member: [
    "posts.create",
    "posts.comment",
    "posts.react",
    "marketplace.buy_sell",
    "events.join",
    "polls.vote",
    "chat.message",
    "directory.view",
  ],
  guest: [],
} as const;

export type CommunityPermission =
  (typeof COMMUNITY_PERMISSIONS)[CommunityRole][number];

export function canPerform(
  role: CommunityRole,
  permission: string,
): boolean {
  const perms = COMMUNITY_PERMISSIONS[role] as readonly string[];
  return perms.includes(permission);
}
