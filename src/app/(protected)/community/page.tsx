import type { Metadata } from "next";

import { CommunityDashboard } from "@/features/communities/presentation";

export const metadata: Metadata = {
  title: "Community Dashboard",
  description: "Manage your community",
};

export default function CommunityDashboardPage() {
  return <CommunityDashboard />;
}
