/**
 * auto-reply.service.ts — Auto-Reply Coordinator with Flood Control & Human Handoff
 *
 * Implements:
 * 1. Echo and loop prevention
 * 2. Redis-based Flood Control (3s cooldown per customer sender ID)
 * 3. Human Handoff suppression (pauses bot when merchant staff is chatting)
 * 4. Multi-tenant AutoReplySettings resolution
 * 5. End-to-end dispatch through ProductMatcher and OutboundSender
 */

import { getDbPool } from "../../database/connection";
import { getRedisClient } from "../../core/config/redis";
import { logger } from "../../core/utils/logger";
import { productMatcherService } from "./product-matcher.service";
import { outboundSenderService } from "./outbound-sender.service";
import { conversationalCheckoutService } from "./conversational-checkout.service";

export interface TriggerAutoReplyParams {
  tenantId: string;
  channelMappingId: string | null;
  platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
  platformPageId: string;
  customerSenderId: string;
  externalMessageId: string | null;
  messageText: string;
  isEcho?: boolean;
  referral?: any;
  inboundDraftId?: string | null;
  threadId?: string | null;
  isWithin24h?: boolean;
}

export class AutoReplyService {
  /**
   * Evaluates inbound message and triggers automated reply if policy permits
   */
  async processInboundMessage(params: TriggerAutoReplyParams): Promise<{
    handled: boolean;
    reason: string;
    replyText?: string;
    metaMessageId?: string;
  }> {
    const {
      tenantId,
      channelMappingId,
      platform,
      platformPageId,
      customerSenderId,
      externalMessageId,
      messageText,
      isEcho = false,
      referral = null,
      inboundDraftId = null,
      threadId = null,
      isWithin24h = true,
    } = params;

    // 1. Echo Filter: never reply to messages sent by our own page
    if (isEcho) {
      logger.info("Ignoring echo message from page", { platform, customerSenderId });
      return { handled: false, reason: "ECHO_MESSAGE_IGNORED" };
    }

    if (!messageText || !customerSenderId) {
      return { handled: false, reason: "EMPTY_TEXT_OR_SENDER" };
    }

    const redis = getRedisClient();

    // 2. Idempotency per message ID (prevents re-replying on webhook retries)
    if (externalMessageId) {
      const dedupKey = `auto-reply:msg:${externalMessageId}`;
      const isNew = await redis.set(dedupKey, "1", "EX", 86400, "NX");
      if (!isNew) {
        logger.info("Auto-reply already sent for message ID", { externalMessageId });
        return { handled: false, reason: "MESSAGE_ALREADY_REPLIED" };
      }
    }

    // 3. Flood Control: max 1 auto-reply per 3 seconds per customer
    const floodKey = `auto-reply:flood:${platform}:${customerSenderId}`;
    const acquiredFloodLock = await redis.set(floodKey, "1", "EX", 3, "NX");
    if (!acquiredFloodLock) {
      logger.info("Flood control active for customer sender ID", { customerSenderId, platform });
      return { handled: false, reason: "FLOOD_CONTROL_ACTIVE" };
    }

    // 4. Check AutoReplySettings for Tenant / Channel
    const settings = await this.getAutoReplySettings(tenantId, channelMappingId, platform);
    if (settings && !settings.isEnabled) {
      logger.info("Auto-reply is disabled for channel/tenant", { tenantId, channelMappingId, platform });
      return { handled: false, reason: "AUTO_REPLY_DISABLED" };
    }

    // 5. Human-Handoff check: is merchant staff currently handling this customer?
    const isHandoffActive = await this.isHumanHandoffActive(tenantId, platform, customerSenderId);
    if (isHandoffActive) {
      logger.info("Customer is currently in Human-Handoff mode; suppressing auto-reply", {
        customerSenderId,
        platform,
      });
      return { handled: false, reason: "HUMAN_HANDOFF_ACTIVE" };
    }

    // 6. Conversational Checkout Engine (Order details parsing, summary card, & instant order confirmation)
    const checkoutResult = await conversationalCheckoutService.handleCheckout({
      tenantId,
      platform,
      customerSenderId,
      messageText,
    });

    if (checkoutResult.isCheckoutFlow && checkoutResult.replyText) {
      const sendResult = await outboundSenderService.sendMessage({
        tenantId,
        channelMappingId,
        platform,
        platformPageId,
        customerSenderId,
        messageText: checkoutResult.replyText,
        messageType: "AUTO_REPLY_RULE",
        matchedProductId: checkoutResult.orderCreated?.items?.[0]?.productId || null,
        inboundDraftId,
        threadId,
        isWithin24h,
        quickReplies: checkoutResult.quickReplies,
      });

      return {
        handled: sendResult.success,
        reason: sendResult.success ? "CHECKOUT_PROCESSED" : (sendResult.errorMessage || "SEND_FAILED"),
        replyText: checkoutResult.replyText,
        metaMessageId: sendResult.metaMessageId,
      };
    }

    // 7. Generate reply via ProductMatcher
    const matchResult = await productMatcherService.generateReply({
      tenantId,
      messageText,
      referral,
      replyMode: (settings?.replyMode as any) || "HYBRID",
      templates: {
        welcomeMessage: settings?.welcomeMessage,
        defaultPriceTemplate: settings?.defaultPriceTemplate,
        outOfStockMessage: settings?.outOfStockMessage,
        humanHandoffMessage: settings?.humanHandoffMessage,
      },
      knowledgeBase: {
        deliveryPolicy: settings?.deliveryPolicy,
        returnPolicy: settings?.returnPolicy,
        storeAddress: settings?.storeAddress,
        customFaqJson: settings?.customFaqJson,
        aiTone: settings?.aiTone,
      },
    });

    // 7. Dispatch reply via OutboundSender
    const sendResult = await outboundSenderService.sendMessage({
      tenantId,
      channelMappingId,
      platform,
      platformPageId,
      customerSenderId,
      messageText: matchResult.replyText,
      messageType: matchResult.messageType,
      matchedProductId: matchResult.matchedProduct?.productId || null,
      inboundDraftId,
      threadId,
      isWithin24h,
    });

    return {
      handled: sendResult.success,
      reason: sendResult.success ? "REPLIED_SUCCESSFULLY" : (sendResult.errorMessage || "SEND_FAILED"),
      replyText: matchResult.replyText,
      metaMessageId: sendResult.metaMessageId,
    };
  }

