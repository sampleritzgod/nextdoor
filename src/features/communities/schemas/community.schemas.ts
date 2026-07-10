import { z } from "zod";

export const createCommunitySchema = z.object({
  name: z.string().trim().min(3, "Name must be at least 3 characters").max(100),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
  description: z.string().trim().max(1000).optional(),
  visibility: z.enum(["private", "public_discoverable"]),
  rules: z.string().trim().max(5000).optional(),
});

export const searchCommunitySchema = z.object({
  query: z.string().trim().optional(),
  pincode: z.string().regex(/^\d{6}$/).optional().or(z.literal("")),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  inviteCode: z.string().trim().optional(),
});

export const joinRequestSchema = z.object({
  communityId: z.string().uuid(),
  message: z.string().trim().max(500).optional(),
  pincode: z.string().regex(/^\d{6}$/).optional(),
  requestType: z.enum(["join", "switch"]).default("join"),
});

export const createInviteSchema = z.object({
  label: z.string().trim().max(100).optional(),
  maxUses: z.coerce.number().int().positive().optional(),
  expiresInDays: z.coerce.number().int().positive().max(90).optional(),
});

export const updateMemberRoleSchema = z.object({
  memberId: z.string().uuid(),
  role: z.enum(["admin", "moderator", "member"]),
});

export const communitySettingsSchema = z.object({
  allowMemberInvites: z.boolean(),
  requireAdminApproval: z.boolean(),
  allowMarketplace: z.boolean(),
  allowEvents: z.boolean(),
  allowPolls: z.boolean(),
  allowChat: z.boolean(),
  welcomeMessage: z.string().trim().max(500).optional(),
  rules: z.string().trim().max(5000).optional(),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(200),
  body: z.string().trim().min(10).max(5000),
  isPinned: z.boolean().default(false),
  expiresInDays: z.coerce.number().int().positive().max(365).optional(),
});

export type CreateCommunityInput = z.infer<typeof createCommunitySchema>;
export type SearchCommunityInput = z.infer<typeof searchCommunitySchema>;
export type JoinRequestInput = z.infer<typeof joinRequestSchema>;
export type CreateInviteInput = z.infer<typeof createInviteSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type CommunitySettingsInput = z.infer<typeof communitySettingsSchema>;
export type AnnouncementInput = z.infer<typeof announcementSchema>;
