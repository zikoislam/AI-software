-- =============================================================================
-- Migration 008: Business FAQs & Store Knowledge Base (Presswayy-style Self AI Training)
-- - Adds DeliveryPolicy, ReturnPolicy, StoreAddress, CustomFaqJson, and AiTone to dbo.AutoReplySettings
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Delivery Timeline Policy
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.AutoReplySettings') AND name = 'DeliveryPolicy'
)
BEGIN
    ALTER TABLE dbo.AutoReplySettings ADD DeliveryPolicy NVARCHAR(MAX) NULL;
END
GO

-- 2. Return & Exchange Policy
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.AutoReplySettings') AND name = 'ReturnPolicy'
)
BEGIN
    ALTER TABLE dbo.AutoReplySettings ADD ReturnPolicy NVARCHAR(MAX) NULL;
END
GO

-- 3. Showroom / Physical Store Address
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.AutoReplySettings') AND name = 'StoreAddress'
)
BEGIN
    ALTER TABLE dbo.AutoReplySettings ADD StoreAddress NVARCHAR(MAX) NULL;
END
GO

-- 4. Custom FAQs JSON (Array of { question: string, answer: string, keywords: string[] })
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.AutoReplySettings') AND name = 'CustomFaqJson'
)
BEGIN
    ALTER TABLE dbo.AutoReplySettings ADD CustomFaqJson NVARCHAR(MAX) NULL;
END
GO

-- 5. AI Persona & Tone (FRIENDLY | PROFESSIONAL | DIRECT)
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.AutoReplySettings') AND name = 'AiTone'
)
BEGIN
    ALTER TABLE dbo.AutoReplySettings ADD AiTone NVARCHAR(30) NOT NULL DEFAULT N'FRIENDLY';
END
GO
