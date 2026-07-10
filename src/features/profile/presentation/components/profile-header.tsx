"use client";

import { BadgeCheck, Camera, Loader2 } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";

import { useUploadProfileImage } from "@/features/profile/application/hooks/use-profile";
import type { UserProfile } from "@/features/profile/domain";
import { Avatar, AvatarFallback, AvatarImage, Badge, Button } from "@/shared/components/atoms";
import { Typography } from "@/shared/components/atoms/typography";
import { cn } from "@/shared/lib/utils";

type ProfileHeaderProps = {
  profile: UserProfile;
  isEditable?: boolean;
  className?: string;
};

export function ProfileHeader({ profile, isEditable = false, className }: ProfileHeaderProps) {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadProfileImage();

  function handleFileSelect(type: "avatar" | "cover", file: File | undefined) {
    if (!file) return;
    upload.mutate({ file, type });
  }

  return (
    <section className={cn("relative overflow-hidden rounded-xl border border-border bg-card shadow-elevation-1", className)} aria-label="Profile header">
      <div className="relative h-56 bg-muted sm:h-72">
        {profile.coverUrl && (
          <Image
            src={profile.coverUrl}
            alt=""
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 1200px"
            priority={isEditable}
          />
        )}
        {isEditable && (
          <>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="Upload cover photo"
              onChange={(e) => handleFileSelect("cover", e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="absolute right-4 top-4 bg-background/80 hover:bg-background border border-border shadow-xs"
              disabled={upload.isPending}
              onClick={() => coverInputRef.current?.click()}
            >
              {upload.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Camera className="size-4" aria-hidden />
              )}
              Edit Cover
            </Button>
          </>
        )}
      </div>

      <div className="relative px-8 pb-8 sm:px-10">
        <div className="-mt-16 flex flex-col gap-4 sm:-mt-20 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-end">
            <div className="relative">
              <Avatar className="size-32 border-4 border-white shadow-[0_8px_24px_rgba(15,23,42,0.12)] sm:size-36">
                {profile.avatarUrl && (
                  <AvatarImage src={profile.avatarUrl} alt={profile.displayName} />
                )}
                <AvatarFallback className="text-3xl font-bold bg-primary/10 text-primary">
                  {profile.displayName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {isEditable && (
                <>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    aria-label="Upload avatar"
                    onChange={(e) => handleFileSelect("avatar", e.target.files?.[0])}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="absolute bottom-0 right-0 size-9 rounded-full border border-border shadow-xs bg-background hover:bg-secondary"
                    disabled={upload.isPending}
                    onClick={() => avatarInputRef.current?.click()}
                    aria-label="Change avatar"
                  >
                    <Camera className="size-4" />
                  </Button>
                </>
              )}
            </div>

            <div className="pb-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Typography variant="heading-md" as="h1" className="font-extrabold text-foreground tracking-tight">
                  {profile.displayName}
                </Typography>
                {profile.isVerified && (
                  <Badge variant="default" className="gap-1 bg-primary/10 text-primary border border-primary/20">
                    <BadgeCheck className="size-3.5 fill-current" aria-hidden />
                    Verified
                  </Badge>
                )}
                {profile.memberRole && (
                  <Badge variant="outline" className="capitalize font-medium text-muted-foreground border-border">
                    {profile.memberRole}
                  </Badge>
                )}
              </div>
              {(profile.occupation || profile.company) && (
                <Typography variant="body-sm" muted className="font-medium">
                  {[profile.occupation, profile.company].filter(Boolean).join(" · ")}
                </Typography>
              )}
              {profile.joinedAt && (
                <Typography variant="caption" muted className="block">
                  Member since {new Date(profile.joinedAt).toLocaleDateString()}
                </Typography>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
