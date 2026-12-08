-- =============================================================================
-- Migration 006: Conversation Threads, Outbound Messages & Auto-Reply Settings
-- - Adds dbo.AutoReplySettings (Rule / AI / Hybrid config per tenant & channel)
-- - Adds dbo.ConversationThreads (Aggregated customer chat threads + human handoff state)
-- - Adds dbo.ConversationMessages (Immutable audit trail of inbound + outbound chats)
-- - Attaches RLS tenant isolation policy
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- ---------------------------------------------------------------------------
-- 1. AutoReplySettings (Configuration per tenant and/or channel mapping)
-- ---------------------------------------------------------------------------
IF OBJECT_ID('dbo.AutoReplySettings', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.AutoReplySettings (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        ChannelMappingId UNIQUEIDENTIFIER NULL,
        Platform NVARCHAR(50) NULL, -- FACEBOOK, WHATSAPP, INSTAGRAM, or NULL (tenant default)
        IsEnabled BIT NOT NULL DEFAULT 1,
        ReplyMode NVARCHAR(30) NOT NULL DEFAULT N'HYBRID'
            CONSTRAINT CK_AutoReplySettings_ReplyMode CHECK (ReplyMode IN (N'RULE_BASED', N'AI_RAG', N'HYBRID')),
        WelcomeMessage NVARCHAR(MAX) NULL,
        DefaultPriceTemplate NVARCHAR(MAX) NULL,
        OutOfStockMessage NVARCHAR(MAX) NULL,
        HumanHandoffMessage NVARCHAR(MAX) NULL,
        MaxRepliesPerMinute INT NOT NULL DEFAULT 6,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_AutoReplySettings PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_AutoReplySettings_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE,
        CONSTRAINT FK_AutoReplySettings_ChannelMapping FOREIGN KEY (ChannelMappingId) REFERENCES dbo.TenantPageMappings(Id) ON DELETE NO ACTION
    );

    CREATE NONCLUSTERED INDEX IX_AutoReplySettings_Tenant ON dbo.AutoReplySettings(TenantId);
    CREATE UNIQUE NONCLUSTERED INDEX UQ_AutoReplySettings_Tenant_Channel 
        ON dbo.AutoReplySettings(TenantId, ChannelMappingId) WHERE ChannelMappingId IS NOT NULL;
    CREATE UNIQUE NONCLUSTERED INDEX UQ_AutoReplySettings_Tenant_PlatformDefault 
        ON dbo.AutoReplySettings(TenantId, Platform) WHERE ChannelMappingId IS NULL AND Platform IS NOT NULL;
END
GO

-- ---------------------------------------------------------------------------
-- 2. ConversationThreads (Thread level customer tracking + Human Handoff)
-- ---------------------------------------------------------------------------
IF OBJECT_ID('dbo.ConversationThreads', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ConversationThreads (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        ChannelMappingId UNIQUEIDENTIFIER NULL,
        Platform NVARCHAR(50) NOT NULL
            CONSTRAINT CK_ConversationThreads_Platform CHECK (Platform IN (N'FACEBOOK', N'WHATSAPP', N'INSTAGRAM')),
        PlatformPageId NVARCHAR(100) NULL,
        CustomerSenderId NVARCHAR(100) NOT NULL, -- PSID or Phone
        CustomerName NVARCHAR(255) NULL,
        CustomerPhone NVARCHAR(30) NULL,
        LastMessageText NVARCHAR(MAX) NULL,
        LastMessageDirection NVARCHAR(20) NOT NULL DEFAULT N'INBOUND',
        LastInboundAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        LastOutboundAt DATETIMEOFFSET NULL,
        IsHumanHandoff BIT NOT NULL DEFAULT 0,
        HandoffUntil DATETIMEOFFSET NULL,
        Status NVARCHAR(30) NOT NULL DEFAULT N'OPEN'
            CONSTRAINT CK_ConversationThreads_Status CHECK (Status IN (N'OPEN', N'RESOLVED', N'HANDOFF')),
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_ConversationThreads PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_ConversationThreads_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE,
        CONSTRAINT FK_ConversationThreads_ChannelMapping FOREIGN KEY (ChannelMappingId) REFERENCES dbo.TenantPageMappings(Id) ON DELETE NO ACTION
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_ConversationThreads_Tenant_Platform_Customer
        ON dbo.ConversationThreads(TenantId, Platform, CustomerSenderId);
    CREATE NONCLUSTERED INDEX IX_ConversationThreads_Tenant_LastInbound
        ON dbo.ConversationThreads(TenantId, LastInboundAt DESC);
    CREATE NONCLUSTERED INDEX IX_ConversationThreads_Tenant_Handoff
        ON dbo.ConversationThreads(TenantId, IsHumanHandoff, UpdatedAt DESC);
END
GO

-- ---------------------------------------------------------------------------
-- 3. ConversationMessages (History of incoming customer chats & outbound bot/staff replies)
-- ---------------------------------------------------------------------------
IF OBJECT_ID('dbo.ConversationMessages', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ConversationMessages (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        ThreadId UNIQUEIDENTIFIER NULL,
        ChannelMappingId UNIQUEIDENTIFIER NULL,
        InboundDraftId UNIQUEIDENTIFIER NULL,
        Direction NVARCHAR(20) NOT NULL
            CONSTRAINT CK_ConversationMessages_Direction CHECK (Direction IN (N'INBOUND', N'OUTBOUND')),
        Platform NVARCHAR(50) NOT NULL,
        PlatformPageId NVARCHAR(100) NULL,
        CustomerSenderId NVARCHAR(100) NOT NULL,
        MessageText NVARCHAR(MAX) NOT NULL,
        MessageType NVARCHAR(30) NOT NULL DEFAULT N'TEXT'
            CONSTRAINT CK_ConversationMessages_Type CHECK (MessageType IN (N'INBOUND_USER', N'AUTO_REPLY_RULE', N'AUTO_REPLY_AI', N'MANUAL_CSR', N'TEMPLATE')),
        DeliveryStatus NVARCHAR(30) NOT NULL DEFAULT N'SENT'
            CONSTRAINT CK_ConversationMessages_Status CHECK (DeliveryStatus IN (N'RECEIVED', N'QUEUED', N'SENT', N'FAILED')),
        MetaMessageId NVARCHAR(255) NULL,
        MatchedProductId UNIQUEIDENTIFIER NULL,
        ErrorMessage NVARCHAR(MAX) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_ConversationMessages PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_ConversationMessages_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE,
        CONSTRAINT FK_ConversationMessages_Thread FOREIGN KEY (ThreadId) REFERENCES dbo.ConversationThreads(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_ConversationMessages_ChannelMapping FOREIGN KEY (ChannelMappingId) REFERENCES dbo.TenantPageMappings(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_ConversationMessages_InboundDraft FOREIGN KEY (InboundDraftId) REFERENCES dbo.InboundMessageDrafts(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_ConversationMessages_Product FOREIGN KEY (MatchedProductId) REFERENCES dbo.Products(Id) ON DELETE NO ACTION
    );

    CREATE NONCLUSTERED INDEX IX_ConversationMessages_Tenant_CreatedAt
        ON dbo.ConversationMessages(TenantId, CreatedAt DESC);
    CREATE NONCLUSTERED INDEX IX_ConversationMessages_Thread_CreatedAt
        ON dbo.ConversationMessages(ThreadId, CreatedAt ASC);
    CREATE NONCLUSTERED INDEX IX_ConversationMessages_MetaMessageId
        ON dbo.ConversationMessages(MetaMessageId) WHERE MetaMessageId IS NOT NULL;
END
GO

-- ---------------------------------------------------------------------------
-- RLS Policy Attachment for New Tables
-- ---------------------------------------------------------------------------
IF NOT EXISTS (
    SELECT 1
    FROM sys.security_policies sp
    JOIN sys.security_predicates p ON sp.object_id = p.object_id
    WHERE sp.name = N'TenantIsolationPolicy' AND p.target_object_id = OBJECT_ID(N'dbo.AutoReplySettings')
)
BEGIN
    ALTER SECURITY POLICY Security.TenantIsolationPolicy
        ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.AutoReplySettings,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.AutoReplySettings AFTER INSERT,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.AutoReplySettings AFTER UPDATE;
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.security_policies sp
    JOIN sys.security_predicates p ON sp.object_id = p.object_id
    WHERE sp.name = N'TenantIsolationPolicy' AND p.target_object_id = OBJECT_ID(N'dbo.ConversationThreads')
)
BEGIN
    ALTER SECURITY POLICY Security.TenantIsolationPolicy
        ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ConversationThreads,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ConversationThreads AFTER INSERT,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ConversationThreads AFTER UPDATE;
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.security_policies sp
    JOIN sys.security_predicates p ON sp.object_id = p.object_id
    WHERE sp.name = N'TenantIsolationPolicy' AND p.target_object_id = OBJECT_ID(N'dbo.ConversationMessages')
)
BEGIN
    ALTER SECURITY POLICY Security.TenantIsolationPolicy
        ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ConversationMessages,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ConversationMessages AFTER INSERT,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ConversationMessages AFTER UPDATE;
END
GO
