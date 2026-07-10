import { Suspense } from "react";
import type { Metadata } from "next";

import { JobsPageClient } from "@/features/jobs/presentation/components/jobs-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Jobs",
};

export default function JobsPage() {
  return (
    <Suspense fallback={<ContentLoading count={3} />}>
      <JobsPageClient />
    </Suspense>
  );
}
