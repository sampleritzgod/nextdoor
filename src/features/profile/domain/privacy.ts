import type { ProfilePrivacySettings, UserProfile } from "./entities/profile";

export function canViewProfile(
  profile: Pick<UserProfile, "profileVisibility" | "communityId">,
  viewer: { userId: string; communityId: string | null },
  targetUserId: string,
): boolean {
  if (viewer.userId === targetUserId) return true;

  switch (profile.profileVisibility) {
    case "public":
      return true;
    case "community_only":
      return (
        viewer.communityId !== null &&
        profile.communityId !== null &&
        viewer.communityId === profile.communityId
      );
    case "private":
      return false;
    default:
      return false;
  }
}

export function calculateProfileCompletion(
  profile: Partial<UserProfile> & { verificationStatus?: string },
): number {
  const checks = [
    Boolean(profile.displayName && profile.displayName.length >= 2),
    Boolean(profile.avatarUrl),
    Boolean(profile.coverUrl),
    Boolean(profile.bio?.trim()),
    Boolean(profile.occupation),
    Boolean(profile.phone),
    Boolean(profile.email),
    Boolean(profile.addressLine),
    (profile.skills?.length ?? 0) > 0,
    (profile.interests?.length ?? 0) > 0,
    (profile.languages?.length ?? 0) > 0,
    profile.verificationStatus === "verified",
  ];

  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export function mergePrivacySettings(
  partial?: Partial<ProfilePrivacySettings>,
): ProfilePrivacySettings {
  return {
    show_phone: partial?.show_phone ?? false,
    show_email: partial?.show_email ?? false,
    show_bio: partial?.show_bio ?? true,
    show_occupation: partial?.show_occupation ?? true,
    show_company: partial?.show_company ?? true,
    show_website: partial?.show_website ?? true,
    show_social_links: partial?.show_social_links ?? true,
    show_skills: partial?.show_skills ?? true,
    show_interests: partial?.show_interests ?? true,
    show_languages: partial?.show_languages ?? true,
    show_activity: partial?.show_activity ?? true,
    show_badges: partial?.show_badges ?? true,
    show_reputation: partial?.show_reputation ?? true,
    show_cover: partial?.show_cover ?? true,
  };
}
