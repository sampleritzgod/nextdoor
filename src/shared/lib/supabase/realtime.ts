import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { QueryClient } from "@tanstack/react-query";

type SubscribeTableParams = {
  supabase: SupabaseClient;
  channelName: string;
  table: string;
  filter?: string;
  queryClient: QueryClient;
  queryKey: readonly unknown[];
  event?: "*" | "INSERT" | "UPDATE" | "DELETE";
};

/** Subscribe to postgres_changes and invalidate a TanStack Query key. Returns cleanup. */
export function subscribeTableInvalidation({
  supabase,
  channelName,
  table,
  filter,
  queryClient,
  queryKey,
  event = "*",
}: SubscribeTableParams): () => void {
  const channel: RealtimeChannel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event,
        schema: "public",
        table,
        ...(filter ? { filter } : {}),
      },
      () => {
        void queryClient.invalidateQueries({ queryKey: [...queryKey] });
      },
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
