import { Suspense } from "react";
import type { Metadata } from "next";

import { CommunitySearch } from "@/features/communities/presentation";
import { PageLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Find Communities",
};

export default function CommunitySearchPage() {
  return (
    <Suspense fallback={<PageLoading message="Loading search..." />}>
      <CommunitySearch />
    </Suspense>
  );
}
