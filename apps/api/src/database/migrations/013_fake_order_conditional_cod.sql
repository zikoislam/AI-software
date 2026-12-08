-- =============================================================================
-- Migration 013: Fake Order Solution, Conditional COD & Advance Payment Engine
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Create dbo.MerchantFraudSettings Table
IF OBJECT_ID('dbo.MerchantFraudSettings', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.MerchantFraudSettings (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        IsConditionalCodEnabled BIT NOT NULL DEFAULT 1,
        LockCodOnRtoCount INT NOT NULL DEFAULT 1,
        LockCodOnRiskScore INT NOT NULL DEFAULT 60,
        LockCodOnHighOrderValue DECIMAL(18,2) NOT NULL DEFAULT 5000.00,
        AdvanceChargeInsideDhaka DECIMAL(18,2) NOT NULL DEFAULT 70.00,
        AdvanceChargeOutsideDhaka DECIMAL(18,2) NOT NULL DEFAULT 130.00,
        BkashMerchantNumber NVARCHAR(50) NULL,
        NagadMerchantNumber NVARCHAR(50) NULL,
        AutoSendAdvancePaymentPrompt BIT NOT NULL DEFAULT 1,
        AdvancePromptTemplate NVARCHAR(MAX) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_MerchantFraudSettings PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_MerchantFraudSettings_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_MerchantFraudSettings_Tenant ON dbo.MerchantFraudSettings(TenantId);
END
GO

-- 2. Add Conditional COD Columns to dbo.Orders
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'IsCodLocked'
)
BEGIN
    ALTER TABLE dbo.Orders ADD IsCodLocked BIT NOT NULL DEFAULT 0;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'CodLockReason'
)
BEGIN
    ALTER TABLE dbo.Orders ADD CodLockReason NVARCHAR(255) NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'AdvanceCourierChargeRequired'
)
BEGIN
    ALTER TABLE dbo.Orders ADD AdvanceCourierChargeRequired DECIMAL(18,2) NOT NULL DEFAULT 0.00;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'AdvancePaymentStatus'
)
BEGIN
    ALTER TABLE dbo.Orders ADD AdvancePaymentStatus NVARCHAR(30) NOT NULL DEFAULT N'NONE';
END
GO
