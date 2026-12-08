/**
 * webhooks.service.ts — High-Throughput Ingestion, Durable Event Log & Deduplication
 */

import crypto from "crypto";
import { env } from "../../core/config/env";
import { getRedisClient } from "../../core/config/redis";
import { enqueueJob } from "../../core/utils/queue.service";
import { AuthenticationError, NotFoundError } from "../../core/errors/app.error";
import { getDbPool } from "../../database/connection";
import { logger } from "../../core/utils/logger";

function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export class WebhooksService {
  /**
   * Meta handshake verification (multi-tenant aware):
   * - accepts global META_VERIFY_TOKEN (legacy/fallback)
   * - accepts any active channel's per-channel WebhookVerifyToken
   */
  async verifyMetaHandshake(mode: string, token: string, challenge: string): Promise<string> {
    if (mode !== "subscribe") {
      throw new AuthenticationError("Invalid Meta webhook mode", "INVALID_MODE");
    }

    if (token && token === env.META_VERIFY_TOKEN) {
      return challenge;
    }

    // Per-channel token lookup (RLS bypass for routing/verification)
    const pool = await getDbPool();
    const req = pool.request();
    req.input("Token", token);
    const result = await req.query(`
      EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;
      SELECT TOP 1 Id, TenantId, Platform, PlatformPageId
      FROM dbo.TenantPageMappings
      WHERE WebhookVerifyToken = @Token AND IsActive = 1;
      EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
    `);

    if (result.recordset.length > 0) {
      const row = result.recordset[0];
      logger.info("Meta webhook handshake verified via per-channel token", {
        tenantId: row.TenantId,
        platform: row.Platform,
        platformPageId: row.PlatformPageId,
      });
      return challenge;
    }

    throw new AuthenticationError("Meta verification token mismatch", "TOKEN_MISMATCH");
  }

  private extractMetaEventMeta(payload: any): { messageId: string; platform: string | null; platformPageId: string | null } {
    const entry = payload?.entry?.[0];
    const messaging = entry?.messaging?.[0];
    if (messaging) {
      const isInstagram = String(payload?.object || "").toLowerCase() === "instagram";
      return {
        messageId: messaging?.message?.mid || messaging?.postback?.mid || messaging?.message?.id || `evt_${Date.now()}_${Math.random()}`,
        platform: isInstagram ? "INSTAGRAM" : "FACEBOOK",
        platformPageId: messaging?.recipient?.id || entry?.id || null,
      };
    }

    const waChanges = entry?.changes?.[0]?.value;
    if (waChanges) {
      // Check for WhatsApp message
      const msg = waChanges.messages?.[0];
      if (msg) {
        return {
          messageId: msg?.id || `evt_${Date.now()}_${Math.random()}`,
          platform: "WHATSAPP",
          platformPageId: waChanges.metadata?.phone_number_id || null,
        };
      }

      // Check for Facebook Page Feed Comment
      if (entry?.changes?.[0]?.field === "feed") {
        const commentId = waChanges?.comment_id || waChanges?.post_id;
        return {
          messageId: commentId ? `comment_${commentId}` : `evt_${Date.now()}_${Math.random()}`,
          platform: "FACEBOOK",
          platformPageId: entry?.id || null,
        };
      }
    }

    const object = String(payload?.object || "").toLowerCase();
    return {
      messageId: `evt_${Date.now()}_${Math.random()}`,
      platform: object === "instagram" ? "INSTAGRAM" : object === "page" ? "FACEBOOK" : null,
      platformPageId: entry?.id || null,
    };
  }

  /**
   * Durable Meta ingest:
   * - Redis SETNX dedupe (fast path)
   * - Persist WebhookEvents row (best-effort durable record)
   * - Enqueue background processing
   */
  async ingestMetaWebhook(payload: any) {
    const redis = getRedisClient();
    const { messageId, platform, platformPageId } = this.extractMetaEventMeta(payload);

    const dedupKey = `meta:event:${messageId}`;
    const isNew = await redis.set(dedupKey, "1", "EX", 86400, "NX");
    if (!isNew) {
      logger.info(`Duplicate Meta event [${messageId}] silently ignored`);
      return { status: "DUPLICATE_EVENT_IGNORED", queued: false, messageId };
    }

    const payloadJson = JSON.stringify(payload || {});
    const payloadHash = sha256(payloadJson);
    let webhookEventId: string | null = null;

    try {
      const pool = await getDbPool();
      const req = pool.request();
      req.input("TenantId", null);
      req.input("ChannelMappingId", null);
      req.input("Source", "META");
      req.input("Platform", platform);
      req.input("PlatformPageId", platformPageId);
      req.input("ExternalEventId", messageId);
      req.input("SignatureValid", 1);
      req.input("Status", "QUEUED");
      req.input("PayloadHash", payloadHash);
      req.input("PayloadJson", payloadJson);
      const res = await req.query(`
        EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;
        INSERT INTO dbo.WebhookEvents (
          Id, TenantId, ChannelMappingId, Source, Platform, PlatformPageId,
          ExternalEventId, SignatureValid, Status, PayloadHash, PayloadJson, ReceivedAt
        )
        OUTPUT inserted.Id
        VALUES (
          NEWID(), @TenantId, @ChannelMappingId, @Source, @Platform, @PlatformPageId,
          @ExternalEventId, @SignatureValid, @Status, @PayloadHash, @PayloadJson, SYSUTCDATETIME()
        );
        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `);
      webhookEventId = res.recordset?.[0]?.Id || null;
    } catch (err: any) {
      // If unique constraint hits (race/duplicate) or table not yet migrated in some envs, continue with queueing
      logger.warn("Failed to persist Meta WebhookEvent row (continuing with queue)", {
        error: err?.message,
        messageId,
      });
    }

    await enqueueJob("webhook-ingestion", "meta-event-process", {
      webhookEventId,
      messageId,
      payload,
      receivedAt: new Date().toISOString(),
    });

    return { status: "EVENT_RECEIVED", queued: true, messageId, webhookEventId };
  }

  /**
   * Ingests MFS SMS notification and queues for TrxID reconciliation.
   * tenantId should be provided by trusted/internal integrations; unauthenticated
   * payloads without tenant attribution will be dead-lettered by the worker (safety).
   */
  async ingestMfsSms(
    sender: string,
    message: string,
    receivedAt?: string,
    tenantId?: string,
    gatewayHint?: "BKASH" | "NAGAD"
  ) {
    await enqueueJob("mfs-reconciliation", "mfs-sms-parse", {
      sender,
      message,
      tenantId: tenantId || null,
      gatewayHint: gatewayHint || null,
      receivedAt: receivedAt || new Date().toISOString(),
    });

    return { status: "SMS_QUEUED", queued: true, tenantAttributed: !!tenantId };
  }

  /**
   * Updates courier consignment tracking status and propagates to Order status
   */
  async updateCourierStatus(provider: string, data: any) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("Provider", provider.toUpperCase());
    req.input("Status", data.status.toUpperCase());
    req.input("TrackingCode", data.trackingCode || null);
    req.input("ConsignmentId", data.consignmentId || null);
    req.input("RemittanceStatus", data.remittanceStatus?.toUpperCase() || null);
    req.input("RemittedAmount", data.remittedAmount || 0);

    const updateRes = await req.query(`
      EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

      UPDATE dbo.CourierConsignments
      SET Status = @Status,
          RemittanceStatus = COALESCE(@RemittanceStatus, RemittanceStatus),
          RemittedAmount = COALESCE(@RemittedAmount, RemittedAmount)
      OUTPUT inserted.Id, inserted.OrderId, inserted.Status
      WHERE (TrackingCode = @TrackingCode OR ConsignmentId = @ConsignmentId)
        AND CourierName = @Provider;

      EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
    `);

    if (updateRes.recordset.length === 0) {
      throw new NotFoundError("Courier consignment not found for update", "CONSIGNMENT_NOT_FOUND");
    }

    const consignment = updateRes.recordset[0];

    // Propagate delivery status to linked order
    let orderStatus: string | null = null;
    if (consignment.Status === "DELIVERED") orderStatus = "DELIVERED";
    else if (consignment.Status === "RETURN_INITIATED") orderStatus = "RTO_INITIATED";
    else if (consignment.Status === "RETURN_RECEIVED") orderStatus = "RTO_RETURNED";

    if (orderStatus) {
      const orderReq = pool.request();
      orderReq.input("OrderId", consignment.OrderId);
      orderReq.input("OrderStatus", orderStatus);
      await orderReq.query(`
        EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;
        UPDATE dbo.Orders
        SET Status = @OrderStatus, UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @OrderId;
        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `);
    }

    return {
      consignmentId: consignment.Id,
      orderId: consignment.OrderId,
      status: consignment.Status,
      orderStatusUpdated: orderStatus,
    };
  }
}

export const webhooksService = new WebhooksService();

