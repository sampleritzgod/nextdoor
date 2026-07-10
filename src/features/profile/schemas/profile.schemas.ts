import { z } from "zod";

const urlSchema = z
  .string()
  .trim()
  .url("Enter a valid URL")
  .max(500)
  .optional()
  .or(z.literal(""));

const tagArraySchema = z.array(z.string().trim().min(1).max(50)).max(20);

export const socialLinksSchema = z.object({
  twitter: urlSchema,
  linkedin: urlSchema,
  instagram: urlSchema,
  facebook: urlSchema,
  github: urlSchema,
});

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(10).max(20),
  relationship: z.string().trim().max(50).optional(),
});

export const personalInfoSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  bio: z.string().trim().max(1000).optional().or(z.literal("")),
  occupation: z.string().trim().max(120).optional().or(z.literal("")),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  website: urlSchema,
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  addressLine: z.string().trim().max(200).optional().or(z.literal("")),
  unitNumber: z.string().trim().max(50).optional().or(z.literal("")),
  skills: tagArraySchema,
  interests: tagArraySchema,
  languages: tagArraySchema,
  socialLinks: socialLinksSchema,
  emergencyContact: emergencyContactSchema.optional().nullable(),
});

export const privacySettingsSchema = z.object({
  profileVisibility: z.enum(["public", "community_only", "private"]),
  show_phone: z.boolean(),
  show_email: z.boolean(),
  show_bio: z.boolean(),
  show_occupation: z.boolean(),
  show_company: z.boolean(),
  show_website: z.boolean(),
  show_social_links: z.boolean(),
  show_skills: z.boolean(),
  show_interests: z.boolean(),
  show_languages: z.boolean(),
  show_activity: z.boolean(),
  show_badges: z.boolean(),
  show_reputation: z.boolean(),
  show_cover: z.boolean(),
});

export const notificationPreferencesSchema = z.object({
  emailDigest: z.boolean(),
  postReplies: z.boolean(),
  marketplaceMessages: z.boolean(),
  eventReminders: z.boolean(),
  communityAnnouncements: z.boolean(),
  safetyAlerts: z.boolean(),
});

export const appearancePreferencesSchema = z.object({
  compactProfile: z.boolean(),
  showActivityFeed: z.boolean(),
});

export type PersonalInfoInput = z.infer<typeof personalInfoSchema>;
export type PrivacySettingsInput = z.infer<typeof privacySettingsSchema>;
export type NotificationPreferencesInput = z.infer<typeof notificationPreferencesSchema>;
export type AppearancePreferencesInput = z.infer<typeof appearancePreferencesSchema>;
