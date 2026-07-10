import { Suspense } from "react";
import type { Metadata } from "next";

import { LostFoundPageClient } from "@/features/lost-found/presentation/components/lost-found-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Lost & Found",
};

export default function LostFoundPage() {
  return (
    <Suspense fallback={<ContentLoading count={3} />}>
      <LostFoundPageClient />
    </Suspense>
  );
}
