import { redirect } from "next/navigation";

import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";

export default function DashboardPage() {
  redirect(COMMUNITY_ROUTES.DASHBOARD);
}
