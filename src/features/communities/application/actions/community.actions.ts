"use server";

import { redirect } from "next/navigation";

import { withOnboardingCompleted } from "@/features/auth/domain/onboarding";
import { AUTH_ROUTES } from "@/features/auth/domain/constants";
import type { CreateCommunityInput } from "@/features/communities/schemas";
import { fetchOwnedCommunityId } from "@/features/communities/application/lib/resolve-user-community";
import { createClient } from "@/shared/lib/supabase/server";

async function markOnboardingCompleted(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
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

async function linkProfileToCommunity(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  communityId: string,
) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("privacy_settings, community_id")
    .eq("id", userId)
    .maybeSingle();

  if (profile?.community_id === communityId) {
    return { success: true as const };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      community_id: communityId,
      privacy_settings: withOnboardingCompleted(profile?.privacy_settings),
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (error) {
    return { error: error.message };
  }

  return { success: true as const };
}

export async function syncOwnedCommunityAction() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated" };
  }

  const ownedCommunityId = await fetchOwnedCommunityId(supabase, user.id);
  if (!ownedCommunityId) {
    return { synced: false as const };
  }

  const { error: finalizeError } = await supabase.rpc("finalize_community_owner", {
    p_community_id: ownedCommunityId,
  });

  if (finalizeError) {
    const missingFinalize =
      /could not find|PGRST205|schema cache|function .* does not exist/i.test(
        finalizeError.message,
      );
    if (!missingFinalize) {
      return { error: finalizeError.message };
    }
    const linkResult = await linkProfileToCommunity(supabase, user.id, ownedCommunityId);
    if (linkResult.error) {
      return { error: linkResult.error, communityId: ownedCommunityId };
    }
  } else {
    await linkProfileToCommunity(supabase, user.id, ownedCommunityId);
  }

  await markOnboardingCompleted(supabase, user.id);

  return { synced: true as const, communityId: ownedCommunityId };
}

export async function createCommunityAction(input: CreateCommunityInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(AUTH_ROUTES.LOGIN);
  }

  const { data: communityId, error } = await supabase.rpc("create_community", {
    p_name: input.name,
    p_city: input.city,
    p_state: input.state,
    p_pincode: input.pincode,
    p_description: input.description ?? null,
    p_visibility: input.visibility,
    p_rules: input.rules ?? null,
  });

  if (error) {
    return { error: error.message };
  }

  if (!communityId) {
    return { error: "Community was not created. Please try again." };
  }

  const { error: finalizeError } = await supabase.rpc("finalize_community_owner", {
    p_community_id: communityId,
  });

  if (finalizeError) {
    const missingFinalize =
      /could not find|PGRST205|schema cache|function .* does not exist/i.test(
        finalizeError.message,
      );
    if (!missingFinalize) {
      return { error: finalizeError.message };
    }
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("community_id, privacy_settings")
    .eq("id", user.id)
    .maybeSingle();

  const { data: membership } = await supabase
    .from("community_members")
    .select("role, status, community_id")
    .eq("user_id", user.id)
    .maybeSingle();

  const profileLinked = profile?.community_id === communityId;
  const ownerActive =
    membership?.community_id === communityId &&
    membership?.role === "owner" &&
    membership?.status === "active";

  if (!profileLinked || !ownerActive) {
    await linkProfileToCommunity(supabase, user.id, communityId as string);

    const { error: retryFinalizeError } = await supabase.rpc("finalize_community_owner", {
      p_community_id: communityId,
    });

    if (retryFinalizeError) {
      const missingFinalize =
        /could not find|PGRST205|schema cache|function .* does not exist/i.test(
          retryFinalizeError.message,
        );
      if (!missingFinalize) {
        return { error: retryFinalizeError.message };
      }
    }
  }

  await markOnboardingCompleted(supabase, user.id);

  return { success: true, communityId: communityId as string };
}
