import { z } from "zod";

export const FeedQuerySchema = z.object({
  excludeOutOfStock: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1"),
  category: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(5000).default(1000),
  token: z.string().optional(),
});

export const SaveFeedSettingsSchema = z.object({
  storeWebsiteUrl: z.string().url("Must be a valid URL").optional().nullable(),
  defaultBrand: z.string().max(100).optional().nullable(),
  regenerateToken: z.boolean().optional(),
});

export type FeedQueryInput = z.infer<typeof FeedQuerySchema>;
export type SaveFeedSettingsInput = z.infer<typeof SaveFeedSettingsSchema>;
