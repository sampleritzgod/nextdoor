import { Suspense } from "react";
import type { Metadata } from "next";

import { EventsPageClient } from "@/features/events/presentation/components/events-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Events",
};

export default function EventsPage() {
  return (
    <Suspense fallback={<ContentLoading count={3} />}>
      <EventsPageClient />
    </Suspense>
  );
}
