-- =============================================================================
-- Migration 010: Merchant Tracking Settings, DataLayer & Meta CAPI Deduplication
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Create dbo.MerchantTrackingSettings Table
IF OBJECT_ID('dbo.MerchantTrackingSettings', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.MerchantTrackingSettings (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        Ga4MeasurementId NVARCHAR(50) NULL,
        Ga4ApiSecret NVARCHAR(100) NULL,
        GtmContainerId NVARCHAR(50) NULL,
        MetaPixelId NVARCHAR(50) NULL,
        MetaCapiToken NVARCHAR(500) NULL,
        MetaTestEventCode NVARCHAR(50) NULL,
        TiktokPixelId NVARCHAR(50) NULL,
        IsServerSideEnabled BIT NOT NULL DEFAULT 1,
        IsDataLayerEnabled BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_MerchantTrackingSettings PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_MerchantTrackingSettings_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_MerchantTrackingSettings_Tenant ON dbo.MerchantTrackingSettings(TenantId);
END
GO

-- 2. Add Deduplication EventId to dbo.Orders
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'TrackingEventId'
)
BEGIN
    ALTER TABLE dbo.Orders ADD TrackingEventId NVARCHAR(100) NULL;
END
GO
