"use client";

import Link from "next/link";
import { UserPlus } from "lucide-react";

import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { Button } from "@/shared/components/atoms";

export function JoinCommunityNavButton() {
  const profile = useProfile();

  if (!profile || profile.communityId) {
    return null;
  }

  return (
    <Link href={COMMUNITY_ROUTES.SEARCH} aria-label="Join a community">
      <Button size="sm" className="gap-1.5 font-semibold max-sm:size-9 max-sm:p-0">
        <UserPlus className="size-4" />
        <span className="max-sm:sr-only">Join Community</span>
      </Button>
    </Link>
  );
}
