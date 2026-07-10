import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  EmergencyContact,
  MutualCommunity,
  ProfileActivityItem,
  ProfileBadge,
  ProfilePrivacySettings,
  ProfileStats,
  SocialLinks,
  UserProfile,
} from "@/features/profile/domain";
import { mergePrivacySettings } from "@/features/profile/domain";

type ProfileRow = Record<string, unknown>;

function mapSocialLinks(raw: unknown): SocialLinks {
  if (!raw || typeof raw !== "object") return {};
  const links = raw as Record<string, string>;
  return {
    twitter: links.twitter,
    linkedin: links.linkedin,
    instagram: links.instagram,
    facebook: links.facebook,
    github: links.github,
  };
}

function mapEmergencyContact(raw: unknown): EmergencyContact | null {
  if (!raw || typeof raw !== "object") return null;
  const contact = raw as Record<string, string>;
  if (!contact.name || !contact.phone) return null;
  return {
    name: contact.name,
    phone: contact.phone,
    relationship: contact.relationship,
  };
}

export function mapProfileFromRpc(data: ProfileRow): UserProfile {
  return {
    id: data.id as string,
    displayName: data.display_name as string,
    avatarUrl: (data.avatar_url as string) ?? null,
    coverUrl: (data.cover_url as string) ?? null,
    bio: (data.bio as string) ?? null,
    occupation: (data.occupation as string) ?? null,
    company: (data.company as string) ?? null,
    website: (data.website as string) ?? null,
    phone: (data.phone as string) ?? null,
    email: (data.email as string) ?? null,
    addressLine: (data.address_line as string) ?? null,
    unitNumber: (data.unit_number as string) ?? null,
    skills: Array.isArray(data.skills) ? (data.skills as string[]) : [],
    interests: Array.isArray(data.interests) ? (data.interests as string[]) : [],
    languages: Array.isArray(data.languages) ? (data.languages as string[]) : [],
    socialLinks: mapSocialLinks(data.social_links),
    emergencyContact: mapEmergencyContact(data.emergency_contact),
    isVerified: Boolean(data.is_verified),
    verificationStatus: data.verification_status as UserProfile["verificationStatus"],
    reputationScore: Number(data.reputation_score ?? 0),
    activityScore: Number(data.activity_score ?? 0),
    profileVisibility: data.profile_visibility as UserProfile["profileVisibility"],
    privacySettings: mergePrivacySettings(data.privacy_settings as Partial<ProfilePrivacySettings>),
    communityId: (data.community_id as string) ?? null,
    memberRole: (data.member_role as string) ?? null,
    joinedAt: (data.joined_at as string) ?? null,
    lastActiveAt: (data.last_active_at as string) ?? null,
    createdAt: data.created_at as string,
    isOwnerView: Boolean(data.is_owner_view),
    completionPercent:
      data.completion_percent != null ? Number(data.completion_percent) : null,
  };
}

export function mapProfileFromJson(data: ProfileRow): UserProfile {
  return {
    id: data.id as string,
    displayName: data.display_name as string,
    avatarUrl: (data.avatar_url as string) ?? null,
    coverUrl: (data.cover_url as string) ?? null,
    bio: (data.bio as string) ?? null,
    occupation: (data.occupation as string) ?? null,
    company: (data.company as string) ?? null,
    website: (data.website as string) ?? null,
    phone: (data.phone as string) ?? null,
    email: (data.email as string) ?? null,
    addressLine: (data.address_line as string) ?? null,
    unitNumber: (data.unit_number as string) ?? null,
    skills: Array.isArray(data.skills) ? (data.skills as string[]) : [],
    interests: Array.isArray(data.interests) ? (data.interests as string[]) : [],
    languages: Array.isArray(data.languages) ? (data.languages as string[]) : [],
    socialLinks: mapSocialLinks(data.social_links),
    emergencyContact: mapEmergencyContact(data.emergency_contact),
    isVerified: Boolean(data.is_verified),
    verificationStatus: data.verification_status as UserProfile["verificationStatus"],
    reputationScore: Number(data.reputation_score ?? 0),
    activityScore: Number(data.activity_score ?? 0),
    profileVisibility: data.profile_visibility as UserProfile["profileVisibility"],
    privacySettings: mergePrivacySettings(data.privacy_settings as Partial<ProfilePrivacySettings>),
    communityId: (data.community_id as string) ?? null,
    memberRole: (data.member_role as string) ?? null,
    joinedAt: (data.joined_at as string) ?? null,
    lastActiveAt: (data.last_active_at as string) ?? null,
    createdAt: data.created_at as string,
    isOwnerView: Boolean(data.is_owner_view),
    completionPercent:
      data.completion_percent != null ? Number(data.completion_percent) : null,
  };
}

export async function fetchProfileForViewer(
  supabase: SupabaseClient,
  userId: string,
): Promise<UserProfile | null> {
  const { data, error } = await supabase.rpc("get_profile_for_viewer", {
    p_user_id: userId,
  });

  if (error || !data) return null;
  return mapProfileFromJson(data as ProfileRow);
}

export async function fetchOwnProfile(
  supabase: SupabaseClient,
  userId: string,
): Promise<UserProfile | null> {
  return fetchProfileForViewer(supabase, userId);
}

