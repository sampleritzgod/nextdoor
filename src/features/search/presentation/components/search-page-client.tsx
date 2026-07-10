"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Calendar, MessageSquare, Search, ShoppingBag, User } from "lucide-react";
import Link from "next/link";

import { useCommunitySearch } from "@/features/search/application/hooks/use-community-search";
import type { SearchResult } from "@/features/search/infrastructure/api/search-repository";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { SkeletonList } from "@/shared/components/molecules/skeleton-patterns";
import { getSearchResultPath } from "@/shared/lib/search-navigation";
import { cn } from "@/shared/lib/utils";
import { buttonVariants } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";

function iconForType(type: string) {
  switch (type) {
    case "Marketplace":
      return { icon: ShoppingBag, color: "text-blue-600 bg-blue-500/10 dark:text-blue-400" };
    case "Event":
      return { icon: Calendar, color: "text-emerald-600 bg-emerald-500/10 dark:text-emerald-400" };
    case "Member":
      return { icon: User, color: "text-violet-600 bg-violet-500/10 dark:text-violet-400" };
    default:
      return { icon: MessageSquare, color: "text-primary bg-muted" };
  }
}

export function SearchPageClient() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const { data: results = [], isLoading } = useCommunitySearch(query);

  return (
    <AppPageLayout mainWidth="wide">
      <div className="space-y-6">
        <AppPageHeader
          title="Search Results"
          description="Search residents, posts, events, and listings across your community"
        />

        <div className="relative w-full max-w-3xl">
          <Search className="pointer-events-none absolute left-4 top-3.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search your community..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-12 rounded-xl border-border bg-card pl-11 text-sm shadow-sm"
          />
        </div>

        {isLoading ? (
          <SkeletonList count={5} />
        ) : (
          <div className="space-y-3">
            {results.map((result: SearchResult) => {
              const meta = iconForType(result.type);
              const Icon = meta.icon;
              const href = getSearchResultPath(result);
              return (
                <Card key={`${result.type}-${result.id}`} className="rounded-xl border border-border bg-card shadow-sm">
                  <CardContent className="flex items-center gap-4 p-5">
                    <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${meta.color}`}>
                      <Icon className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-bold text-foreground">{result.title}</h3>
                        <Badge variant="outline" className="rounded-md border-border text-[10px] font-bold uppercase">
                          {result.type}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{result.description}</p>
                      {result.price ? (
                        <p className="mt-1 text-xs font-semibold text-primary">{result.price}</p>
                      ) : null}
                    </div>
                    <Link
                      href={href}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "h-9 rounded-lg border-border text-xs font-semibold",
                      )}
                    >
                      Open
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
            {!query.trim() ? (
              <p className="py-12 text-center text-sm text-muted-foreground">Type to search your community.</p>
            ) : null}
            {query.trim() && results.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                No results for &ldquo;{query}&rdquo;. Try a different search term.
              </p>
            ) : null}
          </div>
        )}
      </div>
    </AppPageLayout>
  );
}
