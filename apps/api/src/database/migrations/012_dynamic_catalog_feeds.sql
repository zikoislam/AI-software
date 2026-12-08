-- =============================================================================
-- Migration 012: Real-Time Dynamic Product Feeds (Meta DPA & Google Merchant)
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Add StoreWebsiteUrl and FeedToken to dbo.MerchantTrackingSettings
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.MerchantTrackingSettings') AND name = 'StoreWebsiteUrl'
)
BEGIN
    ALTER TABLE dbo.MerchantTrackingSettings ADD StoreWebsiteUrl NVARCHAR(255) NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.MerchantTrackingSettings') AND name = 'FeedToken'
)
BEGIN
    ALTER TABLE dbo.MerchantTrackingSettings ADD FeedToken NVARCHAR(64) NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.MerchantTrackingSettings') AND name = 'DefaultBrand'
)
BEGIN
    ALTER TABLE dbo.MerchantTrackingSettings ADD DefaultBrand NVARCHAR(100) NULL;
END
GO
