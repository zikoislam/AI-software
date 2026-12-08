/**
 * outbound-sender.service.ts — Unified Meta Outbound Sender
 *
 * Implements:
 * 1. Facebook Messenger (POST /v20.0/me/messages) using decrypted PageAccessToken
 * 2. WhatsApp Cloud API (POST /v20.0/{phone_number_id}/messages)
 * 3. 24-hour Standard Messaging Window policy management
 * 4. Human-Agent tag & template fallbacks
 * 5. Durable logging in dbo.ConversationMessages and dbo.ConversationThreads
 */

import { getDbPool } from "../../database/connection";
import { logger } from "../../core/utils/logger";
import { env } from "../../core/config/env";
import { integrationsService } from "../integrations/integrations.service";

export interface OutboundSendParams {
  tenantId: string;
  channelMappingId?: string | null;
  platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
  platformPageId: string;
  customerSenderId: string; // PSID for Facebook / Phone for WhatsApp
  messageText: string;
  messageType?: "AUTO_REPLY_RULE" | "AUTO_REPLY_AI" | "MANUAL_CSR" | "TEMPLATE";
  matchedProductId?: string | null;
  inboundDraftId?: string | null;
  threadId?: string | null;
  isWithin24h?: boolean;
  overrideTag?: string; // e.g. "HUMAN_AGENT", "POST_PURCHASE_UPDATE"
  quickReplies?: Array<{ title: string; payload: string }>;
}

export interface OutboundSendResult {
  success: boolean;
  metaMessageId?: string;
  recipientId?: string;
  errorMessage?: string;
  policyWarning?: string;
  conversationMessageId?: string;
}

export class OutboundSenderService {
  /**
   * Primary entry point: sends outbound message across Facebook Messenger or WhatsApp
   */
  async sendMessage(params: OutboundSendParams): Promise<OutboundSendResult> {
    const {
      tenantId,
      platform,
      platformPageId,
      customerSenderId,
      messageText,
      messageType = "AUTO_REPLY_RULE",
      matchedProductId = null,
      inboundDraftId = null,
    } = params;

    logger.info("Preparing outbound message", {
      tenantId,
      platform,
      platformPageId,
      customerSenderId,
      messageType,
    });

    // 1. Resolve channel mapping & decrypted token
    const mapping = await integrationsService.getTenantByPlatformPage(platform, platformPageId);
    const token = mapping?.PageAccessTokenDecrypted || mapping?.PageAccessToken || null;
    const channelMappingId = params.channelMappingId || mapping?.Id || null;

    if (!token) {
      const err = `No active decrypted access token available for ${platform} channel [${platformPageId}]`;
      logger.error(err, { tenantId, platformPageId });
      await this.logMessageInDb({
        ...params,
        channelMappingId,
        deliveryStatus: "FAILED",
        errorMessage: err,
      });
      return { success: false, errorMessage: err };
    }

    // 2. Dispatch to specific platform adapter
    let sendResult: { ok: boolean; metaMessageId?: string; error?: string; policyWarning?: string };

    if (platform === "FACEBOOK" || platform === "INSTAGRAM") {
      sendResult = await this.sendFacebookMessengerMessage({
        pageAccessToken: token,
        recipientPsid: customerSenderId,
        text: messageText,
        isWithin24h: params.isWithin24h ?? true,
        tag: params.overrideTag,
        quickReplies: params.quickReplies,
      });
    } else if (platform === "WHATSAPP") {
      const isWithin = params.isWithin24h ?? true;
      const templateName = env.WHATSAPP_AUTO_REPLY_TEMPLATE;
      if (!isWithin && templateName) {
        // Out-of-window: pre-approved template is mandatory (free text is rejected by WhatsApp)
        sendResult = await this.sendWhatsAppTemplateMessage({
          systemAccessToken: token,
          phoneNumberId: platformPageId,
          recipientPhone: customerSenderId,
          templateName,
          languageCode: env.WHATSAPP_AUTO_REPLY_TEMPLATE_LANGUAGE || "en",
        });
      } else if (!isWithin && !templateName) {
        const err = "Outside WhatsApp 24h customer service window; set WHATSAPP_AUTO_REPLY_TEMPLATE to an approved template name to enable outbound auto-reply in this state.";
        logger.warn("WhatsApp out-of-window auto-reply suppressed", { tenantId, platformPageId, customerSenderId });
        await this.logMessageInDb({
          ...params,
          channelMappingId,
          deliveryStatus: "FAILED",
          errorMessage: err,
        });
        return { success: false, errorMessage: err, policyWarning: "WHATSAPP_24H_WINDOW_EXPIRED" };
      } else {
        sendResult = await this.sendWhatsAppMessage({
          systemAccessToken: token,
          phoneNumberId: platformPageId,
          recipientPhone: customerSenderId,
          text: messageText,
        });
      }
    } else {
      sendResult = { ok: false, error: `Unsupported platform ${platform}` };
    }

    // 3. Persist in conversation thread & message history
    const messageId = await this.logMessageInDb({
      ...params,
      channelMappingId,
      metaMessageId: sendResult.metaMessageId || null,
      deliveryStatus: sendResult.ok ? "SENT" : "FAILED",
      errorMessage: sendResult.error || null,
    });

    return {
      success: sendResult.ok,
      metaMessageId: sendResult.metaMessageId,
      recipientId: customerSenderId,
      errorMessage: sendResult.error,
      policyWarning: sendResult.policyWarning,
      conversationMessageId: messageId || undefined,
    };
  }

