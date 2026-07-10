import { Suspense } from "react";
import type { Metadata } from "next";

import { ServicesPageClient } from "@/features/services/presentation/components/services-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Services",
};

export default function ServicesPage() {
  return (
    <Suspense fallback={<ContentLoading count={3} />}>
      <ServicesPageClient />
    </Suspense>
  );
}
