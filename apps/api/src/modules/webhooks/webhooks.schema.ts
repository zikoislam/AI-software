import { z } from "zod";

export const MetaWebhookQuerySchema = z.object({
  "hub.mode": z.string(),
  "hub.verify_token": z.string(),
  "hub.challenge": z.string(),
});

export const MfsSmsWebhookSchema = z.object({
  sender: z.string().min(3),
  message: z.string().min(5),
  receivedAt: z.string().datetime().optional(),
  // Optional tenant attribution (required for safe reconciliation when SMS source is tenant-scoped)
  tenantId: z.string().uuid().optional(),
  gatewayHint: z.enum(["BKASH", "NAGAD"]).optional(),
});

export const CourierWebhookSchema = z.object({
  consignmentId: z.string().optional(),
  trackingCode: z.string().optional(),
  status: z.string(),
  remittanceStatus: z.string().optional(),
  remittedAmount: z.number().optional(),
  rtoReason: z.string().optional(),
});

