import { z } from "zod";

export const CartItemSchema = z.object({
  productId: z.string().optional(),
  title: z.string().min(1, "Product title required"),
  variantId: z.string().optional(),
  sku: z.string().optional(),
  size: z.string().optional(),
  quantity: z.coerce.number().int().positive().default(1),
  unitPrice: z.coerce.number().min(0).default(0),
});

export const CaptureIncompleteOrderSchema = z.object({
  platform: z.enum(["FACEBOOK", "WHATSAPP", "WEB", "INSTAGRAM"]).default("FACEBOOK"),
  customerSenderId: z.string().max(100).optional(),
  customerName: z.string().max(255).optional(),
  customerPhone: z.string().max(30).optional(),
  customerAddress: z.string().max(500).optional(),
  district: z.string().max(100).optional(),
  thana: z.string().max(100).optional(),
  cartItems: z.array(CartItemSchema).min(1, "At least one item required in cart"),
  totalAmount: z.coerce.number().min(0).default(0),
  dropoffStage: z.enum(["COLLECTING_INFO", "AWAITING_CONFIRMATION", "WEB_CART"]).default("COLLECTING_INFO"),
});

export const UpdateIncompleteSettingsSchema = z.object({
  isAutoRecoveryEnabled: z.boolean().default(true),
  stage1DelayMinutes: z.coerce.number().int().min(5).max(720).default(60),
  stage1Template: z.string().max(2000).optional(),
  stage2DelayHours: z.coerce.number().int().min(1).max(168).default(24),
  stage2Template: z.string().max(2000).optional(),
  stage2CouponCode: z.string().max(50).optional(),
});

export const DispatchRecoveryMessageSchema = z.object({
  stage: z.enum(["STAGE1", "STAGE2"]),
  customMessage: z.string().max(2000).optional(),
});
