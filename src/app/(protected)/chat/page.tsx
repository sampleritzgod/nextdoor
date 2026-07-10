import { Suspense } from "react";
import type { Metadata } from "next";

import { ChatPageClient } from "@/features/chat/presentation/components/chat-page-client";
import { ContentLoading } from "@/shared/components/organisms";

export const metadata: Metadata = {
  title: "Chat",
};

export default function ChatPage() {
  return (
    <Suspense fallback={<ContentLoading />}>
      <ChatPageClient />
    </Suspense>
  );
}
