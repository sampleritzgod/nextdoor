import { redirect } from "next/navigation";

import { PROFILE_ROUTES } from "@/features/profile/domain/constants";

export default function SettingsPage() {
  redirect(PROFILE_ROUTES.SETTINGS);
}
