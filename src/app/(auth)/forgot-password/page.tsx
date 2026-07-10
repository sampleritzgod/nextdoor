import type { Metadata } from "next";
import Link from "next/link";

import { ForgotPasswordForm } from "@/features/auth/presentation/components/password-forms";
import { AUTH_ROUTES } from "@/features/auth/domain/constants";
import { AuthCard } from "@/shared/components/layout/auth-card";

export const metadata: Metadata = {
  title: "Forgot password",
};

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot password?"
      description="Enter your email and we'll send you a secure link to reset your password."
      footer={
        <Link href={AUTH_ROUTES.LOGIN} className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
