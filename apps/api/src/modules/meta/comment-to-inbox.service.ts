/**
 * comment-to-inbox.service.ts — Facebook Page Post Comment-to-Messenger Automation
 *
 * Implements:
 * 1. Meta Graph API Feed Comment Webhook ingestion
 * 2. Instant Public Comment Reply (doubles post comment count for Meta algorithmic reach boost)
 * 3. Instant Private Reply into Customer's Messenger (via recipient: { comment_id })
 * 4. Product matching from comment text & live catalog price resolution
 * 5. Redis deduplication to avoid duplicate replies on webhook retries
 * 6. Multi-tenant token resolution & audit logging
 */

import { getDbPool } from "../../database/connection";
import { getRedisClient } from "../../core/config/redis";
import { logger } from "../../core/utils/logger";
import { integrationsService } from "../integrations/integrations.service";
import { productMatcherService } from "./product-matcher.service";

export interface CommentEventParams {
  tenantId?: string | null;
  channelMappingId?: string | null;
  platform: "FACEBOOK" | "INSTAGRAM";
  platformPageId: string;
  postId: string;
  commentId: string;
  senderId: string;
  senderName: string;
  commentText: string;
  isEcho?: boolean;
}

export interface CommentHandleResult {
  handled: boolean;
  reason: string;
  publicReplyId?: string;
  privateMessageId?: string;
  publicReplyText?: string;
  privateReplyText?: string;
}

export class CommentToInboxService {
  private readonly COMMENT_DEDUP_TTL = 604800; // 7 days in seconds

  /**
   * Main entry point: Processes a post comment event, sends public reply + private message
   */
  async handleCommentEvent(params: CommentEventParams): Promise<CommentHandleResult> {
    const {
      platform,
      platformPageId,
      postId,
      commentId,
      senderId,
      senderName,
      commentText,
      isEcho = false,
    } = params;

    // 1. Echo Filter: Ignore comments created by the page itself
    if (isEcho || senderId === platformPageId) {
      logger.info("Ignoring comment from page's own ID (echo filter)", { platformPageId, senderId, commentId });
      return { handled: false, reason: "ECHO_PAGE_COMMENT_IGNORED" };
    }

    if (!commentId || !platformPageId) {
      return { handled: false, reason: "MISSING_COMMENT_OR_PAGE_ID" };
    }

    const redis = getRedisClient();

    // 2. Deduplication check: Avoid replying multiple times to the same comment
    const dedupKey = `meta:comment:${commentId}`;
    const isNew = await redis.set(dedupKey, "1", "EX", this.COMMENT_DEDUP_TTL, "NX");
    if (!isNew) {
      logger.info("Comment already processed previously; ignoring duplicate", { commentId });
      return { handled: false, reason: "COMMENT_ALREADY_PROCESSED" };
    }

    // 3. Resolve Channel Mapping & Decrypted Token
    const mapping = await integrationsService.getTenantByPlatformPage(platform, platformPageId);
    if (!mapping) {
      logger.warn("No active channel mapping found for platform page", { platform, platformPageId });
      return { handled: false, reason: "NO_ACTIVE_CHANNEL_MAPPING" };
    }

    const tenantId = mapping.TenantId;
    const channelMappingId = mapping.Id;
    const pageAccessToken = mapping.PageAccessTokenDecrypted || mapping.PageAccessToken;

    if (!pageAccessToken) {
      logger.error("No decrypted Page Access Token available for comment automation", { tenantId, platformPageId });
      return { handled: false, reason: "MISSING_PAGE_ACCESS_TOKEN" };
    }

    // 4. Fetch Tenant Auto-Reply Settings
    const settings = await this.getTenantAutoReplySettings(tenantId, channelMappingId, platform);
    if (settings && settings.isEnabled === false) {
      logger.info("Auto-reply is disabled for tenant/channel", { tenantId, channelMappingId });
      return { handled: false, reason: "AUTO_REPLY_DISABLED" };
    }

    // 5. Match Product & Generate Private Message Content
    const cleanComment = (commentText || "").trim();
    const matchResult = await productMatcherService.generateReply({
      tenantId,
      messageText: cleanComment || "price",
      replyMode: (settings?.replyMode as any) || "HYBRID",
      templates: {
        welcomeMessage: settings?.welcomeMessage,
        defaultPriceTemplate: settings?.defaultPriceTemplate,
        outOfStockMessage: settings?.outOfStockMessage,
        humanHandoffMessage: settings?.humanHandoffMessage,
      },
    });

    const customerGreeting = senderName ? `প্রিয় ${senderName}, ` : "ধন্যবাদ! ";
    const privateReplyText =
      `${customerGreeting}আমাদের পোস্টে কমেন্ট করার জন্য ধন্যবাদ।\n\n` +
      `${matchResult.replyText}\n\n` +
      `📦 চ্যাট থেকেই সরাসরি অর্ডার করতে এখনই আপনার সাইজ, নাম, মোবাইল নম্বর ও ডেলিভারি ঠিকানা লিখে এই মেসেজে রিপ্লাই দিন!`;

    const publicReplyText = settings?.publicCommentTemplate ||
      `ধন্যবাদ ${senderName ? "@" + senderName : ""}! বিস্তারিত তথ্য ও অফার মূল্য আপনার ইনবক্সে পাঠিয়ে দিয়েছি। অনুগ্রহ করে ইনবক্স চেক করুন। 😊`;

    // 6. Action 1: Public Reply on the Comment (Doubles comment count for Meta Algorithm boost!)
    const publicResult = await this.sendPublicCommentReply({
      pageAccessToken,
      commentId,
      message: publicReplyText,
    });

    // 7. Action 2: Send Private Message into Messenger (via recipient: { comment_id })
    const privateResult = await this.sendPrivateReplyToComment({
      pageAccessToken,
      commentId,
      messageText: privateReplyText,
    });

    // 8. Log Outbound Messages in Database
    await this.logOutboundMessages({
      tenantId,
      channelMappingId,
      platform,
      platformPageId,
      senderId,
      commentId,
      postId,
      publicReplyText,
      privateReplyText,
      publicReplyId: publicResult.replyCommentId,
      privateMessageId: privateResult.metaMessageId,
      matchedProductId: matchResult.matchedProduct?.productId || null,
      privateSuccess: privateResult.ok,
      publicSuccess: publicResult.ok,
    });

    logger.info("Comment-to-Inbox processing finished", {
      commentId,
      postId,
      senderId,
      publicSuccess: publicResult.ok,
      privateSuccess: privateResult.ok,
    });

    return {
      handled: true,
      reason: "COMMENT_PROCESSED_SUCCESSFULLY",
      publicReplyId: publicResult.replyCommentId,
      privateMessageId: privateResult.metaMessageId,
      publicReplyText,
      privateReplyText,
    };
  }

