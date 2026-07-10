"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MessageSquare, Send } from "lucide-react";

import { useChatMessages, useChatRooms } from "@/features/chat/application/hooks/use-chat";
import { useHasCommunity } from "@/features/communities/application/hooks/use-has-community";
import { CommunityEmptyState } from "@/features/communities/presentation/components/community-empty-state";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { APP_ROUTES } from "@/shared/constants";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/shared/lib/utils";

function initials(name: string) {
  return name.slice(0, 2).toUpperCase();
}

export function ChatPageClient() {
  const searchParams = useSearchParams();
  const roomFromQuery = searchParams.get("room");
  const { hasCommunity, isLoading: communityLoading } = useHasCommunity();
  const { rooms, isLoading, formatTime } = useChatRooms();
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const activeRoomId = roomFromQuery ?? selectedRoomId ?? rooms[0]?.id ?? null;
  const { messages, sendMessage } = useChatMessages(activeRoomId);

  const activeRoom = rooms.find((room) => room.id === activeRoomId) ?? null;

  const handleSend = () => {
    if (!text.trim() || !activeRoomId) return;
    sendMessage.mutate(text.trim(), { onSuccess: () => setText("") });
  };

  if (communityLoading) {
    return (
      <AppPageLayout mainWidth="full">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </AppPageLayout>
    );
  }

  if (!hasCommunity) {
    return (
      <AppPageLayout mainWidth="full">
        <CommunityEmptyState description="Join or create one to message neighbors." />
      </AppPageLayout>
    );
  }

  return (
    <AppPageLayout mainWidth="full">
      <div className="flex h-[calc(100vh-160px)] min-h-[640px] flex-col space-y-6">
        <AppPageHeader
          title="Secure Neighbor Messaging"
          description="Coordinate handovers, ask questions, and chat privately with verified residents"
        />

        <div className="grid min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="border-b border-border lg:border-b-0 lg:border-r">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-sm font-bold text-foreground">Conversations</h2>
            </div>
            <div className="max-h-full overflow-y-auto p-2">
              {isLoading ? (
                <p className="p-4 text-sm text-muted-foreground">Loading chats...</p>
              ) : rooms.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">No conversations yet. Message a neighbor from the directory.</p>
              ) : (
                rooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedRoomId(room.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors",
                      activeRoomId === room.id ? "bg-muted" : "hover:bg-muted",
                    )}
                  >
                    <Avatar className="size-10 border border-border">
                      <AvatarFallback className="text-xs font-bold text-primary">
                        {initials(room.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{room.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{room.lastMessagePreview ?? "No messages yet"}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="flex min-h-0 flex-col">
            {!activeRoom ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
                <MessageSquare className="size-12 text-muted-foreground" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">No conversation selected</p>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    Start a chat from the directory. Messages sync in real time once a conversation exists.
                  </p>
                </div>
                <Link href={APP_ROUTES.DIRECTORY}>
                  <Button size="sm" className="rounded-lg font-semibold">
                    Browse directory
                  </Button>
                </Link>
              </div>
            ) : (
              <>
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div className="flex items-center gap-3">
                <Avatar className="size-10 border border-border">
                  <AvatarFallback className="text-xs font-bold text-primary">
                    {initials(activeRoom.name)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-bold text-foreground">{activeRoom.name}</p>
                  <p className="text-xs text-muted-foreground">{activeRoom.role}</p>
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto bg-muted p-6">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "max-w-[70%] rounded-2xl px-4 py-3 text-sm",
                    message.isOwn
                      ? "ml-auto bg-primary text-primary-foreground"
                      : "bg-card text-foreground",
                  )}
                >
                  <p>{message.body}</p>
                  <p className={cn("mt-1 text-[10px]", message.isOwn ? "text-primary-foreground/80" : "text-muted-foreground")}>
                    {formatTime(message.createdAt)}
                  </p>
                </div>
              ))}
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
                  <p className="text-sm font-medium">No messages yet. Say hello.</p>
                </div>
              ) : null}
            </div>

            <div className="border-t border-border p-4">
              <div className="flex items-center gap-2">
                <Input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  placeholder="Type a message..."
                  className="h-11 flex-1 rounded-xl border-border bg-card"
                />
                <Button
                  className="h-11 rounded-xl px-4"
                  onClick={handleSend}
                  aria-label="Send message"
                  disabled={sendMessage.isPending || !text.trim()}
                >
                  <Send className="size-4" />
                </Button>
              </div>
            </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AppPageLayout>
  );
}
