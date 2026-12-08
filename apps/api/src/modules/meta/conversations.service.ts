/**
 * conversations.service.ts — Service for Inbox Conversation Threads & Auto-Reply Settings
 */

import { getDbPool } from "../../database/connection";
import { NotFoundError, ValidationError } from "../../core/errors/app.error";
import { outboundSenderService } from "./outbound-sender.service";
import { logger } from "../../core/utils/logger";

export interface ConversationThread {
  id: string;
  tenantId: string;
  channelMappingId: string | null;
  platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
  platformPageId: string | null;
  customerSenderId: string;
  customerName: string | null;
  customerPhone: string | null;
  lastMessageText: string | null;
  lastMessageDirection: "INBOUND" | "OUTBOUND";
  lastInboundAt: string;
  lastOutboundAt: string | null;
  isHumanHandoff: boolean;
  handoffUntil: string | null;
  status: "OPEN" | "RESOLVED" | "HANDOFF";
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMessage {
  id: string;
  tenantId: string;
  threadId: string | null;
  channelMappingId: string | null;
  direction: "INBOUND" | "OUTBOUND";
  platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
  platformPageId: string | null;
  customerSenderId: string;
  messageText: string;
  messageType: string;
  deliveryStatus: string;
  metaMessageId: string | null;
  matchedProductId: string | null;
  matchedProductTitle?: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export class ConversationsService {
  /**
   * List conversation threads for current tenant
   */
  async listThreads(
    tenantId: string,
    query: {
      status?: string;
      platform?: string;
      search?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<{ items: ConversationThread[]; total: number }> {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("Status", query.status || null);
    req.input("Platform", query.platform || null);
    req.input("Search", query.search ? `%${query.search}%` : null);
    req.input("Limit", query.limit || 30);
    req.input("Offset", query.offset || 0);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT 
        Id,
        TenantId,
        ChannelMappingId,
        Platform,
        PlatformPageId,
        CustomerSenderId,
        CustomerName,
        CustomerPhone,
        LastMessageText,
        LastMessageDirection,
        LastInboundAt,
        LastOutboundAt,
        IsHumanHandoff,
        HandoffUntil,
        Status,
        CreatedAt,
        UpdatedAt,
        COUNT(*) OVER() AS TotalCount
      FROM dbo.ConversationThreads
      WHERE TenantId = @TenantId
        AND (@Status IS NULL OR Status = @Status)
        AND (@Platform IS NULL OR Platform = @Platform)
        AND (
          @Search IS NULL 
          OR CustomerSenderId LIKE @Search 
          OR CustomerName LIKE @Search 
          OR CustomerPhone LIKE @Search 
          OR LastMessageText LIKE @Search
        )
      ORDER BY LastInboundAt DESC
      OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;
    `);

    const rows = res.recordset || [];
    const total = rows.length > 0 ? Number(rows[0].TotalCount) : 0;

    const items: ConversationThread[] = rows.map((r) => ({
      id: r.Id,
      tenantId: r.TenantId,
      channelMappingId: r.ChannelMappingId,
      platform: r.Platform,
      platformPageId: r.PlatformPageId,
      customerSenderId: r.CustomerSenderId,
      customerName: r.CustomerName,
      customerPhone: r.CustomerPhone,
      lastMessageText: r.LastMessageText,
      lastMessageDirection: r.LastMessageDirection,
      lastInboundAt: r.LastInboundAt ? new Date(r.LastInboundAt).toISOString() : "",
      lastOutboundAt: r.LastOutboundAt ? new Date(r.LastOutboundAt).toISOString() : null,
      isHumanHandoff: Boolean(r.IsHumanHandoff),
      handoffUntil: r.HandoffUntil ? new Date(r.HandoffUntil).toISOString() : null,
      status: r.Status,
      createdAt: r.CreatedAt ? new Date(r.CreatedAt).toISOString() : "",
      updatedAt: r.UpdatedAt ? new Date(r.UpdatedAt).toISOString() : "",
    }));

    return { items, total };
  }

  /**
   * Record an inbound customer message: upsert ConversationThread and write an immutable ConversationMessages row.
   * Called from the webhook worker (bypasses RLS with SESSION_CONTEXT).
   * Returns the thread Id so the auto-reply coordinator can pass it downstream.
   */
  async recordInboundMessage(params: {
    tenantId: string;
    channelMappingId: string | null;
    inboundDraftId?: string | null;
    platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
    platformPageId?: string | null;
    customerSenderId: string;
    customerName?: string | null;
    customerPhone?: string | null;
    externalMessageId?: string | null;
    messageText: string;
  }): Promise<string | null> {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", params.tenantId);
    req.input("ChannelMappingId", params.channelMappingId || null);
    req.input("InboundDraftId", params.inboundDraftId || null);
    req.input("Platform", params.platform);
    req.input("PlatformPageId", params.platformPageId || null);
    req.input("CustomerSenderId", params.customerSenderId);
    req.input("CustomerName", params.customerName || null);
    req.input("CustomerPhone", params.customerPhone || null);
    req.input("MessageText", params.messageText);

    const res = await req.query(`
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
          CustomerName, CustomerPhone, LastMessageText, LastMessageDirection,
          LastInboundAt, Status, CreatedAt, UpdatedAt
        ) VALUES (
          @ThreadId, @TenantId, @ChannelMappingId, @Platform, @PlatformPageId, @CustomerSenderId,
          @CustomerName, @CustomerPhone, @MessageText, N'INBOUND',
          SYSUTCDATETIME(), N'OPEN', SYSUTCDATETIME(), SYSUTCDATETIME()
        );
      END
      ELSE
      BEGIN
        UPDATE dbo.ConversationThreads
        SET LastMessageText = @MessageText,
            LastMessageDirection = N'INBOUND',
            LastInboundAt = SYSUTCDATETIME(),
            ChannelMappingId = COALESCE(@ChannelMappingId, ChannelMappingId),
            CustomerName = COALESCE(@CustomerName, CustomerName),
            CustomerPhone = COALESCE(@CustomerPhone, CustomerPhone),
            UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @ThreadId;
      END

      INSERT INTO dbo.ConversationMessages (
        Id, TenantId, ThreadId, ChannelMappingId, InboundDraftId, Direction,
        Platform, PlatformPageId, CustomerSenderId, MessageText, MessageType,
        DeliveryStatus, CreatedAt
      )
      VALUES (
        NEWID(), @TenantId, @ThreadId, @ChannelMappingId, @InboundDraftId, N'INBOUND',
        @Platform, @PlatformPageId, @CustomerSenderId, @MessageText, N'INBOUND_USER',
        N'RECEIVED', SYSUTCDATETIME()
      );

      EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;

      SELECT @ThreadId AS ThreadId;
    `);

    return res.recordset?.[0]?.ThreadId || null;
  }

  /**
   * Returns whether the customer's last inbound message is within the 24-hour
   * customer service window (the thread's LastInboundAt was updated by this
   * message, but resolve conservatively with a small grace margin).
   */
  async isWithin24hWindow(tenantId: string, platform: string, customerSenderId: string): Promise<boolean> {
    try {
      const pool = await getDbPool();
      const req = pool.request();
      req.input("TenantId", tenantId);
      req.input("Platform", platform);
      req.input("CustomerSenderId", customerSenderId);

      const res = await req.query(`
        EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

        SELECT LastInboundAt
        FROM dbo.ConversationThreads
        WHERE TenantId = @TenantId
          AND Platform = @Platform
          AND CustomerSenderId = @CustomerSenderId;

        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `);

      const lastInbound = res.recordset?.[0]?.LastInboundAt;
      if (!lastInbound) return true; // fresh conversation: treat as within window

      const ageMs = Date.now() - new Date(lastInbound).getTime();
      // 23h55m margin so we never attempt an out-of-window send at the edge
      return ageMs <= 23.92 * 60 * 60 * 1000;
    } catch (err: any) {
      logger.warn("Failed to resolve 24h window; defaulting to within (webhook just received)", {
        error: err?.message,
        tenantId,
      });
      return true;
    }
  }

  /**
   * Get message history for a specific thread
   */
  async getThreadMessages(tenantId: string, threadId: string): Promise<ConversationMessage[]> {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("ThreadId", threadId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT 
        m.Id,
        m.TenantId,
        m.ThreadId,
        m.ChannelMappingId,
        m.Direction,
        m.Platform,
        m.PlatformPageId,
        m.CustomerSenderId,
        m.MessageText,
        m.MessageType,
        m.DeliveryStatus,
        m.MetaMessageId,
        m.MatchedProductId,
        p.Title AS MatchedProductTitle,
        m.ErrorMessage,
        m.CreatedAt
      FROM dbo.ConversationMessages m
      LEFT JOIN dbo.Products p ON m.MatchedProductId = p.Id
      WHERE m.TenantId = @TenantId AND m.ThreadId = @ThreadId
      ORDER BY m.CreatedAt ASC;
    `);

    return (res.recordset || []).map((r) => ({
      id: r.Id,
      tenantId: r.TenantId,
      threadId: r.ThreadId,
      channelMappingId: r.ChannelMappingId,
      direction: r.Direction,
      platform: r.Platform,
      platformPageId: r.PlatformPageId,
      customerSenderId: r.CustomerSenderId,
      messageText: r.MessageText,
      messageType: r.MessageType,
      deliveryStatus: r.DeliveryStatus,
      metaMessageId: r.MetaMessageId,
      matchedProductId: r.MatchedProductId,
      matchedProductTitle: r.MatchedProductTitle,
      errorMessage: r.ErrorMessage,
      createdAt: r.CreatedAt ? new Date(r.CreatedAt).toISOString() : "",
    }));
  }

  /**
   * Send manual CSR reply from Inbox
   */
  async sendManualReply(
    tenantId: string,
    threadId: string,
    messageText: string
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("ThreadId", threadId);

    const threadRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;
      SELECT * FROM dbo.ConversationThreads WHERE TenantId = @TenantId AND Id = @ThreadId;
    `);

    const thread = threadRes.recordset?.[0];
    if (!thread) {
      throw new NotFoundError("Conversation thread not found", "THREAD_NOT_FOUND");
    }

    const sendRes = await outboundSenderService.sendMessage({
      tenantId,
      channelMappingId: thread.ChannelMappingId,
      platform: thread.Platform,
      platformPageId: thread.PlatformPageId,
      customerSenderId: thread.CustomerSenderId,
      messageText,
      messageType: "MANUAL_CSR",
      threadId: thread.Id,
      isWithin24h: true,
      overrideTag: "HUMAN_AGENT",
    });

    return {
      success: sendRes.success,
      messageId: sendRes.conversationMessageId,
      error: sendRes.errorMessage,
    };
  }

  /**
   * Toggle Human Handoff status for a conversation thread
   */
  async toggleHumanHandoff(
    tenantId: string,
    threadId: string,
    enableHandoff: boolean,
    durationMinutes: number = 60
  ): Promise<{ isHumanHandoff: boolean; handoffUntil: string | null }> {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("ThreadId", threadId);
    req.input("IsHandoff", enableHandoff ? 1 : 0);
    req.input("DurationMinutes", durationMinutes);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      UPDATE dbo.ConversationThreads
      SET IsHumanHandoff = @IsHandoff,
          HandoffUntil = CASE WHEN @IsHandoff = 1 THEN DATEADD(MINUTE, @DurationMinutes, SYSUTCDATETIME()) ELSE NULL END,
          Status = CASE WHEN @IsHandoff = 1 THEN N'HANDOFF' ELSE N'OPEN' END,
          UpdatedAt = SYSUTCDATETIME()
      OUTPUT inserted.IsHumanHandoff, inserted.HandoffUntil
      WHERE TenantId = @TenantId AND Id = @ThreadId;
    `);

    const row = res.recordset?.[0];
    if (!row) {
      throw new NotFoundError("Conversation thread not found", "THREAD_NOT_FOUND");
    }

    return {
      isHumanHandoff: Boolean(row.IsHumanHandoff),
      handoffUntil: row.HandoffUntil ? new Date(row.HandoffUntil).toISOString() : null,
    };
  }

  /**
   * Get AutoReplySettings for current tenant
   */
  async getAutoReplySettings(tenantId: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;
      SELECT * FROM dbo.AutoReplySettings WHERE TenantId = @TenantId ORDER BY CreatedAt ASC;
    `);

    return res.recordset || [];
  }

  /**
   * Save / Upsert AutoReplySettings
   */
  async saveAutoReplySettings(
    tenantId: string,
    data: {
      channelMappingId?: string | null;
      platform?: string | null;
      isEnabled: boolean;
      replyMode: "RULE_BASED" | "AI_RAG" | "HYBRID";
      welcomeMessage?: string | null;
      defaultPriceTemplate?: string | null;
      outOfStockMessage?: string | null;
      humanHandoffMessage?: string | null;
      commentReplyEnabled?: boolean;
      publicCommentTemplate?: string | null;
      deliveryPolicy?: string | null;
      returnPolicy?: string | null;
      storeAddress?: string | null;
      customFaqJson?: string | null;
      aiTone?: "FRIENDLY" | "PROFESSIONAL" | "DIRECT";
    }
  ) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("ChannelMappingId", data.channelMappingId || null);
    req.input("Platform", data.platform || null);
    req.input("IsEnabled", data.isEnabled ? 1 : 0);
    req.input("ReplyMode", data.replyMode || "HYBRID");
    req.input("WelcomeMessage", data.welcomeMessage || null);
    req.input("DefaultPriceTemplate", data.defaultPriceTemplate || null);
    req.input("OutOfStockMessage", data.outOfStockMessage || null);
    req.input("HumanHandoffMessage", data.humanHandoffMessage || null);
    req.input("CommentReplyEnabled", data.commentReplyEnabled !== false ? 1 : 0);
    req.input("PublicCommentTemplate", data.publicCommentTemplate || null);
    req.input("DeliveryPolicy", data.deliveryPolicy || null);
    req.input("ReturnPolicy", data.returnPolicy || null);
    req.input("StoreAddress", data.storeAddress || null);
    req.input("CustomFaqJson", data.customFaqJson || null);
    req.input("AiTone", data.aiTone || "FRIENDLY");

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      DECLARE @SettingsId UNIQUEIDENTIFIER;

      SELECT TOP 1 @SettingsId = Id
      FROM dbo.AutoReplySettings
      WHERE TenantId = @TenantId
        AND (
          (@ChannelMappingId IS NOT NULL AND ChannelMappingId = @ChannelMappingId)
          OR (@ChannelMappingId IS NULL AND (Platform = @Platform OR Platform IS NULL))
        );

      IF @SettingsId IS NULL
      BEGIN
        SET @SettingsId = NEWID();
        INSERT INTO dbo.AutoReplySettings (
          Id, TenantId, ChannelMappingId, Platform, IsEnabled, ReplyMode,
          WelcomeMessage, DefaultPriceTemplate, OutOfStockMessage, HumanHandoffMessage,
          CommentReplyEnabled, PublicCommentTemplate,
          DeliveryPolicy, ReturnPolicy, StoreAddress, CustomFaqJson, AiTone,
          CreatedAt, UpdatedAt
        ) VALUES (
          @SettingsId, @TenantId, @ChannelMappingId, @Platform, @IsEnabled, @ReplyMode,
          @WelcomeMessage, @DefaultPriceTemplate, @OutOfStockMessage, @HumanHandoffMessage,
          @CommentReplyEnabled, @PublicCommentTemplate,
          @DeliveryPolicy, @ReturnPolicy, @StoreAddress, @CustomFaqJson, @AiTone,
          SYSUTCDATETIME(), SYSUTCDATETIME()
        );
      END
      ELSE
      BEGIN
        UPDATE dbo.AutoReplySettings
        SET IsEnabled = @IsEnabled,
            ReplyMode = @ReplyMode,
            WelcomeMessage = @WelcomeMessage,
            DefaultPriceTemplate = @DefaultPriceTemplate,
            OutOfStockMessage = @OutOfStockMessage,
            HumanHandoffMessage = @HumanHandoffMessage,
            CommentReplyEnabled = @CommentReplyEnabled,
            PublicCommentTemplate = @PublicCommentTemplate,
            DeliveryPolicy = @DeliveryPolicy,
            ReturnPolicy = @ReturnPolicy,
            StoreAddress = @StoreAddress,
            CustomFaqJson = @CustomFaqJson,
            AiTone = @AiTone,
            UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @SettingsId;
      END

      SELECT * FROM dbo.AutoReplySettings WHERE Id = @SettingsId;
    `);

    return res.recordset?.[0];
  }
}

export const conversationsService = new ConversationsService();
