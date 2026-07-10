"use client";

import { Globe, MapPin, Settings, Shield } from "lucide-react";
import Link from "next/link";

import {
  useMutualCommunity,
  useOwnProfile,
  useProfileActivity,
  useProfileBadges,
  useProfileStats,
  useTouchLastActive,
  useUserProfile,
} from "@/features/profile/application/hooks/use-profile";
import { PROFILE_ROUTES } from "@/features/profile/domain/constants";
import { ProfileActivityFeed } from "@/features/profile/presentation/components/profile-activity";
import { ProfileBadges } from "@/features/profile/presentation/components/profile-badges";
import { ProfileCompletionBanner } from "@/features/profile/presentation/components/profile-completion-banner";
import { ProfileHeader } from "@/features/profile/presentation/components/profile-header";
import { ProfileStatsGrid } from "@/features/profile/presentation/components/profile-stats";
import { ProfileTagsSection } from "@/features/profile/presentation/components/tag-input";
import { useProfile as useAuthProfile } from "@/features/auth/presentation/providers/auth-provider";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { Button, Typography } from "@/shared/components/atoms";
import { AppCard, AppCardContent, AppCardHeader, AppCardTitle, PageLoading } from "@/shared/components/organisms";

type ProfileViewProps = {
  userId?: string;
};

export function ProfileView({ userId }: ProfileViewProps) {
  const authProfile = useAuthProfile();
  const targetId = userId ?? authProfile?.id ?? "";
  const isOwnProfile = !userId || userId === authProfile?.id;

  const ownQuery = useOwnProfile();
  const userQuery = useUserProfile(targetId);
  const profile = isOwnProfile ? ownQuery.data : userQuery.data;
  const isLoading = isOwnProfile ? ownQuery.isLoading : userQuery.isLoading;

  const { data: stats } = useProfileStats(targetId);
  const { data: badges = [] } = useProfileBadges(targetId);
  const { data: activity = [] } = useProfileActivity(targetId);
  const { data: mutualCommunity } = useMutualCommunity(targetId);

  useTouchLastActive();

  if (isLoading) return <PageLoading message="Loading profile..." />;

  if (!profile) {
    return (
      <div className="py-16 text-center">
        <Shield className="mx-auto size-10 text-muted-foreground" aria-hidden />
        <Typography variant="heading-md" className="mt-4">
          Profile unavailable
        </Typography>
        <Typography variant="body-sm" muted className="mt-2">
          This profile is private or you don&apos;t have permission to view it.
        </Typography>
      </div>
    );
  }

  return (
    <AppPageLayout mainWidth="wide">
      <div className="space-y-6">
      <div className="flex justify-end">
        {isOwnProfile && (
          <Link href={PROFILE_ROUTES.SETTINGS}>
            <Button variant="outline" size="sm">
              <Settings className="size-4" aria-hidden />
              Edit profile
            </Button>
          </Link>
        )}
      </div>

      {isOwnProfile && profile.completionPercent != null && (
        <ProfileCompletionBanner percent={profile.completionPercent} />
      )}

      <ProfileHeader profile={profile} isEditable={isOwnProfile} />

      {stats && <ProfileStatsGrid stats={stats} />}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6 xl:col-span-1">
          {profile.bio && (
            <AppCard>
              <AppCardHeader>
                <AppCardTitle>About</AppCardTitle>
              </AppCardHeader>
              <AppCardContent>
                <Typography variant="body-sm" className="whitespace-pre-wrap leading-relaxed">
                  {profile.bio}
                </Typography>
              </AppCardContent>
            </AppCard>
          )}

          <ProfileTagsSection
            skills={profile.skills}
            interests={profile.interests}
            languages={profile.languages}
          />

          <ProfileBadges badges={badges} />
          <ProfileActivityFeed items={activity} />
        </div>

        <div className="space-y-6">
          <AppCard>
            <AppCardHeader>
              <AppCardTitle>Details</AppCardTitle>
            </AppCardHeader>
            <AppCardContent className="space-y-3 text-body-sm">
              {profile.addressLine && (
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span>
                    {profile.addressLine}
                    {profile.unitNumber ? `, ${profile.unitNumber}` : ""}
                  </span>
                </div>
              )}
              {profile.website && (
                <div className="flex items-center gap-2">
                  <Globe className="size-4 text-muted-foreground" aria-hidden />
                  <a
                    href={profile.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 break-all text-primary hover:underline"
                  >
                    {profile.website.replace(/^https?:\/\//, "")}
                  </a>
                </div>
              )}
              {profile.activityScore > 0 && (
                <Typography variant="body-sm">
                  <span className="text-muted-foreground">Activity score:</span>{" "}
                  {profile.activityScore}
                </Typography>
              )}
              {profile.reputationScore > 0 && (
                <Typography variant="body-sm">
                  <span className="text-muted-foreground">Reputation:</span>{" "}
                  {profile.reputationScore}
                </Typography>
              )}
              {profile.lastActiveAt && (
                <Typography variant="caption" muted>
                  Last active {new Date(profile.lastActiveAt).toLocaleDateString()}
                </Typography>
              )}
            </AppCardContent>
          </AppCard>

          {mutualCommunity && !isOwnProfile && (
            <AppCard>
              <AppCardHeader>
                <AppCardTitle>Mutual Community</AppCardTitle>
              </AppCardHeader>
              <AppCardContent>
                <Typography variant="body-sm" className="font-medium">
                  {mutualCommunity.name}
                </Typography>
                <Typography variant="caption" muted>
                  {mutualCommunity.city}, {mutualCommunity.state}
                </Typography>
              </AppCardContent>
            </AppCard>
          )}
        </div>
      </div>
      </div>
    </AppPageLayout>
  );
}
