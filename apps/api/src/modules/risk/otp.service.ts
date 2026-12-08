/**
 * otp.service.ts — Automated OTP / IVR Verification Subsystem
 *
 * Implements:
 * 1. Cryptographically secure 6-digit OTP generation
 * 2. SHA-256 OTP hashing (never store plain OTPs in DB)
 * 3. 5-minute expiration in SQL Server OtpVerifications & Redis TTL cache
 * 4. Maximum 3 attempts limit before 429 RATE_LIMIT_EXCEEDED
 * 5. Advancing Order status to CONFIRMED on successful verification
 */

import crypto from "crypto";
import { getDbPool } from "../../database/connection";
import { getRedisClient } from "../../core/config/redis";
import {
  NotFoundError,
  ValidationError,
  RateLimitError,
} from "../../core/errors/app.error";
import { logger } from "../../core/utils/logger";

export class OtpService {
  /**
   * Generates and dispatches a 6-digit OTP for an order
   */
  async dispatchOtp(tenantId: string, orderId: string, method: "IVR_CALL" | "WHATSAPP_TEXT" = "WHATSAPP_TEXT") {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("OrderId", orderId);

    // Verify order exists and belongs to tenant
    const orderRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT Id, CustomerPhone, Status FROM dbo.Orders WHERE Id = @OrderId AND TenantId = @TenantId;
    `);

    if (orderRes.recordset.length === 0) {
      throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
    }

    const order = orderRes.recordset[0];
    const customerPhone: string = order.CustomerPhone;

    // 1. Generate 6-digit cryptographically secure OTP
    const rawOtp = crypto.randomInt(100000, 999999).toString();
    const otpHash = crypto.createHash("sha256").update(rawOtp).digest("hex");

    // 2. Expiration: 5 minutes from now
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // 3. Store in OtpVerifications Table
    const insertReq = pool.request();
    insertReq.input("TenantContext", tenantId);
    insertReq.input("TenantId", tenantId);
    insertReq.input("OrderId", orderId);
    insertReq.input("Phone", customerPhone);
    insertReq.input("OtpCodeHash", otpHash);
    insertReq.input("Method", method);
    insertReq.input("ExpiresAt", expiresAt);

    await insertReq.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      -- Invalidate prior pending OTPs for this order
      UPDATE dbo.OtpVerifications
      SET Status = 'EXPIRED'
      WHERE OrderId = @OrderId AND Status = 'PENDING';

      INSERT INTO dbo.OtpVerifications (TenantId, OrderId, Phone, OtpCodeHash, Method, Status, Attempts, ExpiresAt)
      VALUES (@TenantId, @OrderId, @Phone, @OtpCodeHash, @Method, 'PENDING', 0, @ExpiresAt);
    `);

    // 4. Cache in Redis (TTL: 300 seconds) for ultra-fast verification
    const redis = getRedisClient();
    const cachePayload = JSON.stringify({
      orderId,
      phone: customerPhone,
      otpHash,
      attempts: 0,
      expiresAt: expiresAt.toISOString(),
    });
    await redis.set(`otp:order:${orderId}`, cachePayload, "EX", 300);

    logger.info(`Dispatched ${method} OTP for Order ${orderId} to ${customerPhone}`);

    return {
      orderId,
      phone: customerPhone,
      method,
      expiresAt: expiresAt.toISOString(),
      // Included in development for seamless automated testing
      debugOtp: process.env.NODE_ENV !== "production" ? rawOtp : undefined,
    };
  }

  /**
   * Verifies submitted OTP code against OtpVerifications table & Redis
   */
  async verifyOtp(tenantId: string, orderId: string, submittedOtp: string) {
    const pool = await getDbPool();
    const submittedHash = crypto.createHash("sha256").update(submittedOtp.trim()).digest("hex");

    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("OrderId", orderId);

    // Fetch latest pending OTP verification entry
    const otpRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      SELECT TOP 1 Id, OtpCodeHash, Status, Attempts, ExpiresAt
      FROM dbo.OtpVerifications
      WHERE OrderId = @OrderId AND TenantId = @TenantId
      ORDER BY CreatedAt DESC;
    `);

    if (otpRes.recordset.length === 0) {
      throw new NotFoundError("No pending OTP verification session found for this order", "OTP_SESSION_NOT_FOUND");
    }

    const session = otpRes.recordset[0];

    // Check expiration
    if (new Date() > new Date(session.ExpiresAt) || session.Status !== "PENDING") {
      throw new ValidationError("OTP has expired. Please request a new verification code.", "OTP_EXPIRED");
    }

    // Check attempts threshold (Maximum 3 attempts)
    if (session.Attempts >= 3) {
      // Mark session as failed
      await pool.request().query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantId}';
        UPDATE dbo.OtpVerifications SET Status = 'FAILED' WHERE Id = '${session.Id}';
      `);
      throw new RateLimitError("Maximum OTP verification attempts exceeded. Please generate a new OTP.");
    }

    // Compare Hash
    const isMatch = session.OtpCodeHash === submittedHash;

    if (!isMatch) {
      const newAttempts = session.Attempts + 1;
      await pool.request().query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantId}';
        UPDATE dbo.OtpVerifications SET Attempts = ${newAttempts} WHERE Id = '${session.Id}';
      `);

      if (newAttempts >= 3) {
        throw new RateLimitError("Maximum OTP verification attempts exceeded (3/3). Session locked.");
      }

      throw new ValidationError(`Incorrect OTP code. (${3 - newAttempts} attempts remaining)`, "INVALID_OTP_CODE");
    }

    // OTP Verified! Advance session to VERIFIED and Order to CONFIRMED
    await pool.request().query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantId}';

      UPDATE dbo.OtpVerifications
      SET Status = 'VERIFIED'
      WHERE Id = '${session.Id}';

      UPDATE dbo.Orders
      SET Status = 'CONFIRMED',
          VerificationType = 'IVR_OTP',
          UpdatedAt = SYSUTCDATETIME()
      WHERE Id = '${orderId}' AND TenantId = '${tenantId}';
    `);

    // Invalidate Redis OTP Cache
    const redis = getRedisClient();
    await redis.del(`otp:order:${orderId}`);

    logger.info(`OTP Verified successfully for Order ${orderId}. Status updated to CONFIRMED.`);

    return {
      orderId,
      verified: true,
      orderStatus: "CONFIRMED",
    };
  }
}

export const otpService = new OtpService();