  /**
   * Posts a public comment reply under the customer's comment
   * Endpoint: POST https://graph.facebook.com/v20.0/{comment_id}/comments
   */
  async sendPublicCommentReply(opts: {
    pageAccessToken: string;
    commentId: string;
    message: string;
  }): Promise<{ ok: boolean; replyCommentId?: string; error?: string }> {
    const f: any = (globalThis as any).fetch;
    if (typeof f !== "function") {
      return { ok: false, error: "Global fetch not available" };
    }

    const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(opts.commentId)}/comments?access_token=${encodeURIComponent(opts.pageAccessToken)}`;

    try {
      const res = await f(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: opts.message }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        logger.warn("Meta Public Comment Reply failed", { status: res.status, error: data?.error, commentId: opts.commentId });
        return { ok: false, error: data?.error?.message || `HTTP ${res.status}` };
      }

      return { ok: true, replyCommentId: data?.id || `pub_${Date.now()}` };
    } catch (err: any) {
      logger.error("Network error during Public Comment Reply", { error: err?.message, commentId: opts.commentId });
      return { ok: false, error: err?.message };
    }
  }

  /**
   * Sends a private message to the commenter's Messenger
   * Endpoint: POST https://graph.facebook.com/v20.0/me/messages
   * Body: { recipient: { comment_id: "<id>" }, message: { text: "..." }, messaging_type: "RESPONSE" }
   */
  async sendPrivateReplyToComment(opts: {
    pageAccessToken: string;
    commentId: string;
    messageText: string;
  }): Promise<{ ok: boolean; metaMessageId?: string; error?: string }> {
    const f: any = (globalThis as any).fetch;
    if (typeof f !== "function") {
      return { ok: false, error: "Global fetch not available" };
    }

    const url = `https://graph.facebook.com/v20.0/me/messages?access_token=${encodeURIComponent(opts.pageAccessToken)}`;

    const bodyPayload = {
      recipient: {
        comment_id: opts.commentId,
      },
      message: {
        text: opts.messageText,
      },
      messaging_type: "RESPONSE",
    };

