"use client";

import Link from "next/link";
import { Megaphone, ShoppingBag, TrendingUp } from "lucide-react";

import { formatEventDate } from "@/features/events/application/hooks/use-events";
import { useFeedSidebarSummary } from "@/features/feed/application/hooks/use-feed-sidebar-summary";
import { AppPanelCard } from "@/shared/components/layout/app-panel-card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";

function PanelSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-16 w-full rounded-lg" />
    </div>
  );
}

export function FeedRightPanel() {
  const { data, isLoading } = useFeedSidebarSummary();

  const upcomingEvents = data?.events ?? [];
  const topMembers = data?.members ?? [];
  const trendingListings = data?.listings ?? [];
  const announcements = data?.alerts ?? [];

  return (
    <>
      <AppPanelCard
        title="Upcoming Events"
        action={
          <Link href="/events" className="text-xs font-semibold text-primary hover:underline">
            View all
          </Link>
        }
      >
        {isLoading ? (
          <PanelSkeleton />
        ) : (
          <div className="space-y-3">
            {upcomingEvents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No upcoming events.</p>
            ) : (
              upcomingEvents.map((event) => {
                const date = formatEventDate(event.startsAt);
                return (
                  <div key={event.id} className="flex gap-3 rounded-lg border border-border p-3">
                    <div className="flex min-w-[48px] flex-col items-center justify-center rounded-lg bg-muted px-2 py-1.5 text-primary">
                      <span className="text-[10px] font-bold uppercase">{date.month}</span>
                      <span className="text-lg font-extrabold leading-none">{date.day}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{event.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{date.time}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </AppPanelCard>

      <AppPanelCard
        title="Community Members"
        action={
          <Link href="/directory" className="text-xs font-semibold text-primary hover:underline">
            Directory
          </Link>
        }
      >
        {isLoading ? (
          <PanelSkeleton />
        ) : (
          <div className="space-y-2">
            {topMembers.map((member) => (
              <div key={member.id} className="flex items-center justify-between gap-2 rounded-lg px-1 py-1.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                    {member.displayName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{member.displayName}</p>
                    <p className="truncate text-xs text-muted-foreground">{member.location ?? member.role}</p>
                  </div>
                </div>
                {member.verified ? (
                  <Badge className="bg-muted text-[10px] text-primary hover:bg-muted">Verified</Badge>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </AppPanelCard>

      <AppPanelCard title="Trending Marketplace">
        {isLoading ? (
          <PanelSkeleton />
        ) : (
          <div className="space-y-3">
            {trendingListings.length === 0 ? (
              <p className="text-sm text-muted-foreground">No listings yet.</p>
            ) : (
              trendingListings.map((listing) => (
                <div key={listing.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                  <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
                    <ShoppingBag className="size-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{listing.title}</p>
                    <p className="text-xs font-bold text-primary">{listing.priceLabel}</p>
                  </div>
                </div>
              ))
            )}
            <Link href="/marketplace">
              <Button variant="outline" className="h-9 w-full rounded-lg border-border text-xs font-semibold">
                Browse Marketplace
              </Button>
            </Link>
          </div>
        )}
      </AppPanelCard>

      <AppPanelCard title="Announcements">
        {isLoading ? (
          <PanelSkeleton />
        ) : (
          <div className="space-y-3">
            {announcements.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active announcements.</p>
            ) : (
              announcements.map((alert) => (
                <div key={alert.id} className="rounded-lg border border-border p-3">
                  <div className="mb-1 flex items-center gap-2">
                    <Megaphone className="size-3.5 text-primary" />
                    <p className="text-sm font-semibold text-foreground">{alert.title}</p>
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{alert.body}</p>
                </div>
              ))
            )}
            <Link href="/alerts" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              <TrendingUp className="size-3.5" />
              Safety & alerts
            </Link>
          </div>
        )}
      </AppPanelCard>
    </>
  );
}
