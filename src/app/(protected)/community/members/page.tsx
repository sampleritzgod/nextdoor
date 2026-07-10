import type { Metadata } from "next";

import { MemberManagement } from "@/features/communities/presentation";

export const metadata: Metadata = {
  title: "Community Members",
};

export default function CommunityMembersPage() {
  return <MemberManagement />;
}