  /**
   * Facebook Messenger Graph API sender
   * Endpoint: POST https://graph.facebook.com/v20.0/me/messages
   */
  private async sendFacebookMessengerMessage(opts: {
    pageAccessToken: string;
    recipientPsid: string;
    text: string;
    isWithin24h: boolean;
    tag?: string;
    quickReplies?: Array<{ title: string; payload: string }>;
  }): Promise<{ ok: boolean; metaMessageId?: string; error?: string; policyWarning?: string }> {
    const f: any = (globalThis as any).fetch;
    if (typeof f !== "function") {
      return { ok: false, error: "Global fetch not available in runtime" };
    }

    const url = `https://graph.facebook.com/v20.0/me/messages?access_token=${encodeURIComponent(opts.pageAccessToken)}`;

    const bodyPayload: any = {
      recipient: { id: opts.recipientPsid },
      message: { text: opts.text },
    };

    if (opts.quickReplies && opts.quickReplies.length > 0) {
      bodyPayload.message.quick_replies = opts.quickReplies.map((qr) => ({
        content_type: "text",
        title: qr.title.substring(0, 20),
        payload: qr.payload.substring(0, 1000),
      }));
    }

    if (opts.isWithin24h) {
      bodyPayload.messaging_type = "RESPONSE";
    } else {
      // 24-hour window expired: use Message Tag (default HUMAN_AGENT)
      bodyPayload.messaging_type = "MESSAGE_TAG";
      bodyPayload.tag = opts.tag || "HUMAN_AGENT";
    }

    try {
      const res = await f(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const metaError = data?.error;
        let errorDesc = metaError?.message || `Meta API HTTP ${res.status}`;
        let policyWarning: string | undefined = undefined;

        // Code 10 / subcode 2018001 / 2018065: Outside 24-hour messaging window
        if (metaError?.code === 10 || metaError?.error_subcode === 2018001) {
          policyWarning = "Outside Meta 24-hour messaging window. Requires HUMAN_AGENT tag or user interaction.";
          errorDesc = `24h Policy Exceeded: ${errorDesc}`;
        }
        // Dev Mode restriction (App not Live and recipient is not Tester/Admin)
        if (metaError?.code === 230 || metaError?.message?.includes("development mode")) {
          policyWarning = "App is in Meta Development Mode: messages only deliver to app Admins/Developers/Testers.";
        }

        logger.warn("Facebook Graph API send failed", {
          status: res.status,
          metaError,
          recipientPsid: opts.recipientPsid,
        });

        return { ok: false, error: errorDesc, policyWarning };
      }

      return {
        ok: true,
        metaMessageId: data?.message_id || data?.recipient_id || `fb_sent_${Date.now()}`,
      };
    } catch (err: any) {
      logger.error("Exception sending Facebook message", { error: err?.message });
      return { ok: false, error: err?.message || "Network exception sending to Facebook" };
    }
  }