  /**
   * Fetches AutoReplySettings from database (channel-specific or tenant-default fallback)
   */
  private async getAutoReplySettings(
    tenantId: string,
    channelMappingId: string | null,
    platform: string
  ): Promise<{
    isEnabled: boolean;
    replyMode: string;
    welcomeMessage: string | null;
    defaultPriceTemplate: string | null;
    outOfStockMessage: string | null;
    humanHandoffMessage: string | null;
    deliveryPolicy?: string | null;
    returnPolicy?: string | null;
    storeAddress?: string | null;
    customFaqJson?: string | null;
    aiTone?: "FRIENDLY" | "PROFESSIONAL" | "DIRECT" | null;
  } | null> {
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
          DeliveryPolicy,
          ReturnPolicy,
          StoreAddress,
          CustomFaqJson,
          AiTone
        FROM dbo.AutoReplySettings
        WHERE TenantId = @TenantId
          AND (
            ChannelMappingId = @ChannelMappingId 
            OR (ChannelMappingId IS NULL AND (Platform = @Platform OR Platform IS NULL))
          )
        ORDER BY CASE WHEN ChannelMappingId IS NOT NULL THEN 1 ELSE 2 END ASC;

        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `);

      const row = res.recordset?.[0];
      if (!row) {
        // Default settings if no row exists in DB
        return {
          isEnabled: true,
          replyMode: "HYBRID",
          welcomeMessage: null,
          defaultPriceTemplate: null,
          outOfStockMessage: null,
          humanHandoffMessage: null,
          deliveryPolicy: null,
          returnPolicy: null,
          storeAddress: null,
          customFaqJson: null,
          aiTone: "FRIENDLY",
        };
      }

      return {
        isEnabled: Boolean(row.IsEnabled),
        replyMode: row.ReplyMode || "HYBRID",
        welcomeMessage: row.WelcomeMessage || null,
        defaultPriceTemplate: row.DefaultPriceTemplate || null,
        outOfStockMessage: row.OutOfStockMessage || null,
        humanHandoffMessage: row.HumanHandoffMessage || null,
        deliveryPolicy: row.DeliveryPolicy || null,
        returnPolicy: row.ReturnPolicy || null,
        storeAddress: row.StoreAddress || null,
        customFaqJson: row.CustomFaqJson || null,
        aiTone: row.AiTone || "FRIENDLY",
      };
    } catch (err: any) {
      logger.warn("Failed to fetch AutoReplySettings; defaulting to active", { error: err?.message, tenantId });
      return {
        isEnabled: true,
        replyMode: "HYBRID",
        welcomeMessage: null,
        defaultPriceTemplate: null,
        outOfStockMessage: null,
        humanHandoffMessage: null,
        deliveryPolicy: null,
        returnPolicy: null,
        storeAddress: null,
        customFaqJson: null,
        aiTone: "FRIENDLY",
      };
    }
  }

  /**
   * Checks whether the customer conversation is in human-handoff mode
   */
  private async isHumanHandoffActive(
    tenantId: string,
    platform: string,
    customerSenderId: string
  ): Promise<boolean> {
    try {
      const pool = await getDbPool();
      const req = pool.request();
      req.input("TenantId", tenantId);
      req.input("Platform", platform);
      req.input("CustomerSenderId", customerSenderId);

      const res = await req.query(`
        EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

        SELECT IsHumanHandoff, HandoffUntil 
        FROM dbo.ConversationThreads
        WHERE TenantId = @TenantId 
          AND Platform = @Platform 
          AND CustomerSenderId = @CustomerSenderId;

        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `);

      const row = res.recordset?.[0];
      if (!row || !row.IsHumanHandoff) return false;

      // If handoff has an expiry timestamp, check if it has elapsed
      if (row.HandoffUntil && new Date(row.HandoffUntil) < new Date()) {
        return false;
      }

      return true;
    } catch {
      return false;
    }
  }
}

export const autoReplyService = new AutoReplyService();
