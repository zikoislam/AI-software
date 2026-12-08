-- =============================================================================
-- Migration 004: Integrations channel lifecycle, token security metadata, webhook events & inbox
-- - Extends TenantPageMappings with encrypted token storage, rotation/health metadata
-- - Adds ChannelAuditLogs for tenant-scoped integration audit trail
-- - Adds WebhookEvents (durable ingest/dedupe record) and InboundMessageDrafts (downstream handoff)
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- ---------------------------------------------------------------------------
-- TenantPageMappings: security + lifecycle metadata
-- ---------------------------------------------------------------------------
IF COL_LENGTH('dbo.TenantPageMappings', 'PageAccessTokenEnc') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD PageAccessTokenEnc NVARCHAR(MAX) NULL;
END
GO
IF COL_LENGTH('dbo.TenantPageMappings', 'TokenEncVersion') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD TokenEncVersion INT NOT NULL CONSTRAINT DF_TenantPageMappings_TokenEncVersion DEFAULT 1;
END
GO
IF COL_LENGTH('dbo.TenantPageMappings', 'TokenLast4') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD TokenLast4 NVARCHAR(8) NULL;
END
GO
IF COL_LENGTH('dbo.TenantPageMappings', 'TokenRotatedAt') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD TokenRotatedAt DATETIMEOFFSET NULL;
END
GO
IF COL_LENGTH('dbo.TenantPageMappings', 'TokenLastValidatedAt') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD TokenLastValidatedAt DATETIMEOFFSET NULL;
END
GO
IF COL_LENGTH('dbo.TenantPageMappings', 'TokenValidationStatus') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD TokenValidationStatus NVARCHAR(30) NOT NULL CONSTRAINT DF_TenantPageMappings_TokenValidationStatus DEFAULT N'UNKNOWN';
END
GO
IF COL_LENGTH('dbo.TenantPageMappings', 'TokenValidationMessage') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD TokenValidationMessage NVARCHAR(500) NULL;
END
GO
IF COL_LENGTH('dbo.TenantPageMappings', 'LastWebhookAt') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD LastWebhookAt DATETIMEOFFSET NULL;
END
GO
IF COL_LENGTH('dbo.TenantPageMappings', 'LastWebhookEventId') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD LastWebhookEventId NVARCHAR(255) NULL;
END
GO
IF COL_LENGTH('dbo.TenantPageMappings', 'ConnectedByUserId') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD ConnectedByUserId UNIQUEIDENTIFIER NULL;
END
GO
IF COL_LENGTH('dbo.TenantPageMappings', 'TokenEncryptedAt') IS NULL
BEGIN
    ALTER TABLE dbo.TenantPageMappings ADD TokenEncryptedAt DATETIMEOFFSET NULL;
END
GO

-- Backfill encrypted token column for legacy plaintext rows (idempotent best-effort marker)
-- Actual encryption/migration of legacy plaintext should be handled by app bootstrap if INTEGRATIONS_TOKEN_ENCRYPTION_KEY is set.
-- Keep PageAccessToken temporarily nullable for backward compatibility; new writes must populate encrypted fields.

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes WHERE name = N'IX_TenantPageMappings_Tenant_Platform_Active' AND object_id = OBJECT_ID(N'dbo.TenantPageMappings')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_TenantPageMappings_Tenant_Platform_Active
        ON dbo.TenantPageMappings(TenantId, Platform, IsActive, UpdatedAt DESC);
END
GO

-- ---------------------------------------------------------------------------
-- ChannelAuditLogs (tenant-scoped integration audit)
-- ---------------------------------------------------------------------------
IF OBJECT_ID('dbo.ChannelAuditLogs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ChannelAuditLogs (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        ChannelMappingId UNIQUEIDENTIFIER NULL,
        UserId UNIQUEIDENTIFIER NULL,
        Action NVARCHAR(100) NOT NULL,
        Platform NVARCHAR(50) NULL,
        PlatformPageId NVARCHAR(100) NULL,
        Details NVARCHAR(MAX) NULL,
        IpAddress NVARCHAR(64) NULL,
        CorrelationId NVARCHAR(100) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_ChannelAuditLogs PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_ChannelAuditLogs_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );

    CREATE NONCLUSTERED INDEX IX_ChannelAuditLogs_Tenant_CreatedAt
        ON dbo.ChannelAuditLogs(TenantId, CreatedAt DESC);
    CREATE NONCLUSTERED INDEX IX_ChannelAuditLogs_Tenant_Channel
        ON dbo.ChannelAuditLogs(TenantId, ChannelMappingId, CreatedAt DESC);
    CREATE NONCLUSTERED INDEX IX_ChannelAuditLogs_Correlation
        ON dbo.ChannelAuditLogs(CorrelationId) WHERE CorrelationId IS NOT NULL;
END
GO

-- RLS for ChannelAuditLogs
IF NOT EXISTS (
    SELECT 1
    FROM sys.security_policies sp
    JOIN sys.security_predicates p ON sp.object_id = p.object_id
    WHERE sp.name = N'TenantIsolationPolicy' AND p.target_object_id = OBJECT_ID(N'dbo.ChannelAuditLogs')
)
BEGIN
    ALTER SECURITY POLICY Security.TenantIsolationPolicy
        ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ChannelAuditLogs,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ChannelAuditLogs AFTER INSERT,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ChannelAuditLogs AFTER UPDATE;
