"use client";

import {
  BarChart3,
  Calendar,
  MapPin,
  MessageSquare,
  ShoppingBag,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/shared/lib/utils";

import {
  useCommunityDashboard,
  useCurrentCommunity,
} from "@/features/communities/application/hooks/use-community";
import { canPerform } from "@/features/communities/domain/constants";
import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { CommunityBadge } from "@/features/communities/presentation/components/community-badge";
import { JoinRequestList } from "@/features/communities/presentation/components/join-request-list";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { Button, Typography } from "@/shared/components/atoms";
import {
  AppCard,
  AppCardContent,
  AppCardHeader,
  AppCardTitle,
  PageLoading,
} from "@/shared/components/organisms";

const statIcons = {
  memberCount: Users,
  pendingRequests: UserPlus,
  postsThisWeek: MessageSquare,
  activeListings: ShoppingBag,
  upcomingEvents: Calendar,
} as const;

export function CommunityDashboard() {
  const { community, role, isLoading } = useCurrentCommunity();
  const { data: stats, isLoading: statsLoading } = useCommunityDashboard();

  if (isLoading) return <PageLoading message="Loading community..." />;

  if (!community) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center rounded-xl border border-border bg-card p-8 py-16 text-center">
        <div className="mb-6 flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-3xl">
          🏠
        </div>
        <Typography variant="heading-sm" className="font-bold text-foreground">
          No Community Joined Yet
        </Typography>
        <Typography variant="body-sm" muted className="mt-2.5 max-w-xs font-medium leading-relaxed">
          Join your local colony, apartment complex, or society circle to start connecting with verified neighbors.
        </Typography>
        <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:flex-row">
          <Link href={COMMUNITY_ROUTES.SEARCH} className="w-full sm:w-auto">
            <Button className="w-full rounded-lg font-semibold">Find a Community</Button>
          </Link>
          <Link href={COMMUNITY_ROUTES.CREATE} className="w-full sm:w-auto">
            <Button variant="outline" className="w-full rounded-lg border-border font-semibold">
              Create Community
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const isAdmin = canPerform(role, "members.approve");

  const colorTints: Record<string, string> = {
    memberCount: "bg-primary/10 text-primary",
    pendingRequests: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    postsThisWeek: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    activeListings: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    upcomingEvents: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  };

  return (
    <AppPageLayout>
      <div className="space-y-8">
        <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <Typography variant="heading-sm" as="h1" className="font-bold tracking-tight text-foreground">
                {community.name}
              </Typography>
              <CommunityBadge community={community} />
            </div>
            <Typography variant="body-sm" muted className="flex items-center gap-1.5 font-medium">
              <MapPin className="size-4 text-muted-foreground" aria-hidden />
              {community.city}, {community.state} · PIN {community.pincode}
            </Typography>
          </div>
          {isAdmin && (
            <div className="flex flex-wrap gap-2.5">
              <Link href={COMMUNITY_ROUTES.INVITES}>
                <Button variant="outline" size="sm" className="rounded-lg border-border font-semibold">
                  Invite Members
                </Button>
              </Link>
              <Link href={COMMUNITY_ROUTES.MEMBERS}>
                <Button size="sm" className="rounded-lg font-semibold">
                  Manage Members
                </Button>
              </Link>
            </div>
          )}
        </div>

        {statsLoading ? (
          <PageLoading />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {stats &&
              Object.entries(stats).map(([key, value]) => {
                const Icon = statIcons[key as keyof typeof statIcons] ?? BarChart3;
                const tintClass = colorTints[key] ?? "bg-primary/10 text-primary";
                const labels: Record<string, string> = {
                  memberCount: "Members",
                  pendingRequests: "Pending Requests",
                  postsThisWeek: "Posts (7d)",
                  activeListings: "Market Listings",
                  upcomingEvents: "Events Planned",
                };
                const isPendingStat = key === "pendingRequests" && Number(value) > 0;
                return (
                  <AppCard
                    key={key}
                    variant="outline"
                    className={cn(
                      "h-full rounded-xl border border-border bg-card",
                      isPendingStat && "border-amber-500/40 ring-1 ring-amber-500/20",
                    )}
                  >
                    <AppCardContent className="flex items-center gap-4 p-5">
                      <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-lg", tintClass)}>
                        <Icon className="size-5" aria-hidden />
                      </div>
                      <div>
                        <Typography variant="heading-sm" className="text-2xl font-bold text-foreground">
                          {value}
                        </Typography>
                        <Typography variant="caption" muted className="mt-0.5 font-medium">
                          {labels[key] ?? key}
                          {isPendingStat ? " — review below" : ""}
                        </Typography>
                      </div>
                    </AppCardContent>
                  </AppCard>
                );
              })}
          </div>
        )}

        {community.rules ? (
          <AppCard className="rounded-xl border border-border bg-card">
            <AppCardHeader className="border-b border-border pb-4">
              <AppCardTitle className="text-base font-semibold text-foreground">
                Community Rules
              </AppCardTitle>
            </AppCardHeader>
            <AppCardContent className="pt-4">
              <Typography variant="body-sm" className="whitespace-pre-wrap font-normal leading-relaxed text-foreground">
                {community.rules}
              </Typography>
            </AppCardContent>
          </AppCard>
        ) : null}

        {isAdmin ? (
          <div id="join-requests">
            <JoinRequestList showEmpty />
          </div>
        ) : null}
      </div>
    </AppPageLayout>
  );
}
