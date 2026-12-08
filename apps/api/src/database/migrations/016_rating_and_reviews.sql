-- =============================================================================
-- Migration 016: Rating & Review Engine (Post-Delivery Automation & Moderation)
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Create dbo.ProductReviews
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ProductReviews')
BEGIN
    CREATE TABLE dbo.ProductReviews (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        OrderId UNIQUEIDENTIFIER NOT NULL,
        ProductId UNIQUEIDENTIFIER NULL,
        CustomerName NVARCHAR(255) NOT NULL,
        CustomerPhone NVARCHAR(30) NULL,
        Rating INT NOT NULL CONSTRAINT CK_ProductReviews_Rating CHECK (Rating BETWEEN 1 AND 5),
        ReviewText NVARCHAR(MAX) NULL,
        Status NVARCHAR(20) NOT NULL DEFAULT N'APPROVED'
            CONSTRAINT CK_ProductReviews_Status CHECK (Status IN (N'PENDING', N'APPROVED', N'REJECTED', N'FLAGGED')),
        Channel NVARCHAR(50) NOT NULL DEFAULT N'WHATSAPP'
            CONSTRAINT CK_ProductReviews_Channel CHECK (Channel IN (N'WHATSAPP', N'MESSENGER', N'WEB')),
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_ProductReviews PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_ProductReviews_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_ProductReviews_Order FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_ProductReviews_Product FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE NO ACTION
    );

    CREATE NONCLUSTERED INDEX IX_ProductReviews_Tenant_Status ON dbo.ProductReviews(TenantId, Status);
    CREATE NONCLUSTERED INDEX IX_ProductReviews_Product ON dbo.ProductReviews(TenantId, ProductId);
    CREATE NONCLUSTERED INDEX IX_ProductReviews_Order ON dbo.ProductReviews(TenantId, OrderId);
END
GO

-- 2. Create dbo.ReviewSettings
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ReviewSettings')
BEGIN
    CREATE TABLE dbo.ReviewSettings (
        TenantId UNIQUEIDENTIFIER NOT NULL,
        IsAutoRequestEnabled BIT NOT NULL DEFAULT 1,
        RequestDelayMinutes INT NOT NULL DEFAULT 30,
        AutoApproveRatingsGte INT NOT NULL DEFAULT 4,
        ReviewPromptTemplate NVARCHAR(MAX) NULL,
        ThankYouMessage NVARCHAR(MAX) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_ReviewSettings PRIMARY KEY CLUSTERED (TenantId),
        CONSTRAINT FK_ReviewSettings_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );
END
GO

-- 3. Add ReviewRequestSentAt column to dbo.Orders if not exists
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'ReviewRequestSentAt'
)
BEGIN
    ALTER TABLE dbo.Orders ADD ReviewRequestSentAt DATETIMEOFFSET NULL;
END
GO
