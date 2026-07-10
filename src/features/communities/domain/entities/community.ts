import type { CommunityRole } from "../constants";

export type Community = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  memberCount: number;
  visibility: "private" | "public_discoverable";
  isVerified: boolean;
  isActive: boolean;
  inviteCode: string;
  rules: string | null;
  ownerId: string | null;
  requiresPinVerification: boolean;
  requiresGeoVerification: boolean;
};

export type CommunityMember = {
  id: string;
  communityId: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  role: CommunityRole;
  status: string;
  joinedAt: string | null;
};

export type CommunityRequest = {
  id: string;
  communityId: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  requestType: "join" | "switch";
  status: "pending" | "approved" | "rejected" | "cancelled";
  message: string | null;
  createdAt: string;
};

export type CommunityInvite = {
  id: string;
  communityId: string;
  inviteCode: string;
  inviteType: "link" | "qr" | "email";
  label: string | null;
  maxUses: number | null;
  useCount: number;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
};

export type CommunityAnnouncement = {
  id: string;
  communityId: string;
  authorId: string;
  title: string;
  body: string;
  isPinned: boolean;
  expiresAt: string | null;
  createdAt: string;
};

export type CommunityDashboardStats = {
  memberCount: number;
  pendingRequests: number;
  postsThisWeek: number;
  activeListings: number;
  upcomingEvents: number;
};

export type CommunitySettings = {
  communityId: string;
  allowMemberInvites: boolean;
  requireAdminApproval: boolean;
  allowMarketplace: boolean;
  allowEvents: boolean;
  allowPolls: boolean;
  allowChat: boolean;
  maxMembers: number | null;
  welcomeMessage: string | null;
};
