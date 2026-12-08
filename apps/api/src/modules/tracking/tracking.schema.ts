import { z } from "zod";

export const SaveTrackingSettingsSchema = z.object({
  ga4MeasurementId: z.string().max(50).nullable().optional(),
  ga4ApiSecret: z.string().max(100).nullable().optional(),
  gtmContainerId: z.string().max(50).nullable().optional(),
  metaPixelId: z.string().max(50).nullable().optional(),
  metaCapiToken: z.string().max(500).nullable().optional(),
  metaTestEventCode: z.string().max(50).nullable().optional(),
  tiktokPixelId: z.string().max(50).nullable().optional(),
  isServerSideEnabled: z.boolean().default(true),
  isDataLayerEnabled: z.boolean().default(true),
});

export const DispatchServerEventSchema = z.object({
  eventName: z.enum([
    "view_item",
    "add_to_cart",
    "begin_checkout",
    "purchase",
    "refund",
    "lead",
  ]),
  eventId: z.string().min(1).max(100), // Deduplication key
  orderId: z.string().optional().nullable(),
  orderNumber: z.string().optional().nullable(),
  value: z.number().nonnegative().default(0),
  currency: z.string().default("BDT"),
  customerPhone: z.string().optional().nullable(),
  customerEmail: z.string().optional().nullable(),
  customerName: z.string().optional().nullable(),
  district: z.string().optional().nullable(),
  items: z.array(
    z.object({
      variantId: z.string().optional().nullable(),
      sku: z.string().optional().nullable(),
      title: z.string(),
      price: z.number().nonnegative(),
      quantity: z.number().int().positive().default(1),
      category: z.string().optional().nullable(),
    })
  ).default([]),
});

export type SaveTrackingSettingsInput = z.infer<typeof SaveTrackingSettingsSchema>;
export type DispatchServerEventInput = z.infer<typeof DispatchServerEventSchema>;
