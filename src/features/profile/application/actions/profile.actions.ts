"use server";

import { revalidatePath } from "next/cache";

import type {
  AppearancePreferencesInput,
  NotificationPreferencesInput,
  PersonalInfoInput,
  PrivacySettingsInput,
} from "@/features/profile/schemas";
import { mergePrivacySettings } from "@/features/profile/domain";
import {
  updatePersonalInfo,
  updatePrivacySettings,
  requestProfileVerification,
} from "@/features/profile/infrastructure/api/profile-repository";
import { createClient } from "@/shared/lib/supabase/server";
import { PROFILE_ROUTES } from "@/features/profile/domain/constants";

export async function updatePersonalInfoAction(input: PersonalInfoInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Not authenticated" };

  const result = await updatePersonalInfo(supabase, user.id, {
    displayName: input.displayName,
    bio: input.bio,
    occupation: input.occupation,
    company: input.company,
    website: input.website,
    phone: input.phone,
    addressLine: input.addressLine,
    unitNumber: input.unitNumber,
    skills: input.skills,
    interests: input.interests,
    languages: input.languages,
    socialLinks: input.socialLinks,
    emergencyContact: input.emergencyContact ?? null,
  });

  if (result.error) return result;

  revalidatePath(PROFILE_ROUTES.OWN);
  revalidatePath(PROFILE_ROUTES.user(user.id));
  return { success: true };
}

export async function updatePrivacySettingsAction(input: PrivacySettingsInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Not authenticated" };

  const { profileVisibility, ...privacyFields } = input;

  const result = await updatePrivacySettings(supabase, user.id, {
    profileVisibility,
    privacySettings: mergePrivacySettings(privacyFields),
  });

  if (result.error) return result;

  revalidatePath(PROFILE_ROUTES.OWN);
  revalidatePath(PROFILE_ROUTES.SETTINGS);
  return { success: true };
}

export async function updateNotificationPreferencesAction(
  input: NotificationPreferencesInput,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Not authenticated" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("privacy_settings")
    .eq("id", user.id)
    .maybeSingle();

  const current = (profile?.privacy_settings as Record<string, unknown>) ?? {};

  const { error } = await supabase
    .from("profiles")
    .update({
      privacy_settings: { ...current, notifications: input },
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) return { error: error.message };

  revalidatePath(PROFILE_ROUTES.SETTINGS);
  return { success: true };
}

export async function updateAppearancePreferencesAction(
  input: AppearancePreferencesInput,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Not authenticated" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("privacy_settings")
    .eq("id", user.id)
    .maybeSingle();

  const current = (profile?.privacy_settings as Record<string, unknown>) ?? {};

  const { error } = await supabase
    .from("profiles")
    .update({
      privacy_settings: { ...current, appearance: input },
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) return { error: error.message };

  revalidatePath(PROFILE_ROUTES.OWN);
  return { success: true };
}

export async function requestVerificationAction() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Not authenticated" };

  const result = await requestProfileVerification(supabase);

  if (result.error) return result;

  revalidatePath(PROFILE_ROUTES.OWN);
  return { success: true };
}