END
GO

-- ---------------------------------------------------------------------------
-- WebhookEvents (durable ingest record / idempotency / processing state)
-- ---------------------------------------------------------------------------
IF OBJECT_ID('dbo.WebhookEvents', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.WebhookEvents (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NULL,
        ChannelMappingId UNIQUEIDENTIFIER NULL,
        Source NVARCHAR(50) NOT NULL, -- META, MFS, COURIER
        Platform NVARCHAR(50) NULL,   -- FACEBOOK, WHATSAPP, INSTAGRAM, BKASH, NAGAD, STEADFAST...
        PlatformPageId NVARCHAR(100) NULL,
        ExternalEventId NVARCHAR(255) NULL,
        SignatureValid BIT NOT NULL DEFAULT 0,
        Status NVARCHAR(30) NOT NULL DEFAULT N'RECEIVED', -- RECEIVED, QUEUED, PROCESSING, PROCESSED, IGNORED, FAILED
        PayloadHash NVARCHAR(64) NULL,
        PayloadJson NVARCHAR(MAX) NULL,
        ErrorMessage NVARCHAR(MAX) NULL,
        ReceivedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        ProcessedAt DATETIMEOFFSET NULL,
        CONSTRAINT PK_WebhookEvents PRIMARY KEY CLUSTERED (Id)
    );

    CREATE NONCLUSTERED INDEX IX_WebhookEvents_Tenant_ReceivedAt
        ON dbo.WebhookEvents(TenantId, ReceivedAt DESC);
    CREATE NONCLUSTERED INDEX IX_WebhookEvents_Source_Status
        ON dbo.WebhookEvents(Source, Status, ReceivedAt DESC);
    CREATE NONCLUSTERED INDEX IX_WebhookEvents_PlatformPage
        ON dbo.WebhookEvents(Platform, PlatformPageId, ReceivedAt DESC);
    CREATE UNIQUE NONCLUSTERED INDEX UQ_WebhookEvents_Source_ExternalEventId
        ON dbo.WebhookEvents(Source, ExternalEventId) WHERE ExternalEventId IS NOT NULL;
END
GO

-- ---------------------------------------------------------------------------
-- InboundMessageDrafts (normalized conversational intake / downstream handoff)
-- ---------------------------------------------------------------------------
IF OBJECT_ID('dbo.InboundMessageDrafts', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.InboundMessageDrafts (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        ChannelMappingId UNIQUEIDENTIFIER NULL,
        WebhookEventId UNIQUEIDENTIFIER NULL,
        Platform NVARCHAR(50) NOT NULL, -- FACEBOOK, WHATSAPP, INSTAGRAM
        PlatformPageId NVARCHAR(100) NULL,
        SenderId NVARCHAR(100) NULL,
        ExternalMessageId NVARCHAR(255) NULL,
        MessageText NVARCHAR(MAX) NULL,
        NormalizedPhone NVARCHAR(20) NULL,
        NormalizedAddress NVARCHAR(MAX) NULL,
        ExtractedJson NVARCHAR(MAX) NULL,
        Status NVARCHAR(30) NOT NULL DEFAULT N'NEW', -- NEW, LINKED, CONVERTED, DISCARDED
        LinkedOrderId UNIQUEIDENTIFIER NULL,
        ProcessingNotes NVARCHAR(MAX) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_InboundMessageDrafts PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_InboundMessageDrafts_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE,
        CONSTRAINT FK_InboundMessageDrafts_WebhookEvent FOREIGN KEY (WebhookEventId) REFERENCES dbo.WebhookEvents(Id) ON DELETE SET NULL,
        CONSTRAINT FK_InboundMessageDrafts_ChannelMapping FOREIGN KEY (ChannelMappingId) REFERENCES dbo.TenantPageMappings(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_InboundMessageDrafts_Order FOREIGN KEY (LinkedOrderId) REFERENCES dbo.Orders(Id) ON DELETE NO ACTION
    );

    CREATE NONCLUSTERED INDEX IX_InboundMessageDrafts_Tenant_Status_CreatedAt
        ON dbo.InboundMessageDrafts(TenantId, Status, CreatedAt DESC);
    CREATE NONCLUSTERED INDEX IX_InboundMessageDrafts_Tenant_Phone
        ON dbo.InboundMessageDrafts(TenantId, NormalizedPhone) WHERE NormalizedPhone IS NOT NULL;
    CREATE UNIQUE NONCLUSTERED INDEX UQ_InboundMessageDrafts_Tenant_ExternalMessageId
        ON dbo.InboundMessageDrafts(TenantId, ExternalMessageId) WHERE ExternalMessageId IS NOT NULL;
END
GO

-- RLS for InboundMessageDrafts
IF NOT EXISTS (
    SELECT 1
    FROM sys.security_policies sp
    JOIN sys.security_predicates p ON sp.object_id = p.object_id
    WHERE sp.name = N'TenantIsolationPolicy' AND p.target_object_id = OBJECT_ID(N'dbo.InboundMessageDrafts')
)
BEGIN
    ALTER SECURITY POLICY Security.TenantIsolationPolicy
        ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.InboundMessageDrafts,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.InboundMessageDrafts AFTER INSERT,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.InboundMessageDrafts AFTER UPDATE;
END
GO
