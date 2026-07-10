import { Suspense } from "react";
import type { Metadata } from "next";

import { SearchPageClient } from "@/features/search/presentation/components/search-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Search",
};

export default function SearchPage() {
  return (
    <Suspense fallback={<ContentLoading />}>
      <SearchPageClient />
    </Suspense>
  );
}