export async function fetchProfileStats(
  supabase: SupabaseClient,
  userId: string,
): Promise<ProfileStats | null> {
  const { data, error } = await supabase.rpc("get_profile_stats", {
    p_user_id: userId,
  });

  if (error || !data) return null;

  const stats = data as Record<string, number>;
  return {
    postCount: stats.post_count ?? 0,
    listingCount: stats.listing_count ?? 0,
    eventCount: stats.event_count ?? 0,
    badgeCount: stats.badge_count ?? 0,
    reputationScore: stats.reputation_score ?? 0,
    activityScore: stats.activity_score ?? 0,
    completionPercent: stats.completion_percent ?? 0,
  };
}

export async function fetchProfileBadges(
  supabase: SupabaseClient,
  userId: string,
): Promise<ProfileBadge[]> {
  const { data, error } = await supabase
    .from("profile_badges")
    .select("*")
    .eq("user_id", userId)
    .order("earned_at", { ascending: false });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    userId: row.user_id,
    badgeKey: row.badge_key,
    label: row.label,
    description: row.description,
    icon: row.icon,
    tier: row.tier,
    earnedAt: row.earned_at,
  }));
}

export async function fetchRecentActivity(
  supabase: SupabaseClient,
  userId: string,
): Promise<ProfileActivityItem[]> {
  const [posts, listings, events] = await Promise.all([
    supabase
      .from("posts")
      .select("id, body, created_at")
      .eq("author_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("marketplace_items")
      .select("id, title, created_at")
      .eq("seller_id", userId)
      .order("created_at", { ascending: false })
      .limit(3),
    supabase
      .from("events")
      .select("id, title, created_at")
      .eq("organizer_id", userId)
      .order("created_at", { ascending: false })
      .limit(3),
  ]);

  const items: ProfileActivityItem[] = [];

  for (const post of posts.data ?? []) {
    items.push({
      id: post.id,
      type: "post",
      title: (post.body as string)?.slice(0, 80) || "Post",
      createdAt: post.created_at,
      href: `/feed?post=${post.id}`,
    });
  }

  for (const listing of listings.data ?? []) {
    items.push({
      id: listing.id,
      type: "listing",
      title: listing.title,
      createdAt: listing.created_at,
      href: `/marketplace/${listing.id}`,
    });
  }

  for (const event of events.data ?? []) {
    items.push({
      id: event.id,
      type: "event",
      title: event.title,
      createdAt: event.created_at,
      href: `/events/${event.id}`,
    });
  }

  return items
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 8);
}

export async function fetchMutualCommunity(
  supabase: SupabaseClient,
  userId: string,
  viewerCommunityId: string | null,
): Promise<MutualCommunity | null> {
  if (!viewerCommunityId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("community_id")
    .eq("id", userId)
    .maybeSingle();

  if (!profile?.community_id || profile.community_id !== viewerCommunityId) {
    return null;
  }

  const { data: community } = await supabase
    .from("communities")
    .select("id, name, city, state")
    .eq("id", viewerCommunityId)
    .maybeSingle();

  if (!community) return null;

  return {
    id: community.id,
    name: community.name,
    city: community.city,
    state: community.state,
  };
}

export async function updatePersonalInfo(
  supabase: SupabaseClient,
  userId: string,
  input: {
    displayName: string;
    bio?: string;
    occupation?: string;
    company?: string;
    website?: string;
    phone?: string;
    addressLine?: string;
    unitNumber?: string;
    skills: string[];
    interests: string[];
    languages: string[];
    socialLinks: SocialLinks;
    emergencyContact?: EmergencyContact | null;
  },
) {
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: input.displayName,
      bio: input.bio || null,
      occupation: input.occupation || null,
      company: input.company || null,
      website: input.website || null,
      phone: input.phone || null,
      address_line: input.addressLine || null,
      unit_number: input.unitNumber || null,
      skills: input.skills,
      interests: input.interests,
      languages: input.languages,
      social_links: input.socialLinks,
      emergency_contact: input.emergencyContact,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  return error ? { error: error.message } : { success: true };
}

export async function updatePrivacySettings(
  supabase: SupabaseClient,
  userId: string,
  input: {
    profileVisibility: UserProfile["profileVisibility"];
    privacySettings: ProfilePrivacySettings;
  },
) {
  const { error } = await supabase
    .from("profiles")
    .update({
      profile_visibility: input.profileVisibility,
      privacy_settings: input.privacySettings,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  return error ? { error: error.message } : { success: true };
}

export async function updateProfileImageUrl(
  supabase: SupabaseClient,
  userId: string,
  field: "avatar_url" | "cover_url",
  url: string,
) {
  const { error } = await supabase
    .from("profiles")
    .update({ [field]: url, updated_at: new Date().toISOString() })
    .eq("id", userId);

  return error ? { error: error.message } : { success: true };
}

export async function requestProfileVerification(supabase: SupabaseClient) {
  const { error } = await supabase.rpc("request_profile_verification");
  return error ? { error: error.message } : { success: true };
}

export async function touchLastActive(supabase: SupabaseClient) {
  await supabase.rpc("touch_last_active");
}
