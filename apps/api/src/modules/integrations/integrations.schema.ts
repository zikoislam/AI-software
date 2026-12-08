/**
 * integrations.schema.ts — Validation schemas for Social Channel Integrations
 */

import { z } from "zod";

export const ChannelPlatformSchema = z.enum(["FACEBOOK", "WHATSAPP", "INSTAGRAM"]);

export const ConnectChannelSchema = z.object({
  platform: ChannelPlatformSchema,
  platformPageId: z.string().min(3).max(100).trim(),
  pageAccessToken: z.string().min(10).trim(),
  webhookVerifyToken: z.string().max(255).trim().optional(),
  label: z.string().max(100).trim().optional(),
  validateToken: z.boolean().optional().default(false),
});

export type ConnectChannelInput = z.infer<typeof ConnectChannelSchema>;

export const ToggleChannelSchema = z.object({
  isActive: z.boolean({ required_error: "isActive must be a boolean" }),
});

export const UpdateChannelSchema = z.object({
  webhookVerifyToken: z.string().min(4).max(255).trim().optional(),
  isActive: z.boolean().optional(),
});

export const RotateChannelTokenSchema = z.object({
  pageAccessToken: z.string().min(10).trim(),
  validateToken: z.boolean().optional().default(true),
});

export const ValidateChannelTokenSchema = z.object({
  // Optional override token for test-before-save flows; if omitted uses stored token
  pageAccessToken: z.string().min(10).trim().optional(),
});

export const ListChannelsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  platform: ChannelPlatformSchema.optional(),
  isActive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  search: z.string().trim().max(100).optional(),
});

export const AuditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});


