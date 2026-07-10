import { Suspense } from "react";
import type { Metadata } from "next";

import { AdminPageClient } from "@/features/admin/presentation/components/admin-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Admin",
};

export default function AdminPage() {
  return (
    <Suspense fallback={<ContentLoading count={3} />}>
      <AdminPageClient />
    </Suspense>
  );
}
