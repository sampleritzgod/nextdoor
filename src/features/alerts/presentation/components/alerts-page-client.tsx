"use client";

import { useState } from "react";
import { AlertOctagon, Clock } from "lucide-react";

import { mapAlertSeverity, useAlerts } from "@/features/alerts/application/hooks/use-alerts";
import { useHasCommunity } from "@/features/communities/application/hooks/use-has-community";
import { CommunityEmptyState } from "@/features/communities/presentation/components/community-empty-state";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { AppPanelCard } from "@/shared/components/layout/app-panel-card";
import { PhoneLinkButton, ReportEmergencySheet } from "@/shared/components/molecules";
import { SkeletonList } from "@/shared/components/molecules/skeleton-patterns";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { ContentLoading, toast } from "@/shared/components/organisms";
import { getMutationErrorMessage } from "@/shared/lib/supabase/ensure-community-context";

export function AlertsPageClient() {
  const [filter, setFilter] = useState<"All" | "High" | "Medium" | "Low">("All");
  const [sheetOpen, setSheetOpen] = useState(false);
  const { hasCommunity, isLoading: communityLoading } = useHasCommunity();
  const { alerts, isLoading, reportEmergency, formatTime } = useAlerts();

  const filteredAlerts = alerts.filter(
    (alert) => filter === "All" || mapAlertSeverity(alert.severity) === filter,
  );

  const severityColorMap = {
    High: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30",
    Medium: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30",
    Low: "bg-green-50 text-green-700 border-green-200 dark:bg-green-950/20 dark:text-green-400 dark:border-green-900/30",
  } as const;

  if (communityLoading) {
    return (
      <AppPageLayout>
        <ContentLoading variant="list" count={3} />
      </AppPageLayout>
    );
  }

  if (!hasCommunity) {
    return (
      <AppPageLayout>
        <CommunityEmptyState description="Join or create one to receive safety alerts." />
      </AppPageLayout>
    );
  }

  return (
    <AppPageLayout>
      <div className="space-y-6">
        <AppPageHeader
          title="Safety & Emergency Alerts"
          description="Real-time local announcements and emergency broadcasts"
          actions={
            <Button
              variant="outline"
              className="h-10 gap-1.5 rounded-xl border-red-200 bg-card font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-950/30"
              onClick={() => setSheetOpen(true)}
            >
              <AlertOctagon className="size-4" />
              Report Emergency
            </Button>
          }
        />

        <ReportEmergencySheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          isSubmitting={reportEmergency.isPending}
          onSubmit={(values) => {
            reportEmergency.mutate(values, {
              onSuccess: () => {
                setSheetOpen(false);
                toast.success("Emergency alert sent");
              },
              onError: (error) => {
                toast.error("Could not send alert", {
                  description: getMutationErrorMessage(error),
                });
              },
            });
          }}
        />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
            <span className="text-caption text-muted-foreground font-bold uppercase tracking-wider">Filter Severity</span>
            <div className="flex flex-wrap gap-2">
              {(["All", "High", "Medium", "Low"] as const).map((level) => (
                <Button
                  key={level}
                  variant={filter === level ? "default" : "outline"}
                  onClick={() => setFilter(level)}
                  size="sm"
                  className="rounded-lg text-xs font-semibold h-8"
                >
                  {level}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {isLoading && <SkeletonList count={4} />}
            {!isLoading && filteredAlerts.length === 0 && (
              <p className="text-sm text-muted-foreground">No active alerts in your community.</p>
            )}
            {filteredAlerts.map((alert) => {
              const severity = mapAlertSeverity(alert.severity);
              return (
                <Card key={alert.id} className="rounded-xl border border-border bg-card shadow-elevation-1 transition-shadow hover:shadow-md">
                  <CardContent className="space-y-4 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={`text-[10px] uppercase font-bold rounded-md px-2 py-0.5 ${severityColorMap[severity]}`}>
                          {severity} Priority
                        </Badge>
                        <Badge variant="outline" className="text-[10px] uppercase border-border text-muted-foreground font-bold px-2 py-0.5 rounded-md">
                          {alert.alertType}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1.5 text-caption text-muted-foreground font-bold">
                        <Clock className="size-3.5" />
                        <span>{formatTime(alert.createdAt)}</span>
                      </div>
                    </div>
                    <div>
                      <h3 className="font-extrabold text-body-md text-foreground tracking-tight leading-tight">{alert.title}</h3>
                      <p className="text-caption text-muted-foreground mt-1 font-medium">
                        Posted by: <strong className="text-foreground/90 font-semibold">{alert.authorName}</strong>
                      </p>
                    </div>
                    <p className="text-body-sm leading-relaxed text-foreground font-medium">{alert.body}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        Broadcast to all residents in your community
                      </span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        <AppPanelCard title="Emergency Numbers">
          <div className="space-y-4">
            {[
              { label: "Fire Emergency", phone: "101" },
              { label: "Ambulance", phone: "108" },
              { label: "Police", phone: "112" },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between border-b border-border pb-3 text-sm font-semibold last:border-0 last:pb-0">
                <div>
                  <p className="text-foreground">{item.label}</p>
                  <p className="mt-0.5 text-xs font-medium text-muted-foreground">{item.phone}</p>
                </div>
                <PhoneLinkButton phone={item.phone} size="sm" className="h-8 rounded-lg border-border bg-card text-xs font-semibold">
                  Call
                </PhoneLinkButton>
              </div>
            ))}
          </div>
        </AppPanelCard>
      </div>
      </div>
    </AppPageLayout>
  );
}
