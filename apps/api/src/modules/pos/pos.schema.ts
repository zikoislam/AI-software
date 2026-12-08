import { z } from "zod";

export const CreatePosKeySchema = z.object({
  label: z.string().trim().min(2, "Label required").max(100),
});

const moneyEpsilon = 0.01;
const approxEq = (a: number, b: number) => Math.abs(a - b) <= moneyEpsilon;

export const PosSyncSchema = z
  .object({
    terminalId: z.string().trim().min(1, "terminalId required").max(100),
    counterReceiptNumber: z.string().trim().min(1, "counterReceiptNumber required").max(100),
    subtotal: z.number().nonnegative(),
    tax: z.number().nonnegative().default(0),
    discount: z.number().nonnegative().default(0),
    total: z.number().nonnegative(),
    tenderType: z.enum(["CASH", "CARD", "MFS"]).default("CASH"),
    items: z
      .array(
        z.object({
          variantId: z.string().uuid("Invalid variantId UUID format"),
          quantity: z.number().int().positive(),
          unitPrice: z.number().nonnegative(),
        })
      )
      .min(1, "POS sale must include at least one item"),
  })
  .superRefine((data, ctx) => {
    const itemsSubtotal = data.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    if (!approxEq(itemsSubtotal, data.subtotal)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["subtotal"],
        message: `Subtotal (${data.subtotal}) must equal sum of item totals (${Number(itemsSubtotal.toFixed(2))})`,
      });
    }
    if (data.discount > data.subtotal + moneyEpsilon) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discount"],
        message: "Discount cannot exceed subtotal",
      });
    }
    const expectedTotal = data.subtotal + data.tax - data.discount;
    if (!approxEq(expectedTotal, data.total)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["total"],
        message: `Total (${data.total}) must equal subtotal + tax - discount (${Number(expectedTotal.toFixed(2))})`,
      });
    }
  });

