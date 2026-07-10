import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthTabs } from "@/features/auth/presentation/components/auth-tabs";
import { AUTH_ROUTES } from "@/features/auth/domain/constants";
import { AuthCard } from "@/shared/components/layout/auth-card";
import { PageLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to your community workspace and pick up where you left off."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href={AUTH_ROUTES.REGISTER} className="font-semibold text-primary hover:underline">
            Sign up
          </Link>
        </>
      }
    >
      <Suspense fallback={<PageLoading />}>
        <AuthTabs />
      </Suspense>
    </AuthCard>
  );
}
