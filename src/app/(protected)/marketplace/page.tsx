import { Suspense } from "react";
import type { Metadata } from "next";

import { MarketplacePageClient } from "@/features/marketplace/presentation/components/marketplace-page-client";
import { ContentLoading } from "@/shared/components/organisms/loading";

export const metadata: Metadata = {
  title: "Marketplace",
};

export default function MarketplacePage() {
  return (
    <Suspense fallback={<ContentLoading count={4} />}>
      <MarketplacePageClient />
    </Suspense>
  );
}
