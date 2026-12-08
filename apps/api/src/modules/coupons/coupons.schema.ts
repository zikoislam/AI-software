import { z } from "zod";

export const DiscountTypeSchema = z.enum(["PERCENTAGE", "FLAT", "FREE_SHIPPING"]);

export const CreateCouponSchema = z.object({
  code: z
    .string()
    .min(2, "Coupon code must be at least 2 characters")
    .max(50)
    .transform((c) => c.trim().toUpperCase()),
  discountType: DiscountTypeSchema.default("PERCENTAGE"),
  discountValue: z.number().min(0, "Discount value must be non-negative"),
  maxDiscountAmount: z.number().min(0).optional().nullable(),
  minOrderAmount: z.number().min(0).default(0),
  totalUsageLimit: z.number().int().min(1).optional().nullable(),
  usageLimitPerCustomer: z.number().int().min(1).default(1),
  startDate: z.string().datetime().optional().nullable(),
  endDate: z.string().datetime().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const UpdateCouponSchema = CreateCouponSchema.partial();

export const ValidateCouponSchema = z.object({
  code: z
    .string()
    .min(1, "Coupon code required")
    .transform((c) => c.trim().toUpperCase()),
  orderAmount: z.number().min(0, "Order amount must be non-negative"),
  deliveryFee: z.number().min(0).default(0),
  customerPhone: z.string().min(5, "Customer phone required for usage verification"),
});

export const CouponQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(["ALL", "ACTIVE", "EXPIRED", "INACTIVE"]).default("ALL"),
});

export type CreateCouponInput = z.infer<typeof CreateCouponSchema>;
export type UpdateCouponInput = z.infer<typeof UpdateCouponSchema>;
export type ValidateCouponInput = z.infer<typeof ValidateCouponSchema>;
export type CouponQueryInput = z.infer<typeof CouponQuerySchema>;
