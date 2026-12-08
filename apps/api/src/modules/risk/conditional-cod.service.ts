import { getDbPool } from "../../database/connection";
import { logger } from "../../core/utils/logger";
import { RiskEvaluationResult } from "./risk-score.service";

export interface MerchantFraudSettings {
  isConditionalCodEnabled: boolean;
  lockCodOnRtoCount: number;
  lockCodOnRiskScore: number;
  lockCodOnHighOrderValue: number;
  advanceChargeInsideDhaka: number;
  advanceChargeOutsideDhaka: number;
  bkashMerchantNumber?: string | null;
  nagadMerchantNumber?: string | null;
  autoSendAdvancePaymentPrompt: boolean;
  advancePromptTemplate?: string | null;
}

export interface CodEvaluationResult {
  isCodLocked: boolean;
  lockReason: string | null;
  advanceRequired: number;
  paymentStatus: "NONE" | "REQUIRED" | "PAID";
}

export class ConditionalCodService {
  private readonly DEFAULT_TEMPLATE = 
`⚠️ সম্মানিত গ্রাহক {{customerName}},
আপনার অর্ডার #{{orderNumber}} টি কনফার্ম করতে কুরিয়ার ডেলিভারি চার্জ ৳{{advanceAmount}} অগ্রিম প্রদান আবশ্যক।

{{paymentMethods}}
📌 রেফারেন্স কোড: {{orderNumber}}

টাকা পরিশোধের পর Transaction ID (TrxID) এখানে লিখে জানান। পেমেন্ট কনফার্ম হওয়া মাত্রই আপনার পার্সেল কুরিয়ারে বুকিং সম্পন্ন হবে! 🚀`;

