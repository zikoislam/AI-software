/**
 * webhook.worker.ts — Durable Webhook Ingestion Worker
 *
 * - Consumes bull:webhook-ingestion:jobs
 * - Resolves tenant/channel mapping (FB/WA/Instagram), uses decrypted PageAccessToken (best-effort health/profile probe)
 * - Persists durable domain handoff: WebhookEvents status + InboundMessageDrafts (and Redis inbox for compatibility)
 * - Normalizes phone/address and records extracted metadata for downstream order/conversation workflows
 */

import { getRedisClient } from "../core/config/redis";
import { dequeueJob, enqueueDeadLetter } from "../core/utils/queue.service";
import { normalizeBdPhoneNumber } from "../modules/webhooks/normalizers/phone.normalizer";
import { addressNormalizer } from "../modules/webhooks/normalizers/address.normalizer";
import { integrationsService } from "../modules/integrations/integrations.service";
import { autoReplyService } from "../modules/meta/auto-reply.service";
import { commentToInboxService } from "../modules/meta/comment-to-inbox.service";
import { conversationsService } from "../modules/meta/conversations.service";
import { getDbPool } from "../database/connection";
import { logger } from "../core/utils/logger";

const QUEUE = "webhook-ingestion";

type MetaPlatform = "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";

async function safeFetchJson(url: string): Promise<{ ok: boolean; status: number; json?: any }> {
  const f: any = (globalThis as any).fetch;
  if (typeof f !== "function") return { ok: false, status: 0 };
  try {
    const res = await f(url);
    const text = await res.text();
    let json: any = undefined;
    try { json = text ? JSON.parse(text) : undefined; } catch {}
    return { ok: res.ok, status: res.status, json };
  } catch {
    return { ok: false, status: 0 };
  }
}

function extractMetaEvent(payload: any): {
  platform: MetaPlatform | null;
  platformPageId: string | null;
  senderId: string | null;
  externalMessageId: string | null;
  messageText: string;
  isTextMessage: boolean;
  isEcho: boolean;
  referral: any | null;
  isComment?: boolean;
  commentDetails?: {
    commentId: string;
    postId: string;
    senderName: string;
  } | null;
} {
  const entry = payload?.entry?.[0];
  const object = String(payload?.object || "").toLowerCase();
  const messaging = entry?.messaging?.[0];

  // Messenger / Instagram Messaging webhook shape
  if (messaging) {
    const platform: MetaPlatform = object === "instagram" ? "INSTAGRAM" : "FACEBOOK";
    const msg = messaging.message || {};
    const text = msg.text || messaging.postback?.title || "";
    const mid = msg.mid || messaging.postback?.mid || null;
    const isEcho = Boolean(msg.is_echo);
    const referral = messaging.referral || messaging.postback?.referral || null;
    return {
      platform,
      platformPageId: messaging.recipient?.id || entry?.id || null,
      senderId: messaging.sender?.id || null,
      externalMessageId: mid,
      messageText: typeof text === "string" ? text : "",
      isTextMessage: !!msg.text || !!messaging.postback,
      isEcho,
      referral,
      isComment: false,
    };
  }

  // Facebook Page Feed Comment webhook shape
  const change = entry?.changes?.[0];
  if (change?.field === "feed") {
    const val = change?.value;
    const isComment = val?.item === "comment" && val?.verb === "add";
    const isEcho = val?.sender_id === entry?.id;
    return {
      platform: "FACEBOOK",
      platformPageId: entry?.id || null,
      senderId: val?.sender_id || null,
      externalMessageId: val?.comment_id || null,
      messageText: typeof val?.message === "string" ? val.message : "",
      isTextMessage: !!val?.message,
      isEcho,
      referral: null,
      isComment,
      commentDetails: isComment
        ? {
            commentId: val?.comment_id,
            postId: val?.post_id,
            senderName: val?.sender_name || "",
          }
        : null,
    };
  }

  // WhatsApp Cloud API webhook shape
  const waValue = entry?.changes?.[0]?.value;
  if (waValue) {
    const msg = waValue.messages?.[0];
    const text = msg?.text?.body || "";
    return {
      platform: "WHATSAPP",
      platformPageId: waValue.metadata?.phone_number_id || null,
      senderId: msg?.from || null,
      externalMessageId: msg?.id || null,
      messageText: typeof text === "string" ? text : "",
      isTextMessage: msg?.type === "text" || !!text,
      isEcho: false,
      referral: msg?.referral || null,
      isComment: false,
    };
  }

  // Fallback
  return {
    platform: object === "instagram" ? "INSTAGRAM" : object === "page" ? "FACEBOOK" : object === "whatsapp_business_account" ? "WHATSAPP" : null,
    platformPageId: entry?.id || null,
    senderId: null,
    externalMessageId: null,
    messageText: "",
    isTextMessage: false,
    isEcho: false,
    referral: null,
    isComment: false,
  };
}

