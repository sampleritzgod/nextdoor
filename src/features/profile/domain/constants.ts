export const PROFILE_ROUTES = {
  OWN: "/profile",
  SETTINGS: "/profile/settings",
  user: (userId: string) => `/profile/${userId}`,
} as const;

export const PROFILE_QUERY_KEYS = {
  OWN: "profile-own",
  VIEW: "profile-view",
  STATS: "profile-stats",
  BADGES: "profile-badges",
  ACTIVITY: "profile-activity",
} as const;

export const PROFILE_STORAGE_BUCKET = "profile-media" as const;

export const PROFILE_VISIBILITY_OPTIONS = [
  { value: "public", label: "Public", description: "Visible to all members" },
  {
    value: "community_only",
    label: "Community Only",
    description: "Only members of your community can view",
  },
  { value: "private", label: "Private", description: "Only you can view your full profile" },
] as const;

export type ProfileVisibility = (typeof PROFILE_VISIBILITY_OPTIONS)[number]["value"];

export const PROFILE_SETTINGS_TABS = [
  { id: "personal", label: "Personal" },
  { id: "privacy", label: "Privacy" },
  { id: "security", label: "Security" },
] as const;

export type ProfileSettingsTab = (typeof PROFILE_SETTINGS_TABS)[number]["id"];

export const PROFILE_COMPLETION_FIELDS = [
  "displayName",
  "avatarUrl",
  "coverUrl",
  "bio",
  "occupation",
  "phone",
  "email",
  "addressLine",
  "skills",
  "interests",
  "languages",
  "verification",
] as const;

export const DEFAULT_PRIVACY_SETTINGS = {
  show_phone: false,
  show_email: false,
  show_bio: true,
  show_occupation: true,
  show_company: true,
  show_website: true,
  show_social_links: true,
  show_skills: true,
  show_interests: true,
  show_languages: true,
  show_activity: true,
  show_badges: true,
  show_reputation: true,
  show_cover: true,
} as const;
