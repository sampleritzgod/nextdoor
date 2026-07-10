import type { Metadata } from "next";
import { Suspense } from "react";

import { VerifyEmailBanner } from "@/features/auth/presentation/components/verify-email-banner";
import { AuthCard } from "@/shared/components/layout/auth-card";
import { PageLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Verify email",
};

export default function VerifyEmailPage() {
  return (
    <AuthCard
      title="Verify your email"
      description="One more step to activate your account and join your community."
    >
      <Suspense fallback={<PageLoading />}>
        <VerifyEmailBanner />
      </Suspense>
    </AuthCard>
  );
}
