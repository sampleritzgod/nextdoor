import { Suspense } from "react";
import type { Metadata } from "next";

import { NotificationsPageClient } from "@/features/notifications/presentation/components/notifications-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Notifications",
};

export default function NotificationsPage() {
  return (
    <Suspense fallback={<ContentLoading count={4} />}>
      <NotificationsPageClient />
    </Suspense>
  );
}
