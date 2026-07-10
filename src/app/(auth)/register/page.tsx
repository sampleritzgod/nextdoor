import type { Metadata } from "next";
import Link from "next/link";

import { RegisterForm } from "@/features/auth/presentation/components/register-form";
import { OAuthButtons } from "@/features/auth/presentation/components/oauth-buttons";
import { AuthDivider } from "@/features/auth/presentation/components/auth-divider";
import { AUTH_ROUTES } from "@/features/auth/domain/constants";
import { AuthCard } from "@/shared/components/layout/auth-card";

export const metadata: Metadata = {
  title: "Create account",
};

export default function RegisterPage() {
  return (
    <AuthCard
      title="Join your community"
      description="Create an account to connect with verified neighbors in your circle."
      footer={
        <>
          Already have an account?{" "}
          <Link href={AUTH_ROUTES.LOGIN} className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        <OAuthButtons />
        <AuthDivider label="or sign up with email" />
        <RegisterForm />
      </div>
    </AuthCard>
  );
}
