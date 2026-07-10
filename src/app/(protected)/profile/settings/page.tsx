import { Suspense } from "react";
import type { Metadata } from "next";

import { ProfileSettingsShell } from "@/features/profile/presentation";
import { PageLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Profile Settings",
};

export default function ProfileSettingsPage() {
  return (
    <Suspense fallback={<PageLoading message="Loading settings..." />}>
      <ProfileSettingsShell />
    </Suspense>
  );
}
