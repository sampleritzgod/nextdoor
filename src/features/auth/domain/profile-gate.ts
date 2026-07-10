import { isOnboardingCompleted } from "@/features/auth/domain/onboarding";

type ProfileGateRow = {
  community_id: string | null;
  privacy_settings: unknown;
};

export function profileHasCompletedOnboarding(profile: ProfileGateRow | null | undefined) {
  if (!profile) return false;
  return isOnboardingCompleted(profile.privacy_settings, Boolean(profile.community_id));
}