  /**
   * Get merchant fraud & conditional COD settings
   */
  async getSettings(tenantId: string): Promise<MerchantFraudSettings> {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      SELECT 
        IsConditionalCodEnabled, LockCodOnRtoCount, LockCodOnRiskScore,
        LockCodOnHighOrderValue, AdvanceChargeInsideDhaka, AdvanceChargeOutsideDhaka,
        BkashMerchantNumber, NagadMerchantNumber, AutoSendAdvancePaymentPrompt,
        AdvancePromptTemplate
      FROM dbo.MerchantFraudSettings
      WHERE TenantId = @TenantId;
    `);

    const row = res.recordset[0];
    if (!row) {
      return {
        isConditionalCodEnabled: true,
        lockCodOnRtoCount: 1,
        lockCodOnRiskScore: 60,
        lockCodOnHighOrderValue: 5000,
        advanceChargeInsideDhaka: 70,
        advanceChargeOutsideDhaka: 130,
        bkashMerchantNumber: null,
        nagadMerchantNumber: null,
        autoSendAdvancePaymentPrompt: true,
        advancePromptTemplate: this.DEFAULT_TEMPLATE,
      };
    }

    return {
      isConditionalCodEnabled: !!row.IsConditionalCodEnabled,
      lockCodOnRtoCount: Number(row.LockCodOnRtoCount) || 1,
      lockCodOnRiskScore: Number(row.LockCodOnRiskScore) || 60,
      lockCodOnHighOrderValue: parseFloat(row.LockCodOnHighOrderValue) || 5000,
      advanceChargeInsideDhaka: parseFloat(row.AdvanceChargeInsideDhaka) || 70,
      advanceChargeOutsideDhaka: parseFloat(row.AdvanceChargeOutsideDhaka) || 130,
      bkashMerchantNumber: row.BkashMerchantNumber,
      nagadMerchantNumber: row.NagadMerchantNumber,
      autoSendAdvancePaymentPrompt: !!row.AutoSendAdvancePaymentPrompt,
      advancePromptTemplate: row.AdvancePromptTemplate || this.DEFAULT_TEMPLATE,
    };
  }

  /**
   * Upsert merchant fraud & conditional COD settings
   */
  async saveSettings(tenantId: string, input: Partial<MerchantFraudSettings>) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("IsConditionalCodEnabled", input.isConditionalCodEnabled !== false ? 1 : 0);
    req.input("LockCodOnRtoCount", input.lockCodOnRtoCount !== undefined ? input.lockCodOnRtoCount : 1);
    req.input("LockCodOnRiskScore", input.lockCodOnRiskScore !== undefined ? input.lockCodOnRiskScore : 60);
    req.input("LockCodOnHighOrderValue", input.lockCodOnHighOrderValue !== undefined ? input.lockCodOnHighOrderValue : 5000);
    req.input("AdvanceChargeInsideDhaka", input.advanceChargeInsideDhaka !== undefined ? input.advanceChargeInsideDhaka : 70);
    req.input("AdvanceChargeOutsideDhaka", input.advanceChargeOutsideDhaka !== undefined ? input.advanceChargeOutsideDhaka : 130);
    req.input("BkashMerchantNumber", input.bkashMerchantNumber || null);
    req.input("NagadMerchantNumber", input.nagadMerchantNumber || null);
    req.input("AutoSendAdvancePaymentPrompt", input.autoSendAdvancePaymentPrompt !== false ? 1 : 0);
    req.input("AdvancePromptTemplate", input.advancePromptTemplate || this.DEFAULT_TEMPLATE);

    await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      IF EXISTS (SELECT 1 FROM dbo.MerchantFraudSettings WHERE TenantId = @TenantId)
      BEGIN
        UPDATE dbo.MerchantFraudSettings
        SET 
          IsConditionalCodEnabled = @IsConditionalCodEnabled,
          LockCodOnRtoCount = @LockCodOnRtoCount,
          LockCodOnRiskScore = @LockCodOnRiskScore,
          LockCodOnHighOrderValue = @LockCodOnHighOrderValue,
          AdvanceChargeInsideDhaka = @AdvanceChargeInsideDhaka,
          AdvanceChargeOutsideDhaka = @AdvanceChargeOutsideDhaka,
          BkashMerchantNumber = @BkashMerchantNumber,
          NagadMerchantNumber = @NagadMerchantNumber,
          AutoSendAdvancePaymentPrompt = @AutoSendAdvancePaymentPrompt,
          AdvancePromptTemplate = @AdvancePromptTemplate,
          UpdatedAt = SYSUTCDATETIME()
        WHERE TenantId = @TenantId;
      END
      ELSE
      BEGIN
        INSERT INTO dbo.MerchantFraudSettings (
          TenantId, IsConditionalCodEnabled, LockCodOnRtoCount, LockCodOnRiskScore,
          LockCodOnHighOrderValue, AdvanceChargeInsideDhaka, AdvanceChargeOutsideDhaka,
          BkashMerchantNumber, NagadMerchantNumber, AutoSendAdvancePaymentPrompt,
          AdvancePromptTemplate, CreatedAt, UpdatedAt
        )
        VALUES (
          @TenantId, @IsConditionalCodEnabled, @LockCodOnRtoCount, @LockCodOnRiskScore,
          @LockCodOnHighOrderValue, @AdvanceChargeInsideDhaka, @AdvanceChargeOutsideDhaka,
          @BkashMerchantNumber, @NagadMerchantNumber, @AutoSendAdvancePaymentPrompt,
          @AdvancePromptTemplate, SYSUTCDATETIME(), SYSUTCDATETIME()
        );
      END
    `);

