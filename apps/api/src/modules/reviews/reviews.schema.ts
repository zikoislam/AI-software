import { z } from "zod";

export const SubmitReviewSchema = z.object({
  orderId: z.string().uuid("Valid Order UUID required"),
  productId: z.string().uuid().optional(),
  customerName: z.string().min(1, "Customer name required").max(255),
  customerPhone: z.string().max(30).optional(),
  rating: z.coerce.number().int().min(1, "Rating must be at least 1").max(5, "Rating cannot exceed 5"),
  reviewText: z.string().max(3000).optional(),
  channel: z.enum(["WHATSAPP", "MESSENGER", "WEB"]).default("WHATSAPP"),
});

export const ModerateReviewSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "FLAGGED"]),
});

export const UpdateReviewSettingsSchema = z.object({
  isAutoRequestEnabled: z.boolean().default(true),
  requestDelayMinutes: z.coerce.number().int().min(0).max(1440).default(30),
  autoApproveRatingsGte: z.coerce.number().int().min(1).max(5).default(4),
  reviewPromptTemplate: z.string().max(2000).optional(),
  thankYouMessage: z.string().max(1000).optional(),
});

export const TriggerReviewRequestSchema = z.object({
  channel: z.enum(["WHATSAPP", "MESSENGER"]).default("WHATSAPP"),
});
