import { Suspense } from "react";
import type { Metadata } from "next";

import { DirectoryPageClient } from "@/features/directory/presentation/components/directory-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Directory",
};

export default function DirectoryPage() {
  return (
    <Suspense fallback={<ContentLoading count={4} />}>
      <DirectoryPageClient />
    </Suspense>
  );
}
