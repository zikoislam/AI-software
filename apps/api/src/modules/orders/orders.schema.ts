import { z } from "zod";

export const OrderItemInputSchema = z.object({
  variantId: z.string().uuid("Invalid variantId UUID format"),
  quantity: z.number().int().positive("Quantity must be greater than 0"),
});

export const CreateOrderSchema = z.object({
  customerName: z.string().min(2).max(255),
  customerPhone: z.string().min(11).max(20),
  customerAddress: z.string().min(5).max(500),
  district: z.string().min(2).max(100),
  thana: z.string().min(2).max(100),
  items: z.array(OrderItemInputSchema).min(1, "Order must contain at least one item"),
  advancePaid: z.number().nonnegative().default(0.0),
  couponCode: z.string().optional().nullable(),
  channel: z.enum(["WEB", "FACEBOOK_CHAT", "WHATSAPP", "POS_OFFLINE", "MANUAL"]).default("WEB"),
});

export const OrderQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "DISPATCHED",
    "DELIVERED",
    "CANCELLED",
    "RTO_INITIATED",
    "RTO_RETURNED",
  ]).optional(),
  phone: z.string().optional(),
  search: z.string().max(120).optional(),
  channel: z.string().optional(),
});

export const UpdateOrderStatusSchema = z.object({
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "DISPATCHED",
    "DELIVERED",
    "CANCELLED",
    "RTO_INITIATED",
    "RTO_RETURNED",
  ]),
  rtoReason: z.string().optional(),
  note: z.string().optional(),
});

export const VerifyCallSchema = z.object({
  outcome: z.enum(["CONFIRMED_BY_CUSTOMER", "CUSTOMER_UNREACHABLE", "CUSTOMER_CANCELLED", "NUMBER_INVALID"]),
  notes: z.string().optional(),
});

