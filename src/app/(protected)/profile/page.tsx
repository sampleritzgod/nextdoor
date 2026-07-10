import type { Metadata } from "next";

import { ProfileView } from "@/features/profile/presentation";

export const metadata: Metadata = {
  title: "Profile",
  description: "Your community profile",
};

export default function ProfilePage() {
  return <ProfileView />;
}
