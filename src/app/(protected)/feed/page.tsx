import { Suspense } from "react";
import type { Metadata } from "next";

import { FeedPageClient } from "@/features/feed/presentation/components/feed-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Feed",
};

export default function FeedPage() {
  return (
    <Suspense fallback={<ContentLoading variant="feed" count={3} />}>
      <FeedPageClient />
    </Suspense>
  );
}
