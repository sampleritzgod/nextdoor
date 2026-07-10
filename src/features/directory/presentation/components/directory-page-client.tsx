"use client";

import { useState } from "react";
import { MapPin, MessageSquare, Search, ShieldCheck, User, Users } from "lucide-react";
import Link from "next/link";

import { useDirectory } from "@/features/directory/application/hooks/use-directory";
import { useHasCommunity } from "@/features/communities/application/hooks/use-has-community";
import { CommunityEmptyState } from "@/features/communities/presentation/components/community-empty-state";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { useStartNeighborChat } from "@/shared/hooks/use-start-neighbor-chat";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";

export function DirectoryPageClient() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const { hasCommunity, isLoading: communityLoading } = useHasCommunity();
  const { data: members = [], isLoading } = useDirectory(searchTerm, activeFilter);
  const { messageUser, isStarting } = useStartNeighborChat();

  if (communityLoading) {
    return (
      <AppPageLayout>
        <Card className="rounded-xl border border-border bg-card">
          <CardContent className="p-6 text-sm text-muted-foreground">Loading...</CardContent>
        </Card>
      </AppPageLayout>
    );
  }

  if (!hasCommunity) {
    return (
      <AppPageLayout>
        <CommunityEmptyState description="Join or create one to browse the neighborhood directory." />
      </AppPageLayout>
    );
  }

  return (
    <AppPageLayout>
      <div className="space-y-6">
        <AppPageHeader
          title="Neighborhood Directory"
          description="Search and connect with verified neighbors in your local society"
        />

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search neighbors by name, unit, or tag..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 bg-background border-border h-9 text-xs rounded-lg"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {["All", "resident", "admin", "moderator"].map((cat) => (
            <Button
              key={cat}
              variant={activeFilter === cat ? "default" : "outline"}
              onClick={() => setActiveFilter(cat)}
              size="sm"
              className="rounded-full text-xs font-semibold h-8"
            >
              {cat === "All" ? "All" : cat.charAt(0).toUpperCase() + cat.slice(1) + "s"}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">Loading members...</div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {members.map((member) => (
            <Card key={member.id} className="rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
              <CardContent className="space-y-4 p-6">
                <div className="flex items-start gap-3">
                  <Avatar className="size-12 border border-border">
                    <AvatarFallback className="text-primary font-bold">{member.displayName.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-body-sm text-foreground truncate">{member.displayName}</h3>
                      {member.verified && <ShieldCheck className="size-4 text-primary shrink-0" />}
                    </div>
                    <p className="text-caption text-muted-foreground font-medium mt-0.5">{member.role}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-caption text-muted-foreground font-semibold">
                  <MapPin className="size-3.5" />
                  <span>{member.location ?? "Community member"}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {member.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="text-[10px] font-semibold rounded-full px-2 py-0.5">
                      {tag}
                    </Badge>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-border">
                  <Link href={`/profile/${member.id}`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full text-xs font-semibold h-8 rounded-lg">
                      <User className="size-3.5 mr-1.5" />
                      View Profile
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    className="flex-1 text-xs font-semibold h-8 rounded-lg"
                    disabled={isStarting}
                    onClick={() => messageUser(member.id)}
                  >
                    <MessageSquare className="size-3.5 mr-1.5" />
                    Message
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!isLoading && members.length === 0 && (
        <div className="py-16 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
          <Users className="size-8" />
          <span>No members found.</span>
        </div>
      )}
      </div>
    </AppPageLayout>
  );
}
