import type { Metadata } from "next";

import { InvitePanel } from "@/features/communities/presentation";

export const metadata: Metadata = {
  title: "Invite Members",
};

export default function CommunityInvitesPage() {
  return <InvitePanel />;
}