export class WebhookWorker {
  private isRunning = false;
  private loopPromise: Promise<void> | null = null;

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    logger.info("Starting Webhook Ingestion Background Worker (durable mode)...");
    this.loopPromise = this.processLoop();
  }

  stop() { this.isRunning = false; }

  private async processLoop() {
    while (this.isRunning) {
      try {
        const job = await dequeueJob(QUEUE);
        if (!job) {
          await new Promise((r) => setTimeout(r, 200));
          continue;
        }
        await this.handleJob(job);
      } catch (err: any) {
        logger.error(`Error in WebhookWorker loop: ${err.message}`);
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }

  private async updateWebhookEventStatus(webhookEventId: string | null | undefined, status: string, opts?: { tenantId?: string | null; channelMappingId?: string | null; errorMessage?: string | null; processed?: boolean }) {
    if (!webhookEventId) return;
    try {
      const pool = await getDbPool();
      const req = pool.request();
      req.input("Id", webhookEventId);
      req.input("Status", status);
      req.input("TenantId", opts?.tenantId || null);
      req.input("ChannelMappingId", opts?.channelMappingId || null);
      req.input("ErrorMessage", opts?.errorMessage || null);
      req.input("Processed", opts?.processed ? 1 : 0);
      await req.query(`
        EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;
        IF OBJECT_ID('dbo.WebhookEvents','U') IS NOT NULL
        BEGIN
          UPDATE dbo.WebhookEvents
          SET Status = @Status,
              TenantId = COALESCE(@TenantId, TenantId),
              ChannelMappingId = COALESCE(@ChannelMappingId, ChannelMappingId),
              ErrorMessage = @ErrorMessage,
              ProcessedAt = CASE WHEN @Processed = 1 THEN SYSUTCDATETIME() ELSE ProcessedAt END
          WHERE Id = @Id;
        END
        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `);
    } catch (err: any) {
      logger.warn("Failed to update WebhookEvent status", { webhookEventId, status, error: err?.message });
    }
  }

  private async persistInboundDraft(params: {
    tenantId: string;
    channelMappingId: string | null;
    webhookEventId: string | null;
    platform: MetaPlatform;
    platformPageId: string | null;
    senderId: string | null;
    externalMessageId: string | null;
    messageText: string;
    normalizedPhone: string | null;
    normalizedAddress: any;
    extracted: any;
  }): Promise<string | null> {
    try {
      const pool = await getDbPool();
      const req = pool.request();
      req.input("TenantId", params.tenantId);
      req.input("ChannelMappingId", params.channelMappingId);
      req.input("WebhookEventId", params.webhookEventId);
      req.input("Platform", params.platform);
      req.input("PlatformPageId", params.platformPageId);
      req.input("SenderId", params.senderId);
      req.input("ExternalMessageId", params.externalMessageId);
      req.input("MessageText", params.messageText);
      req.input("NormalizedPhone", params.normalizedPhone);
      req.input("NormalizedAddress", params.normalizedAddress ? JSON.stringify(params.normalizedAddress) : null);
      req.input("ExtractedJson", params.extracted ? JSON.stringify(params.extracted) : null);

      const res = await req.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

        IF OBJECT_ID('dbo.InboundMessageDrafts','U') IS NULL
        BEGIN
          SELECT CAST(NULL AS UNIQUEIDENTIFIER) AS Id;
        END
        ELSE
        BEGIN
          -- Idempotent by (TenantId, ExternalMessageId) when available
          IF @ExternalMessageId IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.InboundMessageDrafts WHERE TenantId = @TenantId AND ExternalMessageId = @ExternalMessageId
          )
          BEGIN
            UPDATE dbo.InboundMessageDrafts
            SET MessageText = COALESCE(@MessageText, MessageText),
                NormalizedPhone = COALESCE(@NormalizedPhone, NormalizedPhone),
                NormalizedAddress = COALESCE(@NormalizedAddress, NormalizedAddress),
                ExtractedJson = COALESCE(@ExtractedJson, ExtractedJson),
                UpdatedAt = SYSUTCDATETIME()
            OUTPUT inserted.Id
            WHERE TenantId = @TenantId AND ExternalMessageId = @ExternalMessageId;
          END
          ELSE
          BEGIN
            INSERT INTO dbo.InboundMessageDrafts (
              Id, TenantId, ChannelMappingId, WebhookEventId, Platform, PlatformPageId, SenderId,
              ExternalMessageId, MessageText, NormalizedPhone, NormalizedAddress, ExtractedJson,
              Status, CreatedAt, UpdatedAt
            )
            OUTPUT inserted.Id
            VALUES (
              NEWID(), @TenantId, @ChannelMappingId, @WebhookEventId, @Platform, @PlatformPageId, @SenderId,
              @ExternalMessageId, @MessageText, @NormalizedPhone, @NormalizedAddress, @ExtractedJson,
              N'NEW', SYSUTCDATETIME(), SYSUTCDATETIME()
            );
          END
        END
      `);
      return res.recordset?.[0]?.Id || null;
    } catch (err: any) {
      logger.warn("Failed to persist InboundMessageDraft", { error: err?.message, tenantId: params.tenantId });
      return null;
    }
  }

  private async updateChannelHealth(channelMappingId: string | null | undefined, tenantId: string | null | undefined, patch: { lastWebhook?: boolean; eventId?: string | null; tokenStatus?: string; tokenMessage?: string | null }) {
    if (!channelMappingId) return;
    try {
      const pool = await getDbPool();
      const req = pool.request();
      req.input("Id", channelMappingId);
      req.input("TenantId", tenantId || null);
      req.input("EventId", patch.eventId || null);
      req.input("SetLastWebhook", patch.lastWebhook ? 1 : 0);
      req.input("TokenStatus", patch.tokenStatus || null);
      req.input("TokenMessage", patch.tokenMessage || null);
      await req.query(`
        EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;
        UPDATE dbo.TenantPageMappings
        SET
          LastWebhookAt = CASE WHEN @SetLastWebhook = 1 THEN SYSUTCDATETIME() ELSE LastWebhookAt END,
          LastWebhookEventId = COALESCE(@EventId, LastWebhookEventId),
          TokenValidationStatus = COALESCE(@TokenStatus, TokenValidationStatus),
          TokenValidationMessage = COALESCE(@TokenMessage, TokenValidationMessage),
          UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @Id;
        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `);
    } catch (err: any) {
      logger.warn("Failed to update channel health metadata", { channelMappingId, error: err?.message });
    }
  }

  private async probeTokenHealth(mapping: any, senderId: string | null): Promise<{ ok: boolean; note: string; profile?: any }> {
    const token = mapping?.PageAccessTokenDecrypted || mapping?.PageAccessToken || null;
    if (!token) return { ok: false, note: "No page access token available for channel" };

    // Best-effort provider probe using decrypted/stored token (demonstrates token usage)
    try {
      if (mapping.Platform === "WHATSAPP") {
        const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(mapping.PlatformPageId)}?fields=id,display_phone_number&access_token=${encodeURIComponent(token)}`;
        const res = await safeFetchJson(url);
        return res.ok ? { ok: true, note: "WhatsApp token probe succeeded", profile: res.json } : { ok: false, note: "WhatsApp token probe failed" };
      }
      // FB/IG: try sender profile (may fail depending on permissions) else page self
      if (senderId) {
        const senderUrl = `https://graph.facebook.com/v20.0/${encodeURIComponent(senderId)}?fields=id,name&access_token=${encodeURIComponent(token)}`;
        const sres = await safeFetchJson(senderUrl);
        if (sres.ok) return { ok: true, note: "Sender profile probe succeeded", profile: sres.json };
      }
      const pageUrl = `https://graph.facebook.com/v20.0/${encodeURIComponent(mapping.PlatformPageId)}?fields=id,name&access_token=${encodeURIComponent(token)}`;
      const pres = await safeFetchJson(pageUrl);
      return pres.ok ? { ok: true, note: "Page token probe succeeded", profile: pres.json } : { ok: false, note: "Page token probe failed" };
    } catch {
      return { ok: false, note: "Token probe error" };
    }
  }

  async handleJob(job: any) {
    const redis = getRedisClient();
    const { webhookEventId = null, messageId = null, payload } = job?.data || {};
    logger.info("Processing webhook ingestion job", { jobId: job?.id, messageId, webhookEventId });

    try {
      await this.updateWebhookEventStatus(webhookEventId, "PROCESSING");

      const extracted = extractMetaEvent(payload);
      const platform = extracted.platform;
      const platformPageId = extracted.platformPageId;
      const senderId = extracted.senderId;
      const externalMessageId = extracted.externalMessageId || messageId;
      const messageText = extracted.messageText || "";

      let mapping: any = null;
      if (platform && platformPageId) {
        mapping = await integrationsService.getTenantByPlatformPage(platform, platformPageId);
      }

      const tenantId: string | null = mapping?.TenantId || null;
      const channelMappingId: string | null = mapping?.Id || null;

      // Use decrypted page access token for best-effort health/profile probe
      const tokenProbe = mapping ? await this.probeTokenHealth(mapping, senderId) : { ok: false, note: "No channel mapping resolved" };

      if (mapping) {
        await this.updateChannelHealth(channelMappingId, tenantId, {
          lastWebhook: true,
          eventId: externalMessageId,
          tokenStatus: mapping.HasAccessToken ? (tokenProbe.ok ? "VALID" : "UNKNOWN") : "MISSING",
          tokenMessage: tokenProbe.note,
        });
      }

      // Normalize phone/address from text (best-effort)
      let normalizedPhone: string | null = null;
      const phoneMatch = messageText.match(/(\+?880?1[3-9]\d{8}|01[3-9]\d{8}|[০-৯]{11})/);
      if (phoneMatch) {
        try { normalizedPhone = normalizeBdPhoneNumber(phoneMatch[0]); } catch (err: any) {
          logger.warn("Phone normalization failed", { raw: phoneMatch[0], error: err?.message });
        }
      }
      let normalizedAddress: any = null;
      if (messageText) {
        try { normalizedAddress = await addressNormalizer.normalizeAddress(messageText); } catch (err: any) {
          logger.warn("Address normalization failed", { error: err?.message });
        }
      }

      const processedAt = new Date().toISOString();
      const extractedMeta = {
        ...extracted,
        tokenProbe,
        hasAccessToken: !!mapping?.HasAccessToken,
        webhookEventId,
        processedAt,
      };

      let draftId: string | null = null;
      if (tenantId && platform) {
        // Durable domain handoff (DB)
        draftId = await this.persistInboundDraft({
          tenantId,
          channelMappingId,
          webhookEventId,
          platform,
          platformPageId,
          senderId,
          externalMessageId,
          messageText,
          normalizedPhone,
          normalizedAddress,
          extracted: extractedMeta,
        });

        // Trigger Comment-to-Inbox OR Standard Inbound Message Auto-Reply
        if (extracted.isComment && extracted.commentDetails && platformPageId && senderId) {
          try {
            const commentRes = await commentToInboxService.handleCommentEvent({
              tenantId,
              channelMappingId,
              platform: "FACEBOOK",
              platformPageId,
              postId: extracted.commentDetails.postId,
              commentId: extracted.commentDetails.commentId,
              senderId,
              senderName: extracted.commentDetails.senderName,
              commentText: messageText,
              isEcho: extracted.isEcho,
            });
            logger.info("Comment-to-Inbox trigger completed", {
              commentId: extracted.commentDetails.commentId,
              handled: commentRes.handled,
              reason: commentRes.reason,
            });
          } catch (commErr: any) {
            logger.warn("Comment-to-Inbox trigger error (non-fatal)", {
              error: commErr?.message,
              commentId: extracted.commentDetails?.commentId,
            });
          }
        } else if (platformPageId && senderId && messageText) {
          // Durable inbound copy in Inbox (thread upsert + message history) & 24h window tracking
          let threadId: string | null = null;
          let isWithin24h = true;
          try {
            threadId = await conversationsService.recordInboundMessage({
              tenantId,
              channelMappingId,
              inboundDraftId: draftId,
              platform: platform as any,
              platformPageId,
              customerSenderId: senderId,
              customerName: (extracted as any)?.senderName || null,
              customerPhone: normalizedPhone,
              externalMessageId,
              messageText,
            });
            isWithin24h = await conversationsService.isWithin24hWindow(tenantId, platform, senderId);
          } catch (inboxErr: any) {
            // Non-fatal: inbox logging should never block webhook processing
            logger.warn("Failed to record inbound message in conversation store", {
              draftId,
              error: inboxErr?.message,
            });
          }

          try {
            const autoReplyRes = await autoReplyService.processInboundMessage({
              tenantId,
              channelMappingId,
              platform: platform as any,
              platformPageId,
              customerSenderId: senderId,
              externalMessageId,
              messageText,
              isEcho: extracted?.isEcho || payload?.entry?.[0]?.messaging?.[0]?.message?.is_echo || false,
              referral: extracted?.referral || payload?.entry?.[0]?.messaging?.[0]?.referral || null,
              inboundDraftId: draftId,
              threadId,
              isWithin24h,
            });
            logger.info("Auto-reply trigger completed", {
              draftId,
              handled: autoReplyRes.handled,
              reason: autoReplyRes.reason,
            });
          } catch (autoErr: any) {
            logger.warn("Auto-reply trigger error (non-fatal)", {
              draftId,
              error: autoErr?.message,
            });
          }
        }
      }

      // Redis handoff for compatibility/fast consumers
      const handoff = {
        jobId: job?.id || null,
        webhookEventId,
        draftId,
        externalMessageId,
        platform,
        platformPageId,
        senderId,
        tenantId,
        channelMappingId,
        messageText,
        normalizedPhone,
        normalizedAddress,
        extracted: extractedMeta,
        status: !tenantId ? "UNMAPPED" : !messageText ? "NO_TEXT" : "NEW",
        processedAt,
      };
      const handoffJson = JSON.stringify(handoff);
      await redis.lpush("webhook:processed", handoffJson);
      await redis.ltrim("webhook:processed", 0, 999);
      if (tenantId) {
        await redis.lpush(`tenant:${tenantId}:webhook:inbox`, handoffJson);
        await redis.ltrim(`tenant:${tenantId}:webhook:inbox`, 0, 499);
        await redis.set(`tenant:${tenantId}:webhook:last_processed_at`, processedAt);
      } else {
        await redis.lpush("webhook:unmapped", handoffJson);
        await redis.ltrim("webhook:unmapped", 0, 499);
      }

      const finalStatus = !tenantId ? "IGNORED" : "PROCESSED";
      await this.updateWebhookEventStatus(webhookEventId, finalStatus, {
        tenantId, channelMappingId, processed: true,
        errorMessage: !tenantId ? "No active tenant mapping for platform/page" : null,
      });

      logger.info("Webhook job processed with durable handoff", {
        jobId: job?.id, webhookEventId, draftId, tenantId, platform, hasPhone: !!normalizedPhone, hasText: !!messageText,
      });
      return { status: finalStatus.toLowerCase(), draftId, tenantId, platform };
    } catch (err: any) {
      logger.error("Webhook job processing failed; dead-lettering", { jobId: job?.id, webhookEventId, error: err?.message });
      await this.updateWebhookEventStatus(webhookEventId, "FAILED", { errorMessage: err?.message, processed: true });
      await enqueueDeadLetter(QUEUE, { ...job, lastError: err?.message }, "processing_error");
      return { status: "dead_lettered", reason: "processing_error" };
    }
  }
}

export const webhookWorker = new WebhookWorker();



