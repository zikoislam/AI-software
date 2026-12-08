-- =============================================================================
-- Migration 003: POS Hardening (Phase 10 update)
-- - Adds POS metadata columns to Orders
-- - Adds LastUsedAt to PosApiKeys
-- - Adds durable idempotency ledger table for POS sync
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Orders: POS/payment metadata (nullable for backward compatibility)
IF COL_LENGTH('dbo.Orders', 'TaxAmount') IS NULL
BEGIN
    ALTER TABLE dbo.Orders ADD TaxAmount DECIMAL(18,2) NOT NULL CONSTRAINT DF_Orders_TaxAmount DEFAULT 0.00;
END
GO
IF COL_LENGTH('dbo.Orders', 'DiscountAmount') IS NULL
BEGIN
    ALTER TABLE dbo.Orders ADD DiscountAmount DECIMAL(18,2) NOT NULL CONSTRAINT DF_Orders_DiscountAmount DEFAULT 0.00;
END
GO
IF COL_LENGTH('dbo.Orders', 'TenderType') IS NULL
BEGIN
    ALTER TABLE dbo.Orders ADD TenderType NVARCHAR(20) NULL;
END
GO
IF COL_LENGTH('dbo.Orders', 'PosTerminalId') IS NULL
BEGIN
    ALTER TABLE dbo.Orders ADD PosTerminalId NVARCHAR(100) NULL;
END
GO
IF COL_LENGTH('dbo.Orders', 'PosReceiptNumber') IS NULL
BEGIN
    ALTER TABLE dbo.Orders ADD PosReceiptNumber NVARCHAR(100) NULL;
END
GO
IF COL_LENGTH('dbo.Orders', 'PosClientVersion') IS NULL
BEGIN
    ALTER TABLE dbo.Orders ADD PosClientVersion NVARCHAR(50) NULL;
END
GO
IF COL_LENGTH('dbo.Orders', 'PosIdempotencyKey') IS NULL
BEGIN
    ALTER TABLE dbo.Orders ADD PosIdempotencyKey NVARCHAR(255) NULL;
END
GO

-- PosApiKeys: lifecycle/observability
IF COL_LENGTH('dbo.PosApiKeys', 'LastUsedAt') IS NULL
BEGIN
    ALTER TABLE dbo.PosApiKeys ADD LastUsedAt DATETIMEOFFSET NULL;
END
GO

-- Durable POS idempotency ledger
IF OBJECT_ID('dbo.PosSyncIdempotency', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PosSyncIdempotency (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        IdempotencyKey NVARCHAR(255) NOT NULL,
        OrderId UNIQUEIDENTIFIER NULL,
        OrderNumber NVARCHAR(50) NULL,
        RequestHash NVARCHAR(64) NOT NULL,
        ResponseJson NVARCHAR(MAX) NOT NULL,
        TerminalId NVARCHAR(100) NULL,
        CounterReceiptNumber NVARCHAR(100) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        ExpiresAt DATETIMEOFFSET NOT NULL,
        CONSTRAINT PK_PosSyncIdempotency PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_PosSyncIdempotency_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE,
        CONSTRAINT FK_PosSyncIdempotency_Order FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE NO ACTION
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_PosSyncIdempotency_Tenant_Key
        ON dbo.PosSyncIdempotency(TenantId, IdempotencyKey);
    CREATE NONCLUSTERED INDEX IX_PosSyncIdempotency_ExpiresAt
        ON dbo.PosSyncIdempotency(ExpiresAt);
    CREATE NONCLUSTERED INDEX IX_PosSyncIdempotency_OrderNumber
        ON dbo.PosSyncIdempotency(TenantId, OrderNumber);
END
GO

-- RLS for idempotency ledger
IF NOT EXISTS (
    SELECT 1
    FROM sys.security_policies sp
    JOIN sys.security_predicates p ON sp.object_id = p.object_id
    WHERE sp.name = N'TenantIsolationPolicy' AND p.target_object_id = OBJECT_ID(N'dbo.PosSyncIdempotency')
)
BEGIN
    ALTER SECURITY POLICY Security.TenantIsolationPolicy
        ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.PosSyncIdempotency,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.PosSyncIdempotency AFTER INSERT,
        ADD BLOCK  PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.PosSyncIdempotency AFTER UPDATE;
END
GO