    return this.getSettings(tenantId);
  }

  /**
   * Evaluates order parameters and customer risk to determine COD lock status
   */
  async evaluateOrderCodStatus(
    tenantId: string,
    params: {
      subtotal: number;
      deliveryZone: "INSIDE_DHAKA" | "OUTSIDE_DHAKA";
      risk: RiskEvaluationResult;
      advancePaid?: number;
    }
  ): Promise<CodEvaluationResult> {
    const settings = await this.getSettings(tenantId);
    const advancePaid = params.advancePaid || 0;
    const requiredCharge =
      params.deliveryZone === "INSIDE_DHAKA"
        ? settings.advanceChargeInsideDhaka
        : settings.advanceChargeOutsideDhaka;

    // If conditional COD is disabled globally by merchant
    if (!settings.isConditionalCodEnabled) {
      return {
        isCodLocked: false,
        lockReason: null,
        advanceRequired: 0,
        paymentStatus: advancePaid >= requiredCharge ? "PAID" : "NONE",
      };
    }

    // If customer has already paid the required advance courier charge
    if (advancePaid >= requiredCharge) {
      return {
        isCodLocked: false,
        lockReason: null,
        advanceRequired: requiredCharge,
        paymentStatus: "PAID",
      };
    }

    // 1. Rule A: Previous RTO History Check
    if (params.risk.rtoCount >= settings.lockCodOnRtoCount) {
      return {
        isCodLocked: true,
        lockReason: `পূর্বে ${params.risk.rtoCount}টি পার্সেল রিটার্ন (RTO) হওয়ার কারণে ক্যাশ অন ডেলিভারি লক করা হয়েছে।`,
        advanceRequired: requiredCharge,
        paymentStatus: "REQUIRED",
      };
    }

    // 2. Rule B: High Risk Score Check
    if (params.risk.riskScore >= settings.lockCodOnRiskScore) {
      return {
        isCodLocked: true,
        lockReason: `রিস্ক স্কোর (${params.risk.riskScore}/100) বেশি হওয়ায় সিকিউরিটি ফ্রড গার্ড সক্রিয় হয়েছে।`,
        advanceRequired: requiredCharge,
        paymentStatus: "REQUIRED",
      };
    }

    // 3. Rule C: High Order Value Check
    if (params.subtotal >= settings.lockCodOnHighOrderValue) {
      return {
        isCodLocked: true,
        lockReason: `বড় অর্ডারের (৳${params.subtotal.toLocaleString()}) ক্ষেত্রে কুরিয়ার চার্জ অগ্রিম বাধ্যতামূলক।`,
        advanceRequired: requiredCharge,
        paymentStatus: "REQUIRED",
      };
    }

    // Safe low-risk customer
    return {
      isCodLocked: false,
      lockReason: null,
      advanceRequired: 0,
      paymentStatus: "NONE",
    };
  }

  /**
   * Format message prompt for Messenger / WhatsApp
   */
  formatPaymentPrompt(
    settings: MerchantFraudSettings,
    order: {
      orderNumber: string;
      customerName: string;
      advanceRequired: number;
    }
  ): string {
    const template = settings.advancePromptTemplate || this.DEFAULT_TEMPLATE;

    let paymentMethods = "";
    if (settings.bkashMerchantNumber) {
      paymentMethods += `💳 bKash: ${settings.bkashMerchantNumber}\n`;
    }
    if (settings.nagadMerchantNumber) {
      paymentMethods += `💳 Nagad: ${settings.nagadMerchantNumber}\n`;
    }
    if (!paymentMethods) {
      paymentMethods = `💳 bKash/Nagad: অনুগ্রহ করে আমাদের ইনবক্সে MFS নম্বর চেয়ে নিন।\n`;
    }

    return template
      .replace(/{{customerName}}/g, order.customerName || "সম্মানিত গ্রাহক")
      .replace(/{{orderNumber}}/g, order.orderNumber)
      .replace(/{{advanceAmount}}/g, order.advanceRequired.toString())
      .replace(/{{paymentMethods}}/g, paymentMethods.trim());
  }

  /**
   * Unlock Order COD once advance payment is matched or verified
   */
  async unlockOrderCod(
    tenantId: string,
    orderId: string,
    advancePaid: number,
    trxId?: string
  ) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("OrderId", orderId);
    req.input("AdvancePaid", advancePaid);
    req.input("TrxId", trxId || null);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      UPDATE dbo.Orders
      SET 
        IsCodLocked = 0,
        AdvancePaymentStatus = N'PAID',
        AdvancePaid = AdvancePaid + @AdvancePaid,
        CodAmount = CASE WHEN (CodAmount - @AdvancePaid) < 0 THEN 0 ELSE (CodAmount - @AdvancePaid) END,
        Status = CASE WHEN Status = 'PENDING' THEN 'CONFIRMED' ELSE Status END,
        UpdatedAt = SYSUTCDATETIME()
      OUTPUT inserted.*
      WHERE TenantId = @TenantId AND Id = @OrderId;
    `);

    logger.info("Order COD unlocked via advance courier payment", {
      tenantId,
      orderId,
      advancePaid,
      trxId,
    });

    return res.recordset[0];
  }
}

export const conditionalCodService = new ConditionalCodService();
