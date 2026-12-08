-- =============================================================================
-- Migration 015: Incomplete Orders & Abandoned Checkout Recovery Engine
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Create dbo.IncompleteOrders
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'IncompleteOrders')
BEGIN
    CREATE TABLE dbo.IncompleteOrders (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        Platform NVARCHAR(50) NOT NULL DEFAULT N'FACEBOOK'
            CONSTRAINT CK_IncompleteOrders_Platform CHECK (Platform IN (N'FACEBOOK', N'WHATSAPP', N'WEB', N'INSTAGRAM')),
        CustomerSenderId NVARCHAR(100) NULL,
        CustomerName NVARCHAR(255) NULL,
        CustomerPhone NVARCHAR(30) NULL,
        CustomerAddress NVARCHAR(500) NULL,
        District NVARCHAR(100) NULL,
        Thana NVARCHAR(100) NULL,
        CartItemsJson NVARCHAR(MAX) NOT NULL DEFAULT N'[]',
        TotalAmount DECIMAL(18,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_Incomplete_Total CHECK (TotalAmount >= 0),
        DropoffStage NVARCHAR(50) NOT NULL DEFAULT N'COLLECTING_INFO'
            CONSTRAINT CK_Incomplete_DropoffStage CHECK (DropoffStage IN (N'COLLECTING_INFO', N'AWAITING_CONFIRMATION', N'WEB_CART')),
        Status NVARCHAR(30) NOT NULL DEFAULT N'ABANDONED'
            CONSTRAINT CK_Incomplete_Status CHECK (Status IN (N'ABANDONED', N'STAGE1_SENT', N'STAGE2_SENT', N'RECOVERED', N'EXPIRED')),
        Stage1SentAt DATETIMEOFFSET NULL,
        Stage2SentAt DATETIMEOFFSET NULL,
        RecoveredOrderId UNIQUEIDENTIFIER NULL,
        RecoveredAt DATETIMEOFFSET NULL,
        AbandonedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_IncompleteOrders PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_IncompleteOrders_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_IncompleteOrders_Order FOREIGN KEY (RecoveredOrderId) REFERENCES dbo.Orders(Id) ON DELETE SET NULL
    );

    CREATE NONCLUSTERED INDEX IX_IncompleteOrders_Tenant_Status ON dbo.IncompleteOrders(TenantId, Status);
    CREATE NONCLUSTERED INDEX IX_IncompleteOrders_AbandonedAt ON dbo.IncompleteOrders(TenantId, AbandonedAt);
    CREATE NONCLUSTERED INDEX IX_IncompleteOrders_Phone ON dbo.IncompleteOrders(TenantId, CustomerPhone);
END
GO

-- 2. Create dbo.IncompleteOrderSettings (1-hour & 24-hour automation templates & delays)
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'IncompleteOrderSettings')
BEGIN
    CREATE TABLE dbo.IncompleteOrderSettings (
        TenantId UNIQUEIDENTIFIER NOT NULL,
        IsAutoRecoveryEnabled BIT NOT NULL DEFAULT 1,
        Stage1DelayMinutes INT NOT NULL DEFAULT 60,
        Stage1Template NVARCHAR(MAX) NULL,
        Stage2DelayHours INT NOT NULL DEFAULT 24,
        Stage2Template NVARCHAR(MAX) NULL,
        Stage2CouponCode NVARCHAR(50) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_IncompleteOrderSettings PRIMARY KEY CLUSTERED (TenantId),
        CONSTRAINT FK_IncompleteOrderSettings_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );
END
GO
