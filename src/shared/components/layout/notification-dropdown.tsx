"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { memo } from "react";

import { useNotifications } from "@/features/notifications/application/hooks/use-notifications";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

export const NotificationDropdown = memo(function NotificationDropdown() {
  const { notifications, markRead } = useNotifications();
  const recent = notifications.slice(0, 6);
  const unreadCount = notifications.filter((notification) => !notification.readAt).length;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative size-9 rounded-lg"
            aria-label="Notifications"
          >
            <Bell className="size-[18px] text-muted-foreground" />
            {unreadCount > 0 ? (
              <span className="absolute right-2 top-2 size-2 rounded-full bg-primary ring-2 ring-card" />
            ) : null}
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-1rem)]">
        <DropdownMenuLabel className="px-2 py-1.5 text-sm font-semibold text-foreground">
          Notifications
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {recent.length === 0 ? (
          <div className="px-3 py-6 text-center text-sm text-muted-foreground">
            You&apos;re all caught up.
          </div>
        ) : (
          recent.map((notification) => (
            <DropdownMenuItem
              key={notification.id}
              className="cursor-pointer px-3 py-2.5"
              onClick={() => {
                if (!notification.readAt) markRead.mutate(notification.id);
              }}
            >
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">{notification.title}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{notification.body}</p>
              </div>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/notifications" />} className="justify-center font-medium text-primary">
          View all notifications
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
