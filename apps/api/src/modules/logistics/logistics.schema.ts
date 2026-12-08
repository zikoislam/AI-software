import { z } from "zod";

export const DispatchOrderSchema = z.object({
  orderId: z.string().uuid("Invalid orderId UUID format"),
  courierName: z.enum(["STEADFAST", "PATHAO", "REDX"]),
  weightKg: z.number().positive().default(0.5),
  specialInstruction: z.string().optional(),
});

export const BulkDispatchSchema = z.object({
  orderIds: z.array(z.string().uuid("Invalid orderId UUID format")).min(1, "At least one orderId required").max(50, "At most 50 orders per bulk dispatch"),
  courierName: z.enum(["STEADFAST", "PATHAO", "REDX"]),
  weightKg: z.number().positive().default(0.5),
  specialInstruction: z.string().max(500).optional(),
});

export const BulkLabelsSchema = z.object({
  orderIds: z.array(z.string().uuid()).min(1, "At least one orderId required"),
});

export const ManifestQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  courier: z.enum(["STEADFAST", "PATHAO", "REDX"]).optional(),
  format: z.enum(["json", "pdf"]).default("json"),
});

