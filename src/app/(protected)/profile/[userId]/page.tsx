import { Suspense } from "react";
import type { Metadata } from "next";

import { ProfileView } from "@/features/profile/presentation";
import { PageLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Profile",
};

type Props = {
  params: Promise<{ userId: string }>;
};

export default async function UserProfilePage({ params }: Props) {
  const { userId } = await params;

  return (
    <Suspense fallback={<PageLoading message="Loading profile..." />}>
      <ProfileView userId={userId} />
    </Suspense>
  );
}