  /**
   * WhatsApp Cloud API — approved template message sender (required outside 24h CSW)
   * Endpoint: POST https://graph.facebook.com/v20.0/{phone_number_id}/messages
   */
  private async sendWhatsAppTemplateMessage(opts: {
    systemAccessToken: string;
    phoneNumberId: string;
    recipientPhone: string;
    templateName: string;
    languageCode: string;
  }): Promise<{ ok: boolean; metaMessageId?: string; error?: string; policyWarning?: string }> {
    const f: any = (globalThis as any).fetch;
    if (typeof f !== "function") {
      return { ok: false, error: "Global fetch not available in runtime" };
    }

    const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(opts.phoneNumberId)}/messages`;
    const sanitizedTo = opts.recipientPhone.replace(/\D/g, "");

    const bodyPayload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: sanitizedTo,
      type: "template",
      template: {
        name: opts.templateName,
        language: { code: opts.languageCode },
      },
    };

    try {
      const res = await f(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${opts.systemAccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const metaError = data?.error;
        return {
          ok: false,
          error: metaError?.message || `WhatsApp template send HTTP ${res.status}`,
        };
      }

      const waMessageId = data?.messages?.[0]?.id || `wa_tpl_sent_${Date.now()}`;
      return { ok: true, metaMessageId: waMessageId, policyWarning: "WHATSAPP_TEMPLATE_SENT_OUTSIDE_24H" };
    } catch (err: any) {
      logger.error("Exception sending WhatsApp template message", { error: err?.message });
      return { ok: false, error: err?.message || "Network exception sending WhatsApp template" };
    }
  }

  /**
   * WhatsApp Cloud API sender
   * Endpoint: POST https://graph.facebook.com/v20.0/{phone_number_id}/messages
   */
  private async sendWhatsAppMessage(opts: {
    systemAccessToken: string;
    phoneNumberId: string;
    recipientPhone: string;
    text: string;
  }): Promise<{ ok: boolean; metaMessageId?: string; error?: string; policyWarning?: string }> {
    const f: any = (globalThis as any).fetch;
    if (typeof f !== "function") {
      return { ok: false, error: "Global fetch not available in runtime" };
    }

    const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(opts.phoneNumberId)}/messages`;

    // Strip leading '+' or non-digit chars for WhatsApp API 'to' field
    const sanitizedTo = opts.recipientPhone.replace(/\D/g, "");

