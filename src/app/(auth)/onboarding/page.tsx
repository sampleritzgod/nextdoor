import type { Metadata } from "next";

import { OnboardingChooser } from "@/features/auth/presentation/components/onboarding-chooser";
import { AuthCard } from "@/shared/components/layout/auth-card";

export const metadata: Metadata = {
  title: "Welcome to HomeCircle",
};

export default function OnboardingPage() {
  return (
    <AuthCard
      title="Welcome!"
      description="Join your local community to connect with neighbors, or skip and explore the app first."
    >
      <OnboardingChooser />
    </AuthCard>
  );
}
