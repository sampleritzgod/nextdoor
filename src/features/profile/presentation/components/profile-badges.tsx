"use client";

import { Award } from "lucide-react";

import type { ProfileBadge } from "@/features/profile/domain";
import { Badge, Typography } from "@/shared/components/atoms";
import { AppCard, AppCardContent, AppCardHeader, AppCardTitle } from "@/shared/components/organisms";

const tierColors = {
  bronze: "bg-amber-700/10 text-amber-800 dark:text-amber-300",
  silver: "bg-muted text-muted-foreground",
  gold: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-300",
  platinum: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
};

type ProfileBadgesProps = {
  badges: ProfileBadge[];
};

export function ProfileBadges({ badges }: ProfileBadgesProps) {
  if (badges.length === 0) {
    return (
      <AppCard>
        <AppCardContent className="py-8 text-center">
          <Award className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <Typography variant="body-sm" muted className="mt-2">
            No badges earned yet
          </Typography>
        </AppCardContent>
      </AppCard>
    );
  }

  return (
    <AppCard>
      <AppCardHeader>
        <AppCardTitle>Badges & Achievements</AppCardTitle>
      </AppCardHeader>
      <AppCardContent>
        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Profile badges">
          {badges.map((badge) => (
            <li
              key={badge.id}
              className="flex items-start gap-3 rounded-xl border border-border p-3"
            >
              <div
                className={`flex size-10 shrink-0 items-center justify-center rounded-full ${tierColors[badge.tier]}`}
                aria-hidden
              >
                <Award className="size-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <Typography variant="body-sm" className="font-medium">
                    {badge.label}
                  </Typography>
                  <Badge variant="outline" className="capitalize text-caption">
                    {badge.tier}
                  </Badge>
                </div>
                {badge.description && (
                  <Typography variant="caption" muted className="mt-0.5">
                    {badge.description}
                  </Typography>
                )}
                <Typography variant="caption" muted className="mt-1">
                  Earned {new Date(badge.earnedAt).toLocaleDateString()}
                </Typography>
              </div>
            </li>
          ))}
        </ul>
      </AppCardContent>
    </AppCard>
  );
}
