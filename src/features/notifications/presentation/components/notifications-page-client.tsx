"use client";

import {
  AlertTriangle,
  Bell,
  CheckCircle,
  MessageSquare,
  ShoppingBag,
} from "lucide-react";

import { useNotifications } from "@/features/notifications/application/hooks/use-notifications";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";

function iconForType(type: string) {
  switch (type) {
    case "alert":
      return { icon: AlertTriangle, color: "text-red-600 bg-red-500/10 dark:text-red-400" };
    case "message":
    case "marketplace_inquiry":
      return { icon: MessageSquare, color: "text-blue-600 bg-blue-500/10 dark:text-blue-400" };
    case "welcome":
    case "system":
      return { icon: CheckCircle, color: "text-primary bg-muted" };
    case "event_reminder":
      return { icon: Bell, color: "text-emerald-600 bg-emerald-500/10 dark:text-emerald-400" };
    default:
      return { icon: ShoppingBag, color: "text-primary bg-muted" };
  }
}

export function NotificationsPageClient() {
  const { notifications, isLoading, markRead, markAllRead, formatTime } = useNotifications();

  return (
    <AppPageLayout mainWidth="wide">
      <div className="space-y-6">
        <AppPageHeader
          title="Notifications"
          description="Review activity, alerts, and messages from your local community"
          actions={
            <Button
              variant="outline"
              className="h-10 rounded-xl border-border bg-card text-xs font-semibold"
              onClick={() => markAllRead.mutate()}
            >
              Mark all as read
            </Button>
          }
        />

        <Card className="overflow-hidden rounded-xl border border-border bg-card shadow-sm divide-y divide-border">
          {isLoading && <div className="p-6 text-sm text-muted-foreground">Loading notifications...</div>}
          {!isLoading && notifications.length === 0 && (
            <div className="p-6 text-sm text-muted-foreground">No notifications yet.</div>
          )}
          {notifications.map((notif) => {
            const { icon: Icon, color } = iconForType(notif.type);
            const read = Boolean(notif.readAt);
            return (
              <div
                key={notif.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!read) markRead.mutate(notif.id);
                }}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !read) markRead.mutate(notif.id);
                }}
                className={`flex cursor-pointer items-start gap-4 p-5 transition-colors hover:bg-muted ${!read ? "bg-muted/40" : ""}`}
              >
                <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
                  <Icon className="size-5" />
                </div>
                <div className="flex-1 space-y-1 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className={`text-sm ${!read ? "font-bold text-foreground" : "font-semibold text-foreground"}`}>
                      {notif.title}
                    </h3>
                    <span className="shrink-0 text-[11px] font-medium text-muted-foreground">{formatTime(notif.createdAt)}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{notif.body}</p>
                </div>
              </div>
            );
          })}
        </Card>
      </div>
    </AppPageLayout>
  );
}
