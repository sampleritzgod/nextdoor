import { Suspense } from "react";
import type { Metadata } from "next";

import { AlertsPageClient } from "@/features/alerts/presentation/components/alerts-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Alerts",
};

export default function AlertsPage() {
  return (
    <Suspense fallback={<ContentLoading count={3} />}>
      <AlertsPageClient />
    </Suspense>
  );
}
