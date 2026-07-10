"use client";

import Link from "next/link";

import { PROFILE_ROUTES } from "@/features/profile/domain/constants";
import { Button, Typography } from "@/shared/components/atoms";
import { AppCard, AppCardContent } from "@/shared/components/organisms";

type ProfileCompletionBannerProps = {
  percent: number;
};

export function ProfileCompletionBanner({ percent }: ProfileCompletionBannerProps) {
  if (percent >= 100) return null;

  return (
    <AppCard variant="elevated" className="border-primary/20 bg-primary/5">
      <AppCardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <Typography variant="body-sm" className="font-medium">
            Complete your profile ({percent}%)
          </Typography>
          <progress
            className="mt-2 h-2 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary"
            value={percent}
            max={100}
            aria-label="Profile completion"
          />
          <Typography variant="caption" muted className="mt-1">
            Add a photo, bio, and skills to build trust in your community.
          </Typography>
        </div>
        <Link href={PROFILE_ROUTES.SETTINGS}>
          <Button size="sm">Complete profile</Button>
        </Link>
      </AppCardContent>
    </AppCard>
  );
}
