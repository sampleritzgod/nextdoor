"use client";

import { BadgeCheck, Lock, Shield } from "lucide-react";

import type { Community } from "@/features/communities/domain";
import { Badge } from "@/shared/components/atoms";
import { cn } from "@/shared/lib/utils";

type CommunityBadgeProps = {
  community: Community | null;
  className?: string;
  showPrivate?: boolean;
};

export function CommunityBadge({ community, className, showPrivate = true }: CommunityBadgeProps) {
  if (!community) return null;

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      {community.isVerified && (
        <Badge variant="success" className="gap-1">
          <BadgeCheck className="size-3" aria-hidden />
          Verified
        </Badge>
      )}
      {showPrivate && community.visibility === "private" && (
        <Badge variant="secondary" className="gap-1">
          <Lock className="size-3" aria-hidden />
          Private
        </Badge>
      )}
      {community.visibility === "public_discoverable" && (
        <Badge variant="outline" className="gap-1">
          <Shield className="size-3" aria-hidden />
          Discoverable
        </Badge>
      )}
    </div>
  );
}
