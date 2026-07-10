import type { SupabaseClient } from "@supabase/supabase-js";

type DbRow = Record<string, unknown>;

export type CommunityEvent = {
  id: string;
  title: string;
  description: string | null;
  organizerName: string;
  location: string | null;
  startsAt: string;
  endsAt: string | null;
  attendeeCount: number;
  category: string;
  viewerRsvpStatus: "going" | "maybe" | "not_going" | null;
};

function mapEvent(row: DbRow, rsvpStatus: CommunityEvent["viewerRsvpStatus"]): CommunityEvent {
  return {
    id: row.id as string,
    title: row.title as string,
    description: (row.description as string) ?? null,
    organizerName: (row.organizer_name as string) ?? "Organizer",
    location: (row.location as string) ?? null,
    startsAt: row.starts_at as string,
    endsAt: (row.ends_at as string) ?? null,
    attendeeCount: Number(row.attendee_count ?? 0),
    category: "Community",
    viewerRsvpStatus: rsvpStatus,
  };
}

export async function fetchCommunityEvents(
  supabase: SupabaseClient,
  communityId: string,
): Promise<CommunityEvent[]> {
  const { data, error } = await supabase
    .from("events")
    .select("id, title, description, location, starts_at, ends_at, attendee_count, organizer_id, profiles:organizer_id(display_name)")
    .eq("community_id", communityId)
    .in("status", ["published", "completed"])
    .order("starts_at", { ascending: true });

  if (error) throw new Error(error.message);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const eventIds = (data ?? []).map((row) => (row as DbRow).id as string);
  let rsvpMap = new Map<string, CommunityEvent["viewerRsvpStatus"]>();

  if (user && eventIds.length > 0) {
    const { data: rsvps } = await supabase
      .from("event_rsvps")
      .select("event_id, status")
      .eq("user_id", user.id)
      .in("event_id", eventIds);
    rsvpMap = new Map(
      (rsvps ?? []).map((r) => [
        (r as DbRow).event_id as string,
        (r as DbRow).status as CommunityEvent["viewerRsvpStatus"],
      ]),
    );
  }

  return (data ?? []).map((row) => {
    const r = row as DbRow;
    const profile = (r.profiles as DbRow | null) ?? null;
    return mapEvent(
      {
        ...r,
        organizer_name: profile?.display_name,
      },
      rsvpMap.get(r.id as string) ?? null,
    );
  });
}

export async function rsvpCommunityEvent(
  supabase: SupabaseClient,
  eventId: string,
  status: "going" | "not_going" = "going",
) {
  const { error } = await supabase.rpc("rsvp_event", {
    p_event_id: eventId,
    p_status: status,
  });
  if (error) throw new Error(error.message);
}

export async function createCommunityEvent(
  supabase: SupabaseClient,
  input: {
    communityId: string;
    title: string;
    description: string;
    location: string;
    startsAt: string;
    endsAt?: string;
    category?: string;
  },
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("events")
    .insert({
      community_id: input.communityId,
      organizer_id: user.id,
      title: input.title,
      description: input.description,
      location: input.location,
      starts_at: input.startsAt,
      ends_at: input.endsAt ?? null,
      status: "published",
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to create event");
  return { id: data.id as string };
}

export async function deleteCommunityEvent(supabase: SupabaseClient, eventId: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase
    .from("events")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", eventId)
    .eq("organizer_id", user.id);

  if (error) throw new Error(error.message);
}
