import type { SupabaseClient } from "@supabase/supabase-js";

type DbRow = Record<string, unknown>;

export type CommunityJob = {
  id: string;
  title: string;
  description: string;
  compensationText: string | null;
  jobType: string;
  posterName: string;
  posterId: string;
  locationNotes: string | null;
  createdAt: string;
};

export async function fetchCommunityJobs(
  supabase: SupabaseClient,
  params: { communityId: string; search?: string; category?: string },
): Promise<CommunityJob[]> {
  let query = supabase
    .from("jobs")
    .select(
      "id, title, description, compensation_text, job_type, location_notes, created_at, poster_id, profiles:poster_id(display_name)",
    )
    .eq("community_id", params.communityId)
    .eq("status", "open")
    .order("created_at", { ascending: false });

  if (params.search?.trim()) {
    query = query.ilike("title", `%${params.search.trim()}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (data ?? [])
    .map((row) => {
      const r = row as DbRow;
      const profile = (r.profiles as DbRow | null) ?? null;
      return {
        id: r.id as string,
        title: r.title as string,
        description: r.description as string,
        compensationText: (r.compensation_text as string) ?? null,
        jobType: r.job_type as string,
        posterName: (profile?.display_name as string) ?? "Neighbor",
        posterId: r.poster_id as string,
        locationNotes: (r.location_notes as string) ?? null,
        createdAt: r.created_at as string,
      };
    })
    .filter((job) => {
      if (!params.category || params.category === "All") return true;
      return job.jobType.toLowerCase().includes(params.category.toLowerCase());
    });
}

export async function createCommunityJob(
  supabase: SupabaseClient,
  input: {
    communityId: string;
    title: string;
    description: string;
    compensationText?: string;
    jobType?: string;
    locationNotes?: string;
  },
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("jobs")
    .insert({
      community_id: input.communityId,
      poster_id: user.id,
      title: input.title,
      description: input.description,
      compensation_text: input.compensationText ?? null,
      job_type: input.jobType ?? "gig",
      location_notes: input.locationNotes ?? null,
      status: "open",
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to create job");
  return { id: data.id as string };
}
