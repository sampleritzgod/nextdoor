"use client";

import { useState } from "react";
import { MessageSquare, Phone, Search, Star, Wrench } from "lucide-react";

import { useServices } from "@/features/services/application/hooks/use-services";
import { useHasCommunity } from "@/features/communities/application/hooks/use-has-community";
import { CommunityEmptyState } from "@/features/communities/presentation/components/community-empty-state";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { PhoneLinkButton } from "@/shared/components/molecules";
import { useStartNeighborChat } from "@/shared/hooks/use-start-neighbor-chat";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";

export function ServicesPageClient() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const { hasCommunity, isLoading: communityLoading } = useHasCommunity();
  const { data: services = [], isLoading } = useServices(searchTerm, activeCategory);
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
        <CommunityEmptyState description="Join or create one to find local service providers." />
      </AppPageLayout>
    );
  }

  return (
    <AppPageLayout>
      <div className="space-y-6">
        <AppPageHeader
          title="Neighborhood Services"
          description="Hire trusted local service professionals verified by your society neighbors"
        />

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search services (e.g., plumbing, cleaning)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 bg-background border-border h-9 text-xs rounded-lg"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {["All", "home_repair", "cleaning", "tech"].map((cat) => (
            <Button
              key={cat}
              variant={activeCategory === cat ? "default" : "outline"}
              onClick={() => setActiveCategory(cat)}
              size="sm"
              className="rounded-full text-xs font-semibold h-8"
            >
              {cat === "All" ? "All" : cat.replace("_", " ")}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">Loading services...</div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => (
            <Card key={service.id} className="rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
              <CardContent className="space-y-4 p-6">
                <div className="flex items-start gap-3">
                  <Avatar className="size-12 border border-border">
                    <AvatarFallback className="text-primary font-bold">{service.title.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <h3 className="font-bold text-body-sm text-foreground">{service.title}</h3>
                    <p className="text-caption text-muted-foreground font-medium">{service.category}</p>
                    <div className="flex items-center gap-1 mt-1 text-[11px] text-muted-foreground font-semibold">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" />
                      <span>{service.ratingAvg.toFixed(1)} ({service.reviewCount} reviews)</span>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-bold uppercase">{service.providerName}</Badge>
                </div>
                <p className="text-body-sm text-muted-foreground leading-relaxed">{service.description}</p>
                <div className="flex items-center gap-2 pt-2 border-t border-border">
                  <PhoneLinkButton phone={service.providerPhone ?? ""} className="text-xs font-semibold h-8 rounded-lg gap-1.5">
                    <Phone className="size-3.5" />
                    Call
                  </PhoneLinkButton>
                  <Button
                    size="sm"
                    className="text-xs font-semibold h-8 rounded-lg gap-1.5"
                    disabled={isStarting}
                    onClick={() => messageUser(service.providerId)}
                  >
                    <MessageSquare className="size-3.5" />
                    Message
                  </Button>
                  <span className="ml-auto text-xs font-bold text-foreground">{service.priceText ?? "Ask for quote"}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!isLoading && services.length === 0 && (
        <div className="py-16 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
          <Wrench className="size-8" />
          <span>No services found.</span>
        </div>
      )}
      </div>
    </AppPageLayout>
  );
}
