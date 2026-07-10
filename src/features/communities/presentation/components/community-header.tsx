"use client";

import { memo } from "react";

import { CommunitySwitcher } from "@/features/communities/presentation/components/community-switcher";
import { cn } from "@/shared/lib/utils";

type CommunityHeaderProps = {
  className?: string;
};

export const CommunityHeader = memo(function CommunityHeader({ className }: CommunityHeaderProps) {
  return (
    <div className={cn("flex items-center", className)}>
      <CommunitySwitcher />
    </div>
  );
});
