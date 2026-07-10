"use client";

import { useRouter } from "next/navigation";

import { useStartDirectChat } from "@/features/chat/application/hooks/use-chat";
import { APP_ROUTES } from "@/shared/constants";
import { toast } from "@/shared/components/organisms";

export function useStartNeighborChat() {
  const router = useRouter();
  const startChat = useStartDirectChat();

  function messageUser(userId: string, options?: { onSuccess?: () => void }) {
    startChat.mutate(userId, {
      onSuccess: (roomId) => {
        options?.onSuccess?.();
        router.push(`${APP_ROUTES.CHAT}?room=${roomId}`);
      },
      onError: (error) => {
        toast.error("Could not start chat", {
          description: error instanceof Error ? error.message : "Please try again.",
        });
      },
    });
  }

  return { messageUser, isStarting: startChat.isPending };
}
