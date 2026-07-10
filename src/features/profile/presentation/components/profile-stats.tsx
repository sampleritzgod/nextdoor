"use client";

import { Calendar, MessageSquare, ShoppingBag, Star, Trophy } from "lucide-react";

import type { ProfileStats } from "@/features/profile/domain";
import { Typography } from "@/shared/components/atoms";
import { AppCard, AppCardContent } from "@/shared/components/organisms";
import { cn } from "@/shared/lib/utils";

type ProfileStatsGridProps = {
  stats: ProfileStats;
  className?: string;
};

const statConfig = [
  { key: "postCount" as const, label: "Posts", icon: MessageSquare },
  { key: "listingCount" as const, label: "Listings", icon: ShoppingBag },
  { key: "eventCount" as const, label: "Events", icon: Calendar },
  { key: "badgeCount" as const, label: "Badges", icon: Trophy },
  { key: "reputationScore" as const, label: "Reputation", icon: Star },
];

export function ProfileStatsGrid({ stats, className }: ProfileStatsGridProps) {
  return (
    <ul
      className={cn(
        "m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5",
        className,
      )}
      aria-label="Profile statistics"
    >
      {statConfig.map(({ key, label, icon: Icon }) => (
        <li key={key}>
          <AppCard variant="outline" className="h-full border border-border bg-card shadow-xs rounded-xl">
            <AppCardContent className="flex items-center gap-3 p-4">
              <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10">
                <Icon className="size-4 text-primary" aria-hidden />
              </div>
              <div>
                <Typography variant="heading-sm" className="font-extrabold text-foreground">{stats[key]}</Typography>
                <Typography variant="caption" muted className="font-bold mt-0.5">
                  {label}
                </Typography>
              </div>
            </AppCardContent>
          </AppCard>
        </li>
      ))}
    </ul>
  );
}