    try {
      const res = await f(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        logger.warn("Meta Private Reply to comment failed", { status: res.status, error: data?.error, commentId: opts.commentId });
        return { ok: false, error: data?.error?.message || `HTTP ${res.status}` };
      }

      return {
        ok: true,
        metaMessageId: data?.message_id || data?.recipient_id || `priv_${Date.now()}`,
      };
    } catch (err: any) {
      logger.error("Network error during Private Reply to comment", { error: err?.message, commentId: opts.commentId });
      return { ok: false, error: err?.message };
    }
  }

  /**
   * Fetches AutoReplySettings from database (best effort)
   */
  private async getTenantAutoReplySettings(
    tenantId: string,
    channelMappingId: string | null,
    platform: string
  ): Promise<any | null> {
    try {
      const pool = await getDbPool();
      const req = pool.request();
      req.input("TenantId", tenantId);
      req.input("ChannelMappingId", channelMappingId || null);
      req.input("Platform", platform);

      const res = await req.query(`
        EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

        SELECT TOP 1
          IsEnabled,
          ReplyMode,
          WelcomeMessage,
          DefaultPriceTemplate,
          OutOfStockMessage,
          HumanHandoffMessage,
          TRY_CAST(CommentReplyEnabled AS BIT) AS CommentReplyEnabled,
          PublicCommentTemplate
        FROM dbo.AutoReplySettings
        WHERE TenantId = @TenantId
          AND (
            ChannelMappingId = @ChannelMappingId 
            OR (ChannelMappingId IS NULL AND (Platform = @Platform OR Platform IS NULL))
          )
        ORDER BY CASE WHEN ChannelMappingId IS NOT NULL THEN 1 ELSE 2 END ASC;

        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `);

      return res.recordset?.[0] || null;
    } catch {
      return null;
    }
  }

  /**
   * Logs outbound message actions to dbo.ConversationMessages
   */
  private async logOutboundMessages(params: {
    tenantId: string;
    channelMappingId: string | null;
    platform: string;
    platformPageId: string;
    senderId: string;
    commentId: string;
    postId: string;
    publicReplyText: string;
    privateReplyText: string;
    publicReplyId?: string;
    privateMessageId?: string;
    matchedProductId?: string | null;
    privateSuccess: boolean;
    publicSuccess: boolean;
  }): Promise<void> {
    try {
      const pool = await getDbPool();
      const req = pool.request();
      req.input("TenantId", params.tenantId);
      req.input("ChannelMappingId", params.channelMappingId);
      req.input("Platform", params.platform);
      req.input("PlatformPageId", params.platformPageId);
      req.input("CustomerSenderId", params.senderId);
      req.input("PrivateText", params.privateReplyText);
      req.input("PrivateMetaId", params.privateMessageId || null);
      req.input("PrivateStatus", params.privateSuccess ? "SENT" : "FAILED");
      req.input("MatchedProductId", params.matchedProductId || null);

      await req.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

        -- 1. Ensure conversation thread exists for this customer
        DECLARE @ThreadId UNIQUEIDENTIFIER;
        SELECT TOP 1 @ThreadId = Id 
        FROM dbo.ConversationThreads
        WHERE TenantId = @TenantId AND Platform = @Platform AND CustomerSenderId = @CustomerSenderId;

        IF @ThreadId IS NULL
        BEGIN
          SET @ThreadId = NEWID();
          INSERT INTO dbo.ConversationThreads (
            Id, TenantId, ChannelMappingId, Platform, PlatformPageId, CustomerSenderId,
            CustomerName, LastMessagePreview, LastOutboundAt, UpdatedAt
          )
          VALUES (
            @ThreadId, @TenantId, @ChannelMappingId, @Platform, @PlatformPageId, @CustomerSenderId,
            N'Post Commenter', SUBSTRING(@PrivateText, 1, 200), SYSUTCDATETIME(), SYSUTCDATETIME()
          );
        END
        ELSE
        BEGIN
          UPDATE dbo.ConversationThreads
          SET LastMessagePreview = SUBSTRING(@PrivateText, 1, 200),
              LastOutboundAt = SYSUTCDATETIME(),
              UpdatedAt = SYSUTCDATETIME()
          WHERE Id = @ThreadId;
        END

        -- 2. Insert Private Message Log
        INSERT INTO dbo.ConversationMessages (
          TenantId, ThreadId, ChannelMappingId, Direction, Platform, PlatformPageId,
          CustomerSenderId, MessageText, MessageType, DeliveryStatus, MetaMessageId,
          MatchedProductId
        )
        VALUES (
          @TenantId, @ThreadId, @ChannelMappingId, N'OUTBOUND', @Platform, @PlatformPageId,
          @CustomerSenderId, @PrivateText, N'AUTO_REPLY_RULE', @PrivateStatus, @PrivateMetaId,
          @MatchedProductId
        );
      `);
    } catch (err: any) {
      logger.warn("Failed to log Comment-to-Inbox messages in DB", { error: err?.message, commentId: params.commentId });
    }
  }
}

export const commentToInboxService = new CommentToInboxService();
