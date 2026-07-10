"use client";

import { useState } from "react";
import { Briefcase, Calendar, Clock, MapPin, MessageSquare, Plus, Search } from "lucide-react";

import { useJobs } from "@/features/jobs/application/hooks/use-jobs";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useHasCommunity } from "@/features/communities/application/hooks/use-has-community";
import { CommunityEmptyState } from "@/features/communities/presentation/components/community-empty-state";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { CreateJobSheet } from "@/shared/components/molecules";
import { SkeletonList } from "@/shared/components/molecules/skeleton-patterns";
import { useStartNeighborChat } from "@/shared/hooks/use-start-neighbor-chat";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { ContentLoading, toast } from "@/shared/components/organisms";
import { getMutationErrorMessage } from "@/shared/lib/supabase/ensure-community-context";

export function JobsPageClient() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const profile = useProfile();
  const { hasCommunity, isLoading: communityLoading } = useHasCommunity();
  const { jobs, isLoading, createJob, formatTime } = useJobs(searchTerm, activeCategory);
  const { messageUser, isStarting } = useStartNeighborChat();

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
        <CommunityEmptyState description="Join or create one to find local gigs." />
      </AppPageLayout>
    );
  }

  return (
    <AppPageLayout>
      <div className="space-y-6">
        <AppPageHeader
          title="Neighborhood Gigs & Jobs"
          description="Find local helping gigs or hire trusted residents from your community"
          actions={
            <Button className="h-10 gap-1.5 rounded-xl px-4 font-semibold" onClick={() => setSheetOpen(true)}>
              <Plus className="size-4" />
              Post a Gig
            </Button>
          }
        />

        <CreateJobSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          isSubmitting={createJob.isPending}
          onSubmit={(values) => {
            createJob.mutate(
              { ...values, jobType: "gig" },
              {
                onSuccess: () => {
                  setSheetOpen(false);
                  toast.success("Gig posted");
                },
                onError: (error) => {
                  toast.error("Could not post gig", {
                    description: getMutationErrorMessage(error),
                  });
                },
              },
            );
          }}
        />

        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Search local jobs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-10 rounded-lg border-border bg-card pl-10 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {["All", "gig", "part_time", "contract"].map((cat) => (
              <Button
                key={cat}
                variant={activeCategory === cat ? "default" : "outline"}
                onClick={() => setActiveCategory(cat)}
                size="sm"
                className="h-8 rounded-full px-3 text-xs font-semibold"
              >
                {cat === "All" ? "All" : cat.replace("_", " ")}
              </Button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <SkeletonList count={5} />
        ) : jobs.length === 0 ? (
          <div className="rounded-xl border border-border bg-card py-16 text-center text-sm text-muted-foreground">
            No gigs posted yet. Post one to hire a neighbor.
          </div>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <Card key={job.id} className="rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
                <CardContent className="space-y-4 p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-foreground">{job.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">Posted by {job.posterName}</p>
                    </div>
                    <Badge className="rounded-md bg-muted text-[10px] font-bold uppercase text-muted-foreground hover:bg-muted">
                      {job.jobType}
                    </Badge>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{job.description}</p>
                  <div className="flex flex-wrap items-center gap-4 border-t border-border pt-4 text-xs font-semibold text-muted-foreground">
                    <span className="flex items-center gap-1.5"><Briefcase className="size-3.5" />{job.compensationText ?? "Negotiable"}</span>
                    <span className="flex items-center gap-1.5"><MapPin className="size-3.5" />{job.locationNotes ?? "In community"}</span>
                    <span className="flex items-center gap-1.5"><Clock className="size-3.5" />{formatTime(job.createdAt)}</span>
                    <span className="flex items-center gap-1.5"><Calendar className="size-3.5" />Open</span>
                  </div>
                  <Button
                    size="sm"
                    className="h-9 gap-1.5 rounded-lg px-4 text-xs font-semibold"
                    disabled={isStarting || job.posterId === profile?.id}
                    onClick={() => messageUser(job.posterId)}
                  >
                    <MessageSquare className="size-3.5" />
                    {job.posterId === profile?.id ? "Your gig" : "Message to apply"}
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
