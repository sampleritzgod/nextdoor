import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  Community,
  CommunityAnnouncement,
  CommunityDashboardStats,
  CommunityInvite,
  CommunityMember,
  CommunityRequest,
  CommunitySettings,
} from "@/features/communities/domain";
import { mapDbCommunityRole } from "@/features/communities/domain/constants";
import type {
  AnnouncementInput,
  CreateCommunityInput,
  CreateInviteInput,
  SearchCommunityInput,
} from "@/features/communities/schemas";

type DbRow = Record<string, unknown>;

function mapCommunity(row: Record<string, unknown>): Community {
  return {
    id: row.id as string,
    name: row.name as string,
    slug: row.slug as string,
    description: (row.description as string) ?? null,
    city: row.city as string,
    state: row.state as string,
    pincode: row.pincode as string,
    latitude: row.latitude != null ? Number(row.latitude) : null,
    longitude: row.longitude != null ? Number(row.longitude) : null,
    memberCount: row.member_count as number,
    visibility: row.visibility as Community["visibility"],
    isVerified: row.is_verified as boolean,
    isActive: row.is_active as boolean,
    inviteCode: row.invite_code as string,
    rules: (row.rules as string) ?? null,
    ownerId: (row.owner_id as string) ?? null,
    requiresPinVerification: row.requires_pin_verification as boolean,
    requiresGeoVerification: row.requires_geo_verification as boolean,
  };
}

export async function fetchCommunity(
  supabase: SupabaseClient,
  communityId: string,
): Promise<Community | null> {
  const { data, error } = await supabase
    .from("communities")
    .select("*")
    .eq("id", communityId)
    .maybeSingle();

  if (error || !data) return null;
  return mapCommunity(data);
}

export async function searchCommunities(
  supabase: SupabaseClient,
  params: SearchCommunityInput,
): Promise<Community[]> {
  const { data, error } = await supabase.rpc("search_communities", {
    p_query: params.query || null,
    p_pincode: params.pincode || null,
    p_city: params.city || null,
    p_state: params.state || null,
    p_invite_code: params.inviteCode || null,
    p_limit: 20,
  });

  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapCommunity);
}

export async function createCommunity(
  supabase: SupabaseClient,
  input: CreateCommunityInput,
): Promise<{ communityId?: string; error?: string }> {
  const { data, error } = await supabase.rpc("create_community", {
    p_name: input.name,
    p_city: input.city,
    p_state: input.state,
    p_pincode: input.pincode,
    p_description: input.description ?? null,
    p_visibility: input.visibility,
    p_rules: input.rules ?? null,
  });

  if (error) return { error: error.message };
  return { communityId: data as string };
}

export async function requestJoinCommunity(
  supabase: SupabaseClient,
  communityId: string,
  message?: string,
  pincode?: string,
  requestType: "join" | "switch" = "join",
) {
  const { data, error } = await supabase.rpc("request_join_community", {
    p_community_id: communityId,
    p_message: message ?? null,
    p_pincode: pincode ?? null,
    p_request_type: requestType,
  });

  if (error) return { error: error.message };
  return { requestId: data as string };
}

export async function approveJoinRequest(supabase: SupabaseClient, requestId: string) {
  const { error } = await supabase.rpc("approve_community_request", {
    p_request_id: requestId,
    p_role: "member",
  });
  return error ? { error: error.message } : { success: true };
}

export async function rejectJoinRequest(
  supabase: SupabaseClient,
  requestId: string,
  notes?: string,
) {
  const { error } = await supabase.rpc("reject_community_request", {
    p_request_id: requestId,
    p_notes: notes ?? null,
  });
  return error ? { error: error.message } : { success: true };
}

export async function leaveCommunity(supabase: SupabaseClient) {
  const { error } = await supabase.rpc("leave_community");
  return error ? { error: error.message } : { success: true };
}

export async function fetchPendingRequests(
  supabase: SupabaseClient,
  communityId: string,
): Promise<CommunityRequest[]> {
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "list_pending_community_requests",
    { p_community_id: communityId },
  );

  if (!rpcError && rpcData) {
    return (rpcData as DbRow[]).map(mapPendingRequestRow);
  }

  // Fallback when RPC not deployed yet — avoid profiles embed (blocked by RLS).
  const { data, error } = await supabase
    .from("community_requests")
    .select("id, community_id, user_id, request_type, status, message, created_at")
    .eq("community_id", communityId)
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  if (error || !data) return [];

  return data.map((row) =>
    mapPendingRequestRow({
      ...row,
      display_name: "Neighbor",
      avatar_url: null,
    }),
  );
}

function mapPendingRequestRow(row: DbRow): CommunityRequest {
  return {
    id: row.id as string,
    communityId: row.community_id as string,
    userId: row.user_id as string,
    displayName: (row.display_name as string) ?? "Neighbor",
    avatarUrl: (row.avatar_url as string) ?? null,
    requestType: row.request_type as CommunityRequest["requestType"],
    status: row.status as CommunityRequest["status"],
    message: (row.message as string) ?? null,
    createdAt: row.created_at as string,
  };
}

