"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { markOnboardingCompleteAction } from "@/features/auth/application/actions/auth.actions";
import { useAuth } from "@/features/auth/presentation/providers/auth-provider";
import { requestJoinCommunity, searchCommunities } from "@/features/communities/infrastructure/api/communities-repository";
import { CommunityBadge } from "@/features/communities/presentation/components/community-badge";
import type { Community } from "@/features/communities/domain";
import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { Button, Input, Typography } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";
import { AppCard, AppCardContent, PageLoading, toast } from "@/shared/components/organisms";
import { createClient } from "@/shared/lib/supabase/client";

type CommunityJoinPageProps = {
  inviteCode: string;
};

export function CommunityJoinPage({ inviteCode }: CommunityJoinPageProps) {
  const router = useRouter();
  const { refresh } = useAuth();
  const [community, setCommunity] = useState<Community | null>(null);
  const [pincode, setPincode] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const results = await searchCommunities(supabase, { inviteCode });
      setCommunity(results[0] ?? null);
      setIsLoading(false);
    }
    void load();
  }, [inviteCode]);

  async function handleJoin() {
    if (!community) return;

    if (community.requiresPinVerification && !/^\d{6}$/.test(pincode)) {
      toast.error("Enter the community PIN code");
      return;
    }

    setIsSubmitting(true);
    const supabase = createClient();
    const result = await requestJoinCommunity(
      supabase,
      community.id,
      `Joined via invite ${inviteCode}`,
      pincode || undefined,
    );
    setIsSubmitting(false);

    if (result.error) {
      toast.error("Join request failed", { description: result.error });
      return;
    }

    toast.success("Join request submitted!");
    await markOnboardingCompleteAction();
    await refresh();
    router.push("/onboarding/pending");
  }

  if (isLoading) return <PageLoading message="Loading invite..." />;

  if (!community) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <Typography variant="heading-md">Invalid invite</Typography>
        <Typography variant="body-sm" muted className="mt-2">
          This invite link may have expired or is invalid.
        </Typography>
        <Button className="mt-4" onClick={() => router.push(COMMUNITY_ROUTES.SEARCH)}>
          Search Communities
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-8">
      <Typography variant="heading-md">You&apos;re invited!</Typography>
      <AppCard variant="elevated">
        <AppCardContent className="space-y-4 p-6">
          <div>
            <Typography variant="body-sm" className="font-semibold">
              {community.name}
            </Typography>
            <Typography variant="caption" muted>
              {community.city}, {community.state}
            </Typography>
            <div className="mt-2">
              <CommunityBadge community={community} />
            </div>
          </div>

          {community.requiresPinVerification && (
            <FormField label="PIN code" htmlFor="join-pincode">
              <Input
                id="join-pincode"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
              />
            </FormField>
          )}

          <Button className="w-full" disabled={isSubmitting} onClick={handleJoin}>
            {isSubmitting ? "Submitting..." : "Request to Join"}
          </Button>
        </AppCardContent>
      </AppCard>
    </div>
  );
}
