import type { Metadata } from "next";

import { CreateCommunityForm } from "@/features/communities/presentation";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";

export const metadata: Metadata = {
  title: "Create Community",
};

export default function CreateCommunityPage() {
  return (
    <AppPageLayout mainWidth="wide">
      <div className="mx-auto w-full max-w-3xl space-y-8">
        <AppPageHeader
          title="Create a community"
          description="Start a private circle for your society or colony. You become the owner and can invite neighbors."
        />
        <div className="rounded-xl border border-border bg-card p-6 shadow-elevation-1 sm:p-8">
          <CreateCommunityForm />
        </div>
      </div>
    </AppPageLayout>
  );
}