    const bodyPayload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: sanitizedTo,
      type: "text",
      text: {
        preview_url: false,
        body: opts.text,
      },
    };

    try {
      const res = await f(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${opts.systemAccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const metaError = data?.error;
        let errorDesc = metaError?.message || `WhatsApp API HTTP ${res.status}`;
        let policyWarning: string | undefined = undefined;

        // WhatsApp 24-hour customer service window expired (requires pre-approved template message)
        if (metaError?.code === 131047 || metaError?.title?.includes("24 hour")) {
          policyWarning = "Outside WhatsApp 24-hour service window. Customer must initiate chat or use Template Message.";
          errorDesc = `24h Window Expired: ${errorDesc}`;
        }

        logger.warn("WhatsApp Cloud API send failed", {
          status: res.status,
          metaError,
          recipientPhone: opts.recipientPhone,
        });

        return { ok: false, error: errorDesc, policyWarning };
      }

      const waMessageId = data?.messages?.[0]?.id || `wa_sent_${Date.now()}`;
      return {
        ok: true,
        metaMessageId: waMessageId,
      };
    } catch (err: any) {
      logger.error("Exception sending WhatsApp message", { error: err?.message });
      return { ok: false, error: err?.message || "Network exception sending to WhatsApp" };
    }
  }

  /**
   * Logs conversation thread & outbound message in database (RLS bypassed for worker)
   */
  private async logMessageInDb(params: OutboundSendParams & {
    deliveryStatus: "SENT" | "FAILED" | "QUEUED";
    metaMessageId?: string | null;
    errorMessage?: string | null;
  }): Promise<string | null> {
    try {
      const pool = await getDbPool();

      // 1. Ensure Conversation Thread exists or update it
      const threadReq = pool.request();
      threadReq.input("TenantId", params.tenantId);
      threadReq.input("ChannelMappingId", params.channelMappingId || null);
      threadReq.input("Platform", params.platform);
      threadReq.input("PlatformPageId", params.platformPageId || null);
      threadReq.input("CustomerSenderId", params.customerSenderId);
      threadReq.input("LastMessageText", params.messageText);
      threadReq.input("DeliveryStatus", params.deliveryStatus);

      const threadRes = await threadReq.query(`
        EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

        DECLARE @ThreadId UNIQUEIDENTIFIER;

        SELECT @ThreadId = Id 
        FROM dbo.ConversationThreads
        WHERE TenantId = @TenantId 
          AND Platform = @Platform 
          AND CustomerSenderId = @CustomerSenderId;

        IF @ThreadId IS NULL
        BEGIN
          SET @ThreadId = NEWID();
          INSERT INTO dbo.ConversationThreads (
            Id, TenantId, ChannelMappingId, Platform, PlatformPageId, CustomerSenderId,
            LastMessageText, LastMessageDirection, LastOutboundAt, Status, CreatedAt, UpdatedAt
          ) VALUES (
            @ThreadId, @TenantId, @ChannelMappingId, @Platform, @PlatformPageId, @CustomerSenderId,
            @LastMessageText, N'OUTBOUND', SYSUTCDATETIME(), N'OPEN', SYSUTCDATETIME(), SYSUTCDATETIME()
          );
        END
        ELSE
        BEGIN
          UPDATE dbo.ConversationThreads
          SET LastMessageText = @LastMessageText,
              LastMessageDirection = N'OUTBOUND',
              LastOutboundAt = SYSUTCDATETIME(),
              UpdatedAt = SYSUTCDATETIME()
          WHERE Id = @ThreadId;
        END

        SELECT @ThreadId AS ThreadId;
        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `);

      const threadId = threadRes.recordset?.[0]?.ThreadId || null;

      // 2. Insert into dbo.ConversationMessages
      const msgReq = pool.request();
      msgReq.input("TenantId", params.tenantId);
      msgReq.input("ThreadId", threadId);
      msgReq.input("ChannelMappingId", params.channelMappingId || null);
      msgReq.input("InboundDraftId", params.inboundDraftId || null);
      msgReq.input("Platform", params.platform);
      msgReq.input("PlatformPageId", params.platformPageId || null);
      msgReq.input("CustomerSenderId", params.customerSenderId);
      msgReq.input("MessageText", params.messageText);
      msgReq.input("MessageType", params.messageType || "AUTO_REPLY_RULE");
      msgReq.input("DeliveryStatus", params.deliveryStatus);
      msgReq.input("MetaMessageId", params.metaMessageId || null);
      msgReq.input("MatchedProductId", params.matchedProductId || null);
      msgReq.input("ErrorMessage", params.errorMessage || null);

      const msgRes = await msgReq.query(`
        EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

        INSERT INTO dbo.ConversationMessages (
          Id, TenantId, ThreadId, ChannelMappingId, InboundDraftId, Direction,
          Platform, PlatformPageId, CustomerSenderId, MessageText, MessageType,
          DeliveryStatus, MetaMessageId, MatchedProductId, ErrorMessage, CreatedAt
        )
        OUTPUT inserted.Id
        VALUES (
          NEWID(), @TenantId, @ThreadId, @ChannelMappingId, @InboundDraftId, N'OUTBOUND',
          @Platform, @PlatformPageId, @CustomerSenderId, @MessageText, @MessageType,
          @DeliveryStatus, @MetaMessageId, @MatchedProductId, @ErrorMessage, SYSUTCDATETIME()
        );

        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `);

      return msgRes.recordset?.[0]?.Id || null;
    } catch (err: any) {
      logger.error("Failed to log outbound conversation message in database", {
        error: err?.message,
        tenantId: params.tenantId,
      });
      return null;
    }
  }
}

export const outboundSenderService = new OutboundSenderService();
