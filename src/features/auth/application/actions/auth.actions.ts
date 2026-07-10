"use server";

import { redirect } from "next/navigation";

import type { OnboardingInput } from "@/features/auth/schemas";
import { withOnboardingCompleted } from "@/features/auth/domain/onboarding";
import { createClient } from "@/shared/lib/supabase/server";
import { AUTH_ROUTES } from "@/features/auth/domain/constants";

async function markOnboardingCompleted(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("privacy_settings")
    .eq("id", userId)
    .maybeSingle();

  await supabase
    .from("profiles")
    .update({
      privacy_settings: withOnboardingCompleted(profile?.privacy_settings),
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
}

export async function completeOnboardingAction(input: OnboardingInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(AUTH_ROUTES.LOGIN);
  }

  await supabase
    .from("profiles")
    .update({
      display_name: input.displayName,
      address_line: input.addressLine,
      unit_number: input.unitNumber ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  const { error } = await supabase.rpc("request_join_community", {
    p_community_id: input.communityId,
    p_message: input.message ?? null,
    p_pincode: input.pincode ?? null,
    p_request_type: "join",
  });

  if (error) {
    return { error: error.message };
  }

  await markOnboardingCompleted(supabase, user.id);

  return { success: true };
}

export async function skipOnboardingAction() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(AUTH_ROUTES.LOGIN);
  }

  await markOnboardingCompleted(supabase, user.id);

  return { success: true };
}

/** Marks onboarding complete after create/join flows (same storage as skip). */
export async function markOnboardingCompleteAction() {
  return skipOnboardingAction();
}

export async function revokeSessionAction(sessionId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(AUTH_ROUTES.LOGIN);
  }

  const { revokeUserSession } = await import(
    "@/features/auth/infrastructure/api/auth-repository"
  );
  const { error } = await revokeUserSession(supabase, user.id, sessionId);

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(AUTH_ROUTES.LOGIN);
}