export async function fetchCommunityMembers(
  supabase: SupabaseClient,
  communityId: string,
): Promise<CommunityMember[]> {
  const { data, error } = await supabase
    .from("community_members")
    .select("id, community_id, user_id, role, status, joined_at, profiles(display_name, avatar_url)")
    .eq("community_id", communityId)
    .eq("status", "active")
    .order("joined_at", { ascending: true });

  if (error || !data) return [];

  return data.map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      communityId: row.community_id,
      userId: row.user_id,
      displayName: profile?.display_name ?? "Unknown",
      avatarUrl: profile?.avatar_url ?? null,
      role: mapDbCommunityRole(row.role),
      status: row.status,
      joinedAt: row.joined_at,
    };
  });
}

export async function fetchDashboardStats(
  supabase: SupabaseClient,
  communityId: string,
): Promise<CommunityDashboardStats | null> {
  const { data, error } = await supabase.rpc("get_community_dashboard_stats", {
    p_community_id: communityId,
  });

  if (error || !data) return null;

  const stats = data as Record<string, number>;
  return {
    memberCount: stats.member_count ?? 0,
    pendingRequests: stats.pending_requests ?? 0,
    postsThisWeek: stats.posts_this_week ?? 0,
    activeListings: stats.active_listings ?? 0,
    upcomingEvents: stats.upcoming_events ?? 0,
  };
}

export async function createCommunityInvite(
  supabase: SupabaseClient,
  communityId: string,
  input: CreateInviteInput,
): Promise<{ invite?: CommunityInvite; error?: string }> {
  const inviteCode = crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
  const expiresAt = input.expiresInDays
    ? new Date(Date.now() + input.expiresInDays * 86400000).toISOString()
    : null;

  const { data, error } = await supabase
    .from("community_invites")
    .insert({
      community_id: communityId,
      created_by: (await supabase.auth.getUser()).data.user?.id,
      invite_code: inviteCode,
      invite_type: "link",
      label: input.label ?? null,
      max_uses: input.maxUses ?? null,
      expires_at: expiresAt,
    })
    .select()
    .single();

  if (error) return { error: error.message };

  return {
    invite: {
      id: data.id,
      communityId: data.community_id,
      inviteCode: data.invite_code,
      inviteType: data.invite_type,
      label: data.label,
      maxUses: data.max_uses,
      useCount: data.use_count,
      expiresAt: data.expires_at,
      isActive: data.is_active,
      createdAt: data.created_at,
    },
  };
}

export async function fetchCommunityInvites(
  supabase: SupabaseClient,
  communityId: string,
): Promise<CommunityInvite[]> {
  const { data, error } = await supabase
    .from("community_invites")
    .select("*")
    .eq("community_id", communityId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    communityId: row.community_id,
    inviteCode: row.invite_code,
    inviteType: row.invite_type,
    label: row.label,
    maxUses: row.max_uses,
    useCount: row.use_count,
    expiresAt: row.expires_at,
    isActive: row.is_active,
    createdAt: row.created_at,
  }));
}

export async function fetchAnnouncements(
  supabase: SupabaseClient,
  communityId: string,
): Promise<CommunityAnnouncement[]> {
  const { data, error } = await supabase
    .from("community_announcements")
    .select("*")
    .eq("community_id", communityId)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(10);

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    communityId: row.community_id,
    authorId: row.author_id,
    title: row.title,
    body: row.body,
    isPinned: row.is_pinned,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  }));
}

export async function createAnnouncement(
  supabase: SupabaseClient,
  communityId: string,
  input: AnnouncementInput,
) {
  const expiresAt = input.expiresInDays
    ? new Date(Date.now() + input.expiresInDays * 86400000).toISOString()
    : null;

  const { error } = await supabase.from("community_announcements").insert({
    community_id: communityId,
    author_id: (await supabase.auth.getUser()).data.user?.id,
    title: input.title,
    body: input.body,
    is_pinned: input.isPinned,
    expires_at: expiresAt,
  });

  return error ? { error: error.message } : { success: true };
}

export async function fetchCommunitySettings(
  supabase: SupabaseClient,
  communityId: string,
): Promise<CommunitySettings | null> {
  const { data, error } = await supabase
    .from("community_settings")
    .select("*")
    .eq("community_id", communityId)
    .maybeSingle();

  if (error || !data) return null;

  return {
    communityId: data.community_id,
    allowMemberInvites: data.allow_member_invites,
    requireAdminApproval: data.require_admin_approval,
    allowMarketplace: data.allow_marketplace,
    allowEvents: data.allow_events,
    allowPolls: data.allow_polls,
    allowChat: data.allow_chat,
    maxMembers: data.max_members,
    welcomeMessage: data.welcome_message,
  };
}

export async function updateMemberRole(
  supabase: SupabaseClient,
  memberId: string,
  role: "admin" | "moderator" | "member",
) {
  const { error } = await supabase
    .from("community_members")
    .update({ role })
    .eq("id", memberId);

  return error ? { error: error.message } : { success: true };
}

export async function removeMember(supabase: SupabaseClient, memberId: string) {
  const { error } = await supabase
    .from("community_members")
    .update({ status: "suspended" })
    .eq("id", memberId);

  return error ? { error: error.message } : { success: true };
}
