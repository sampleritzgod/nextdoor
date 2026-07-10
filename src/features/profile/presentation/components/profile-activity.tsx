"use client";

import { Calendar, MessageSquare, ShoppingBag } from "lucide-react";
import Link from "next/link";

import type { ProfileActivityItem } from "@/features/profile/domain";
import { Typography } from "@/shared/components/atoms";
import { AppCard, AppCardContent, AppCardHeader, AppCardTitle } from "@/shared/components/organisms";

const activityIcons = {
  post: MessageSquare,
  listing: ShoppingBag,
  event: Calendar,
};

type ProfileActivityFeedProps = {
  items: ProfileActivityItem[];
};

export function ProfileActivityFeed({ items }: ProfileActivityFeedProps) {
  return (
    <AppCard>
      <AppCardHeader>
        <AppCardTitle>Recent Activity</AppCardTitle>
      </AppCardHeader>
      <AppCardContent>
        {items.length === 0 ? (
          <Typography variant="body-sm" muted>
            No recent activity to show.
          </Typography>
        ) : (
          <ul className="space-y-3" aria-label="Recent profile activity">
            {items.map((item) => {
              const Icon = activityIcons[item.type];
              return (
                <li key={`${item.type}-${item.id}`}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted"
                  >
                    <div className="flex size-8 items-center justify-center rounded-lg bg-muted">
                      <Icon className="size-4 text-muted-foreground" aria-hidden />
                    </div>
                    <div className="min-w-0 flex-1">
                      <Typography variant="body-sm" className="truncate font-medium">
                        {item.title}
                      </Typography>
                      <Typography variant="caption" muted className="capitalize">
                        {item.type} · {new Date(item.createdAt).toLocaleDateString()}
                      </Typography>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </AppCardContent>
    </AppCard>
  );
}
