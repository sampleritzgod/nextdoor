"use client";

import { useState } from "react";
import Image from "next/image";
import { Heart, MapPin, Plus, Search, ShoppingBag, Trash2 } from "lucide-react";

import { useMarketplace } from "@/features/marketplace/application/hooks/use-marketplace";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useHasCommunity } from "@/features/communities/application/hooks/use-has-community";
import { CommunityEmptyState } from "@/features/communities/presentation/components/community-empty-state";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { AppPanelCard } from "@/shared/components/layout/app-panel-card";
import { ConfirmDialog, CreateListingSheet } from "@/shared/components/molecules";
import { SkeletonGrid } from "@/shared/components/molecules/skeleton-patterns";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { ContentLoading, toast } from "@/shared/components/organisms";
import { getMutationErrorMessage } from "@/shared/lib/supabase/ensure-community-context";
import { cn } from "@/shared/lib/utils";

const categories = ["All", "Furniture", "Electronics", "Sports", "Garden", "Vehicles", "Other"];

function ListingCover({ url, title }: { url: string; title: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <ShoppingBag className="size-10 text-muted-foreground" />;
  }

  return (
    <Image
      src={url}
      alt={title}
      fill
      className="object-cover"
      sizes="320px"
      onError={() => setFailed(true)}
    />
  );
}

export function MarketplacePageClient() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const profile = useProfile();
  const { hasCommunity, isLoading: communityLoading } = useHasCommunity();
  const { listings, isLoading, toggleBookmark, createListing, removeListing } = useMarketplace(searchTerm, activeCategory);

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
        <CommunityEmptyState description="Join or create one to browse local listings." />
      </AppPageLayout>
    );
  }

  const filterSidebar = (
    <div className="space-y-5">
      <AppPanelCard title="Search" padding="sm">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search items..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-10 rounded-lg border-border bg-card pl-9 text-sm"
          />
        </div>
      </AppPanelCard>

      <AppPanelCard title="Categories" padding="sm">
        <div className="space-y-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors",
                activeCategory === cat ? "bg-muted text-primary" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </AppPanelCard>

      <AppPanelCard title="Quick Stats" padding="sm">
        <div className="space-y-3 text-sm">
          <div className="flex justify-between font-semibold text-muted-foreground">
            <span>Active listings</span>
            <span className="text-foreground">{listings.length}</span>
          </div>
          <div className="flex justify-between font-semibold text-muted-foreground">
            <span>Category</span>
            <span className="text-foreground">{activeCategory}</span>
          </div>
        </div>
      </AppPanelCard>
    </div>
  );

  return (
    <AppPageLayout leftSidebar={filterSidebar}>
      <div className="space-y-6">
        <AppPageHeader
          title="Local Marketplace"
          description="Buy, sell, and trade safely with verified neighbors"
          actions={
            <Button className="h-10 gap-1.5 rounded-xl px-4 font-semibold shadow-sm" onClick={() => setSheetOpen(true)}>
              <Plus className="size-4" />
              Post a Listing
            </Button>
          }
        />

        <CreateListingSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          isSubmitting={createListing.isPending}
          defaultCategory={activeCategory}
          onSubmit={(values) => {
            createListing.mutate(
              {
                ...values,
                condition: "good",
                locationNotes: "Pickup in community",
              },
              {
                onSuccess: () => {
                  setSheetOpen(false);
                  toast.success("Listing posted");
                },
                onError: (error) => {
                  toast.error("Could not post listing", {
                    description: getMutationErrorMessage(error),
                  });
                },
              },
            );
          }}
        />

        {isLoading ? (
          <SkeletonGrid count={8} className="sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" />
        ) : listings.length === 0 ? (
          <div className="rounded-xl border border-border bg-card py-20 text-center text-sm text-muted-foreground">
            No listings yet. Be the first to post something for your neighbors.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {listings.map((listing) => (
              <Card
                key={listing.id}
                className="overflow-hidden rounded-xl border border-border bg-card"
              >
                <div className="relative flex h-44 items-center justify-center bg-muted">
                  {listing.coverUrl ? (
                    <ListingCover url={listing.coverUrl} title={listing.title} />
                  ) : (
                    <ShoppingBag className="size-10 text-muted-foreground" />
                  )}
                </div>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="outline" className="rounded-md border-border text-[10px] font-bold uppercase">
                      {listing.category ?? "General"}
                    </Badge>
                    <div className="flex items-center gap-1">
                      {profile?.id === listing.sellerId ? (
                        <button
                          type="button"
                          aria-label="Delete listing"
                          onClick={() => setDeleteId(listing.id)}
                          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        aria-label={listing.isBookmarked ? "Remove bookmark" : "Bookmark listing"}
                        title={listing.isBookmarked ? "Remove bookmark" : "Bookmark listing"}
                        onClick={() => toggleBookmark.mutate(listing.id)}
                        className={cn(
                          "rounded-lg p-1.5 transition-colors",
                          listing.isBookmarked ? "text-red-500" : "text-muted-foreground hover:text-red-500",
                        )}
                      >
                        <Heart className={cn("size-4", listing.isBookmarked && "fill-current")} aria-hidden />
                      </button>
                    </div>
                  </div>
                  <div>
                    <h3 className="line-clamp-1 text-base font-bold text-foreground">{listing.title}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{listing.description}</p>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <p className="text-lg font-extrabold text-primary">{listing.priceLabel}</p>
                    <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      <MapPin className="size-3.5" />
                      {listing.locationNotes ?? "Pickup"}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        <ConfirmDialog
          open={Boolean(deleteId)}
          onOpenChange={(open) => {
            if (!open) setDeleteId(null);
          }}
          title="Delete listing?"
          description="This listing will be removed from the marketplace."
          confirmLabel="Delete"
          variant="destructive"
          isLoading={removeListing.isPending}
          onConfirm={() => {
            if (!deleteId) return;
            removeListing.mutate(deleteId, {
              onSuccess: () => {
                setDeleteId(null);
                toast.success("Listing removed");
              },
              onError: () => toast.error("Could not delete listing"),
            });
          }}
        />
      </div>
    </AppPageLayout>
  );
}
