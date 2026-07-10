import type { SupabaseClient } from "@supabase/supabase-js";

type DbRow = Record<string, unknown>;

export type DirectoryMember = {
  id: string;
  displayName: string;
  role: string;
  location: string | null;
  tags: string[];
  verified: boolean;
};

export async function fetchDirectoryMembers(
  supabase: SupabaseClient,
  params: { communityId: string; search?: string; roleFilter?: string },
): Promise<DirectoryMember[]> {
  let query = supabase
    .from("profiles")
    .select("id, display_name, unit_number, address_line, is_verified, skills, interests, community_members(role, status)")
    .eq("community_id", params.communityId)
    .order("display_name", { ascending: true });

  if (params.search?.trim()) {
    query = query.ilike("display_name", `%${params.search.trim()}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (data ?? []).flatMap((row) => {
      const r = row as DbRow;
      const membership = Array.isArray(r.community_members)
        ? (r.community_members[0] as DbRow | undefined)
        : (r.community_members as DbRow | undefined);
      if (membership?.status !== "active") return [];
      const skills = Array.isArray(r.skills) ? (r.skills as string[]) : [];
      const interests = Array.isArray(r.interests) ? (r.interests as string[]) : [];
      const role = (membership?.role as string) ?? "resident";
      const member: DirectoryMember = {
        id: r.id as string,
        displayName: r.display_name as string,
        role,
        location: (r.unit_number as string) ?? (r.address_line as string) ?? null,
        tags: [...skills, ...interests].slice(0, 4),
        verified: Boolean(r.is_verified),
      };
      return [member];
    })
    .filter((member) => {
      if (!params.roleFilter || params.roleFilter === "All") return true;
      return member.role.toLowerCase().includes(params.roleFilter.toLowerCase());
    });
}
