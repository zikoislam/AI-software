import { z } from "zod";

export const MfsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(["UNMATCHED", "MATCHED", "REFUNDED", "SUSPICIOUS"]).optional(),
  gateway: z.enum(["BKASH", "NAGAD"]).optional(),
  trxId: z.string().optional(),
  senderPhone: z.string().max(20).optional(),
  search: z.string().max(120).optional(),
});

export const ManualMatchSchema = z
  .object({
    transactionId: z.string().uuid("Invalid transactionId UUID format").optional(),
    mfsTransactionId: z.string().uuid("Invalid mfsTransactionId UUID format").optional(),
    orderId: z.string().uuid("Invalid orderId UUID format"),
  })
  .refine((data) => data.transactionId || data.mfsTransactionId, {
    message: "Either transactionId or mfsTransactionId is required",
  })
  .transform((data) => ({
    transactionId: (data.transactionId || data.mfsTransactionId)!,
    orderId: data.orderId,
  }));

