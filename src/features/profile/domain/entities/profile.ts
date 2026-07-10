import type { ProfileVisibility } from "../constants";

export type SocialLinks = {
  twitter?: string;
  linkedin?: string;
  instagram?: string;
  facebook?: string;
  github?: string;
};

export type EmergencyContact = {
  name: string;
  phone: string;
  relationship?: string;
};

export type ProfilePrivacySettings = {
  show_phone: boolean;
  show_email: boolean;
  show_bio: boolean;
  show_occupation: boolean;
  show_company: boolean;
  show_website: boolean;
  show_social_links: boolean;
  show_skills: boolean;
  show_interests: boolean;
  show_languages: boolean;
  show_activity: boolean;
  show_badges: boolean;
  show_reputation: boolean;
  show_cover: boolean;
};

export type UserProfile = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  bio: string | null;
  occupation: string | null;
  company: string | null;
  website: string | null;
  phone: string | null;
  email: string | null;
  addressLine: string | null;
  unitNumber: string | null;
  skills: string[];
  interests: string[];
  languages: string[];
  socialLinks: SocialLinks;
  emergencyContact: EmergencyContact | null;
  isVerified: boolean;
  verificationStatus: "unverified" | "pending" | "verified" | "rejected";
  reputationScore: number;
  activityScore: number;
  profileVisibility: ProfileVisibility;
  privacySettings: ProfilePrivacySettings;
  communityId: string | null;
  memberRole: string | null;
  joinedAt: string | null;
  lastActiveAt: string | null;
  createdAt: string;
  isOwnerView: boolean;
  completionPercent: number | null;
};

export type ProfileBadge = {
  id: string;
  userId: string;
  badgeKey: string;
  label: string;
  description: string | null;
  icon: string | null;
  tier: "bronze" | "silver" | "gold" | "platinum";
  earnedAt: string;
};

export type ProfileStats = {
  postCount: number;
  listingCount: number;
  eventCount: number;
  badgeCount: number;
  reputationScore: number;
  activityScore: number;
  completionPercent: number;
};

export type ProfileActivityItem = {
  id: string;
  type: "post" | "listing" | "event";
  title: string;
  createdAt: string;
  href: string;
};

export type MutualCommunity = {
  id: string;
  name: string;
  city: string;
  state: string;
};
