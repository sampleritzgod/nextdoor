import type { SupabaseClient } from "@supabase/supabase-js";

type DbRow = Record<string, unknown>;

export type ChatRoomSummary = {
  id: string;
  name: string;
  role: string;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  unread: boolean;
};

export type ChatMessage = {
  id: string;
  roomId: string;
  senderId: string;
  body: string;
  createdAt: string;
  isOwn: boolean;
};

export async function fetchChatRooms(supabase: SupabaseClient): Promise<ChatRoomSummary[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: memberships, error } = await supabase
    .from("chat_room_members")
    .select(
      "room_id, last_read_at, chat_rooms(id, name, last_message_preview, last_message_at, room_type, created_by)",
    )
    .eq("user_id", user.id)
    .is("left_at", null)
    .order("joined_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (memberships ?? []).map((row) => {
    const r = row as DbRow;
    const room = (r.chat_rooms as DbRow | null) ?? {};
    const lastReadAt = r.last_read_at ? new Date(r.last_read_at as string).getTime() : 0;
    const lastMessageAt = room.last_message_at
      ? new Date(room.last_message_at as string).getTime()
      : 0;

    return {
      id: room.id as string,
      name: (room.name as string) ?? "Neighbor Chat",
      role: room.room_type === "group" ? "Group" : "Resident",
      lastMessagePreview: (room.last_message_preview as string) ?? null,
      lastMessageAt: (room.last_message_at as string) ?? null,
      unread: lastMessageAt > lastReadAt,
    };
  });
}

export async function fetchRoomMessages(
  supabase: SupabaseClient,
  roomId: string,
): Promise<ChatMessage[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("messages")
    .select("id, room_id, sender_id, body, created_at")
    .eq("room_id", roomId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => {
    const r = row as DbRow;
    return {
      id: r.id as string,
      roomId: r.room_id as string,
      senderId: r.sender_id as string,
      body: (r.body as string) ?? "",
      createdAt: r.created_at as string,
      isOwn: r.sender_id === user.id,
    };
  });
}

export async function sendRoomMessage(supabase: SupabaseClient, roomId: string, body: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("messages")
    .insert({
      room_id: roomId,
      sender_id: user.id,
      body,
      message_type: "text",
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to send message");

  await supabase
    .from("chat_rooms")
    .update({
      last_message_at: new Date().toISOString(),
      last_message_preview: body.slice(0, 120),
      updated_at: new Date().toISOString(),
    })
    .eq("id", roomId);

  return { id: data.id as string };
}

export async function getOrCreateDirectChat(supabase: SupabaseClient, otherUserId: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase.rpc("get_or_create_direct_chat", {
    p_user_a: user.id,
    p_user_b: otherUserId,
  });

  if (error) throw new Error(error.message);
  return data as string;
}
