import type { Metadata } from "next";

import { ResetPasswordForm } from "@/features/auth/presentation/components/password-forms";
import { AuthCard } from "@/shared/components/layout/auth-card";

export const metadata: Metadata = {
  title: "Reset password",
};

export default function ResetPasswordPage() {
  return (
    <AuthCard
      title="Reset password"
      description="Choose a new password for your HomeCircle account."
    >
      <ResetPasswordForm />
    </AuthCard>
  );
}
