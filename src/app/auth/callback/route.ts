import { NextResponse } from "next/server";

import { profileHasCompletedOnboarding } from "@/features/auth/domain/profile-gate";
import { createClient } from "@/shared/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/feed";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("community_id, privacy_settings")
          .eq("id", user.id)
          .maybeSingle();

        let hasCommunity = Boolean(profile?.community_id);
        if (!hasCommunity) {
          const { data: ownedCommunity } = await supabase
            .from("communities")
            .select("id")
            .eq("owner_id", user.id)
            .eq("is_active", true)
            .limit(1)
            .maybeSingle();
          hasCommunity = Boolean(ownedCommunity);
        }

        const onboardingCompleted = profileHasCompletedOnboarding(profile);
        const destination = hasCommunity
          ? "/dashboard"
          : onboardingCompleted
            ? "/dashboard"
            : "/onboarding";
        return NextResponse.redirect(`${origin}${destination}`);
      }

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
