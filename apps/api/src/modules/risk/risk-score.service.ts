/**
 * risk-score.service.ts — Dynamic COD Fraud Risk Engine
 *
 * Implements:
 * 1. Querying CustomerRiskProfiles (with RLS isolation)
 * 2. Dynamic configurable risk formula:
 *    RiskScore = min(100, max(0, (rtoCount * 30) + (cancelledOrders * 15) - (successfulDeliveries * 5)))
 * 3. Communal blacklist enforcement (BLOCK_ORDER)
 * 4. Risk Tier classification: LOW_RISK, MEDIUM_RISK, HIGH_RISK, BLACKLISTED
 */

import { getDbPool } from "../../database/connection";
import { normalizeBdPhoneNumber } from "../webhooks/normalizers/phone.normalizer";
import { logger } from "../../core/utils/logger";

export interface RiskEvaluationResult {
  phone: string;
  totalOrders: number;
  successfulDeliveries: number;
  cancelledOrders: number;
  rtoCount: number;
  riskScore: number;
  riskTier: "LOW_RISK" | "MEDIUM_RISK" | "HIGH_RISK" | "BLACKLISTED";
  recommendedAction: "ALLOW_AUTO_DISPATCH" | "REQUIRE_OTP_VERIFICATION" | "REQUIRE_MANUAL_CALL" | "BLOCK_ORDER";
  isBlacklisted: boolean;
  blacklistReason?: string;
}

export class RiskScoreService {
  /**
   * Evaluates fraud risk for a given customer phone number
   */
  async evaluateCustomerRisk(tenantId: string, rawPhone: string): Promise<RiskEvaluationResult> {
    const normalizedPhone = normalizeBdPhoneNumber(rawPhone);
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Phone", normalizedPhone);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      SELECT 
        Id,
        TotalOrders,
        SuccessfulDeliveries,
        CancelledOrders,
        RtoCount,
        LastRiskScore,
        IsGlobalBlacklisted,
        BlacklistReason
      FROM dbo.CustomerRiskProfiles
      WHERE TenantId = @TenantId AND Phone = @Phone;
    `);

    // 1. If customer has no prior history, they are considered a low-to-neutral risk first-time buyer
    if (result.recordset.length === 0) {
      return {
        phone: normalizedPhone,
        totalOrders: 0,
        successfulDeliveries: 0,
        cancelledOrders: 0,
        rtoCount: 0,
        riskScore: 10, // First time buyer baseline
        riskTier: "LOW_RISK",
        recommendedAction: "ALLOW_AUTO_DISPATCH",
        isBlacklisted: false,
      };
    }

    const profile = result.recordset[0];

    // 2. Communal Blacklist Check (Overrides all scores)
    if (profile.IsGlobalBlacklisted) {
      return {
        phone: normalizedPhone,
        totalOrders: profile.TotalOrders,
        successfulDeliveries: profile.SuccessfulDeliveries,
        cancelledOrders: profile.CancelledOrders,
        rtoCount: profile.RtoCount,
        riskScore: 100,
        riskTier: "BLACKLISTED",
        recommendedAction: "BLOCK_ORDER",
        isBlacklisted: true,
        blacklistReason: profile.BlacklistReason || "Flagged in communal fraud database",
      };
    }

    // 3. Dynamic Multi-Variable Score Calculation
    // Multipliers: RTO (weight: 30), Cancellations (weight: 15), Successful Deliveries (weight: -5)
    const rtoWeight = parseInt(process.env.RISK_RTO_WEIGHT || "30", 10);
    const cancelWeight = parseInt(process.env.RISK_CANCEL_WEIGHT || "15", 10);
    const successWeight = parseInt(process.env.RISK_SUCCESS_WEIGHT || "5", 10);

    const calculatedScore = Math.min(
      100,
      Math.max(
        0,
        profile.RtoCount * rtoWeight +
          profile.CancelledOrders * cancelWeight -
          profile.SuccessfulDeliveries * successWeight
      )
    );

    // 4. Update the profile's LastRiskScore in the background
    pool
      .request()
      .input("TenantContext", tenantId)
      .input("TenantId", tenantId)
      .input("Phone", normalizedPhone)
      .input("Score", calculatedScore)
      .query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
        UPDATE dbo.CustomerRiskProfiles
        SET LastRiskScore = @Score, UpdatedAt = SYSUTCDATETIME()
        WHERE TenantId = @TenantId AND Phone = @Phone;
      `)
      .catch((err) => logger.warn(`Failed to update LastRiskScore: ${err.message}`));

    // 5. Determine Tier and Required Action
    let riskTier: RiskEvaluationResult["riskTier"] = "LOW_RISK";
    let recommendedAction: RiskEvaluationResult["recommendedAction"] = "ALLOW_AUTO_DISPATCH";

    if (calculatedScore >= 61) {
      riskTier = "HIGH_RISK";
      recommendedAction = "REQUIRE_MANUAL_CALL";
    } else if (calculatedScore >= 31) {
      riskTier = "MEDIUM_RISK";
      recommendedAction = "REQUIRE_OTP_VERIFICATION";
    }

    return {
      phone: normalizedPhone,
      totalOrders: profile.TotalOrders,
      successfulDeliveries: profile.SuccessfulDeliveries,
      cancelledOrders: profile.CancelledOrders,
      rtoCount: profile.RtoCount,
      riskScore: calculatedScore,
      riskTier,
      recommendedAction,
      isBlacklisted: false,
    };
  }

  /**
   * Blacklists a customer phone number globally
   */
  async blacklistCustomer(tenantId: string, rawPhone: string, reason: string) {
    const normalizedPhone = normalizeBdPhoneNumber(rawPhone);
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Phone", normalizedPhone);
    req.input("Reason", reason);

    await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      IF EXISTS (SELECT 1 FROM dbo.CustomerRiskProfiles WHERE TenantId = @TenantId AND Phone = @Phone)
      BEGIN
          UPDATE dbo.CustomerRiskProfiles
          SET IsGlobalBlacklisted = 1,
              BlacklistReason = @Reason,
              LastRiskScore = 100,
              UpdatedAt = SYSUTCDATETIME()
          WHERE TenantId = @TenantId AND Phone = @Phone;
      END
      ELSE
      BEGIN
          INSERT INTO dbo.CustomerRiskProfiles (TenantId, Phone, LastRiskScore, IsGlobalBlacklisted, BlacklistReason)
          VALUES (@TenantId, @Phone, 100, 1, @Reason);
      END
    `);

    logger.info(`Customer ${normalizedPhone} blacklisted by tenant ${tenantId}. Reason: ${reason}`);

    return {
      phone: normalizedPhone,
      isBlacklisted: true,
      reason,
    };
  }
}

export const riskScoreService = new RiskScoreService();

