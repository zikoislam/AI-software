import { z } from "zod";

export const CreateCustomerDueSchema = z.object({
  orderId: z.string().uuid().optional(),
  customerName: z.string().min(2, "Customer name is required").max(255),
  customerPhone: z
    .string()
    .min(10, "Valid phone number is required")
    .max(20)
    .regex(/^(\+?8801|01)[3-9]\d{8}$/, "Valid Bangladeshi phone number required (e.g. 017XXXXXXXX)"),
  totalBill: z.coerce.number().positive("Total bill must be greater than 0"),
  paidAmount: z.coerce.number().min(0, "Paid amount cannot be negative").default(0),
  dueDate: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});

export const RecordDuePaymentSchema = z.object({
  amount: z.coerce.number().positive("Payment amount must be greater than 0"),
  paymentMethod: z.enum(["BKASH", "NAGAD", "BANK", "CASH", "OTHER"]).default("CASH"),
  trxId: z.string().max(100).optional(),
  notes: z.string().max(255).optional(),
});

export const SettleCourierConsignmentsSchema = z.object({
  courierName: z.enum(["STEADFAST", "PATHAO", "REDX"]),
  consignmentIds: z.array(z.string().uuid()).min(1, "At least one consignment must be selected"),
  batchReference: z.string().max(100).optional(),
  settledAmount: z.coerce.number().min(0, "Settled amount cannot be negative"),
  settlementMethod: z.enum(["BANK", "BKASH", "NAGAD", "CASH"]).default("BANK"),
  bankReference: z.string().max(100).optional(),
  notes: z.string().max(500).optional(),
});

export const SendDueReminderSchema = z.object({
  channel: z.enum(["WHATSAPP", "SMS"]).default("WHATSAPP"),
});
