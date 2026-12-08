import { z } from "zod";

export const PhoneParamSchema = z.object({
  phone: z.string().min(11, "Phone number required"),
});

export const BlacklistCustomerSchema = z.object({
  phone: z.string().min(11),
  reason: z.string().min(3).max(255),
});

export const DispatchOtpSchema = z.object({
  method: z.enum(["IVR_CALL", "WHATSAPP_TEXT"]).default("WHATSAPP_TEXT"),
});

export const VerifyOtpSchema = z.object({
  otpCode: z.string().length(6, "OTP code must be exactly 6 digits"),
});

export const SaveFraudSettingsSchema = z.object({
  isConditionalCodEnabled: z.boolean().default(true),
  lockCodOnRtoCount: z.number().int().min(1).default(1),
  lockCodOnRiskScore: z.number().int().min(0).max(100).default(60),
  lockCodOnHighOrderValue: z.number().min(0).default(5000),
  advanceChargeInsideDhaka: z.number().min(0).default(70),
  advanceChargeOutsideDhaka: z.number().min(0).default(130),
  bkashMerchantNumber: z.string().optional().nullable(),
  nagadMerchantNumber: z.string().optional().nullable(),
  autoSendAdvancePaymentPrompt: z.boolean().default(true),
  advancePromptTemplate: z.string().optional().nullable(),
});

export const UnlockCodSchema = z.object({
  advancePaid: z.number().min(0, "Advance amount paid must be non-negative"),
  trxId: z.string().optional(),
});

