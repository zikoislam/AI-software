import { z } from "zod";

export const CreateProductSchema = z.object({
  title: z.string().min(2, "Product title must be at least 2 characters").max(255),
  description: z.string().optional().nullable(),
  category: z.string().max(100).optional().nullable(),
  brand: z.string().max(100).optional().nullable(),
  tags: z.union([z.array(z.string()), z.string()]).optional().nullable(),
  images: z.array(z.string()).optional().default([]),
  costPrice: z.number().nonnegative().optional().default(0),
  compareAtPrice: z.number().nonnegative().optional().default(0),
  basePrice: z.number().nonnegative().optional().default(0),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).optional().default("ACTIVE"),
  isPublished: z.boolean().default(true),
});

export const UpdateProductSchema = CreateProductSchema.partial();

export const CreateVariantSchema = z.object({
  sku: z.string().min(1).max(100),
  title: z.string().min(1).max(255),
  size: z.string().max(50).optional().nullable(),
  color: z.string().max(50).optional().nullable(),
  price: z.number().nonnegative("Price cannot be negative"),
  costPrice: z.number().nonnegative().optional().default(0),
  compareAtPrice: z.number().nonnegative().optional().default(0),
  stockQuantity: z.number().int().nonnegative("Stock cannot be negative").default(0),
  weightKg: z.number().positive("Weight must be greater than 0").default(0.5),
  barcode: z.string().max(100).optional().nullable(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional().default("ACTIVE"),
});

export const VariantMatrixItemSchema = z.object({
  sku: z.string().max(100).optional().nullable(),
  title: z.string().max(255).optional().nullable(),
  size: z.string().max(50).optional().nullable(),
  color: z.string().max(50).optional().nullable(),
  price: z.number().nonnegative("Price cannot be negative"),
  costPrice: z.number().nonnegative().optional().default(0),
  compareAtPrice: z.number().nonnegative().optional().default(0),
  stockQuantity: z.number().int().nonnegative().default(0),
  weightKg: z.number().positive().default(0.5),
  barcode: z.string().max(100).optional().nullable(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional().default("ACTIVE"),
});

export const CreateProductWithMatrixSchema = CreateProductSchema.extend({
  variants: z.array(VariantMatrixItemSchema).min(1, "At least one variant or SKU is required"),
});

export const UpdateProductWithMatrixSchema = CreateProductSchema.partial().extend({
  variants: z.array(VariantMatrixItemSchema.extend({ id: z.string().uuid().optional() })).optional(),
});

export const StockAdjustmentSchema = z.object({
  adjustmentType: z.enum(["RESTOCK", "OVERRIDE", "DAMAGE_WRITEOFF", "DEDUCT"]),
  quantity: z.number().int(),
  reason: z.string().optional(),
});

export const ProductQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  category: z.string().optional(),
  status: z.enum(["ALL", "ACTIVE", "DRAFT", "ARCHIVED"]).optional().default("ALL"),
  search: z.string().optional(),
});

export const VariantQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  category: z.string().optional(),
  search: z.string().max(120).optional(),
  stockStatus: z.enum(["ALL", "HEALTHY", "LOW_STOCK", "OUT_OF_STOCK"]).default("ALL"),
});

