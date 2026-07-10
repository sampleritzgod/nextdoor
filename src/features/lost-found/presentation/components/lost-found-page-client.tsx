"use client";

import { useState } from "react";
import { Calendar, MapPin, Plus, Search, User } from "lucide-react";

import { useLostFound } from "@/features/lost-found/application/hooks/use-lost-found";
import { useHasCommunity } from "@/features/communities/application/hooks/use-has-community";
import { CommunityEmptyState } from "@/features/communities/presentation/components/community-empty-state";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { ReportLostFoundSheet } from "@/shared/components/molecules";
import { SkeletonGrid } from "@/shared/components/molecules/skeleton-patterns";
import { useStartNeighborChat } from "@/shared/hooks/use-start-neighbor-chat";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { ContentLoading, toast } from "@/shared/components/organisms";
import { getMutationErrorMessage } from "@/shared/lib/supabase/ensure-community-context";

export function LostFoundPageClient() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const { hasCommunity, isLoading: communityLoading } = useHasCommunity();
  const { items, isLoading, reportItem, formatTime } = useLostFound(searchTerm, activeFilter);
  const { messageUser, isStarting } = useStartNeighborChat();

  const statusColors = {
    Found: "bg-green-50 text-green-700 border-green-200 dark:bg-green-950/20 dark:text-green-400 dark:border-green-900/30",
    Lost: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30",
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
        <CommunityEmptyState description="Join or create one to report lost or found items." />
      </AppPageLayout>
    );
  }

  return (
    <AppPageLayout>
      <div className="space-y-6">
        <AppPageHeader
          title="Lost & Found Board"
          description="Help neighbors retrieve lost articles or report items found in the society area"
          actions={
            <Button className="h-10 gap-1.5 rounded-xl px-4 font-semibold" onClick={() => setSheetOpen(true)}>
              <Plus className="size-4" />
              Report Item
            </Button>
          }
        />

      <ReportLostFoundSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        isSubmitting={reportItem.isPending}
        onSubmit={(values) => {
          reportItem.mutate(values, {
            onSuccess: () => {
              setSheetOpen(false);
              toast.success("Item reported", { description: "Your neighbors can now see it." });
            },
            onError: (error) => {
              toast.error("Could not report item", {
                description: getMutationErrorMessage(error),
              });
            },
          });
        }}
      />

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search lost/found items..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 bg-background border-border h-9 text-xs rounded-lg"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {["All", "Found", "Lost"].map((cat) => (
            <Button
              key={cat}
              variant={activeFilter === cat ? "default" : "outline"}
              onClick={() => setActiveFilter(cat)}
              size="sm"
              className="rounded-full text-xs font-semibold h-8"
            >
              {cat}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <SkeletonGrid count={6} />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-border bg-card py-16 text-center text-sm text-muted-foreground">
          No lost or found items reported yet.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id} className="rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
              <CardContent className="space-y-4 p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-extrabold text-body-md text-foreground">{item.title ?? "Lost & Found Item"}</h3>
                    <p className="text-caption text-muted-foreground font-medium mt-1 flex items-center gap-1.5">
                      <User className="size-3.5" />
                      {item.reporterName}
                    </p>
                  </div>
                  <Badge variant="outline" className={`text-[10px] uppercase font-bold rounded-md px-2 py-0.5 ${statusColors[item.status]}`}>
                    {item.status}
                  </Badge>
                </div>
                <p className="text-body-sm text-muted-foreground leading-relaxed">{item.body}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-caption font-semibold text-muted-foreground border-t border-border pt-3">
                  <span className="flex items-center gap-1.5"><MapPin className="size-3.5" />{item.location ?? "Community area"}</span>
                  <span className="flex items-center gap-1.5"><Calendar className="size-3.5" />{formatTime(item.createdAt)}</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs font-semibold h-8 rounded-lg"
                  disabled={isStarting}
                  onClick={() => messageUser(item.reporterId)}
                >
                  Contact Finder
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      </div>
    </AppPageLayout>
  );
}
