import type { Metadata } from "next";
import Link from "next/link";

import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { AuthCard } from "@/shared/components/layout/auth-card";
import { Button } from "@/shared/components/atoms";

export const metadata: Metadata = {
  title: "Pending Approval",
};

export default function OnboardingPendingPage() {
  return (
    <AuthCard
      title="Request submitted"
      description="Your join request is pending admin approval. You'll get full access once a community admin reviews it."
    >
      <div className="space-y-6 text-center sm:text-left">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-amber-500/10 text-3xl sm:mx-0">
          ⏳
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          While you wait, you can browse other communities or review your account settings.
          We&apos;ll notify you as soon as you&apos;re approved.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href={COMMUNITY_ROUTES.SEARCH} className="sm:flex-1">
            <Button variant="outline" className="h-11 w-full rounded-xl border-border font-semibold">
              Search communities
            </Button>
          </Link>
          <Link href="/settings" className="sm:flex-1">
            <Button className="h-11 w-full rounded-xl font-semibold">Account settings</Button>
          </Link>
        </div>
      </div>
    </AuthCard>
  );
}
