/** Onboarding completion is stored in existing profiles.privacy_settings JSON (no schema migration). */
export const ONBOARDING_COMPLETED_KEY = "onboarding_completed" as const;

export function isOnboardingCompleted(
  privacySettings: unknown,
  hasCommunity = false,
): boolean {
  if (hasCommunity) return true;
  if (!privacySettings || typeof privacySettings !== "object") return false;
  return Boolean(
    (privacySettings as Record<string, unknown>)[ONBOARDING_COMPLETED_KEY],
  );
}

export function withOnboardingCompleted(
  privacySettings: unknown,
): Record<string, unknown> {
  const base =
    privacySettings && typeof privacySettings === "object"
      ? { ...(privacySettings as Record<string, unknown>) }
      : {};
  base[ONBOARDING_COMPLETED_KEY] = true;
  return base;
}
