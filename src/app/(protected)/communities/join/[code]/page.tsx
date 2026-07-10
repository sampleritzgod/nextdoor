import { Suspense } from "react";
import type { Metadata } from "next";

import { CommunityJoinPage } from "@/features/communities/presentation/components/community-join-page";
import { PageLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Join Community",
};

type Props = {
  params: Promise<{ code: string }>;
};

export default async function JoinCommunityPage({ params }: Props) {
  const { code } = await params;

  return (
    <Suspense fallback={<PageLoading message="Loading invite..." />}>
      <CommunityJoinPage inviteCode={code} />
    </Suspense>
  );
}
