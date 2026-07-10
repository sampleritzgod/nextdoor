import type { UserRole } from "@/features/auth/domain/constants";
import type { User } from "@supabase/supabase-js";

export type AuthProfile = {
  id: string;
  communityId: string | null;
  displayName: string;
  avatarUrl: string | null;
  email: string | null;
  phone: string | null;
  isVerified: boolean;
  verificationStatus: string;
  role: UserRole;
  memberStatus: string | null;
  /** True when onboarding was skipped or join/create flow finished (stored in privacy_settings). */
  completed: boolean;
};

export type AuthSession = {
  user: User;
  profile: AuthProfile | null;
};

export type UserSessionDevice = {
  id: string;
  deviceName: string | null;
  deviceType: string | null;
  ipAddress: string | null;
  isCurrent: boolean;
  lastActiveAt: string;
  createdAt: string;
};
