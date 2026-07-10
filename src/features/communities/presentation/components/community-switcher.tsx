"use client";

import { Home } from "lucide-react";
import Link from "next/link";
import { memo } from "react";

import { readAuthCache } from "@/features/auth/application/lib/auth-session-cache";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCommunityStore } from "@/features/communities/application/stores/community-store";
import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { cn } from "@/shared/lib/utils";

function resolveCommunityLabel(
  currentName: string | undefined,
  cachedName: string | null,
  profileCommunityId: string | null | undefined,
) {
  return currentName ?? cachedName ?? (profileCommunityId ? "My Community" : "No community");
}

export const CommunitySwitcher = memo(function CommunitySwitcher({
  className,
}: {
  className?: string;
}) {
  const profile = useProfile();
  const currentCommunity = useCommunityStore((s) => s.currentCommunity);
  const cachedName = readAuthCache()?.community?.name ?? null;

  const label = resolveCommunityLabel(
    currentCommunity?.name,
    cachedName,
    profile?.communityId,
  );

  return (
    <Link
      href={COMMUNITY_ROUTES.DASHBOARD}
      className={cn(
        "inline-flex h-9 max-w-[220px] items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted",
        className,
      )}
      aria-label="Community dashboard"
    >
      <Home className="size-4 shrink-0 text-primary" aria-hidden />
      <span className="truncate">{label}</span>
    </Link>
  );
});
