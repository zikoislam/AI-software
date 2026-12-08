-- =============================================================================
-- Migration 011: Omnichannel Coupon & Promotion Engine
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Create dbo.Coupons Table
IF OBJECT_ID('dbo.Coupons', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Coupons (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        Code NVARCHAR(50) NOT NULL,
        DiscountType NVARCHAR(20) NOT NULL DEFAULT N'PERCENTAGE'
            CONSTRAINT CK_Coupons_DiscountType CHECK (DiscountType IN (N'PERCENTAGE', N'FLAT', N'FREE_SHIPPING')),
        DiscountValue DECIMAL(18,2) NOT NULL DEFAULT 0.00
            CONSTRAINT CK_Coupons_DiscountValue CHECK (DiscountValue >= 0),
        MaxDiscountAmount DECIMAL(18,2) NULL
            CONSTRAINT CK_Coupons_MaxDiscount CHECK (MaxDiscountAmount IS NULL OR MaxDiscountAmount >= 0),
        MinOrderAmount DECIMAL(18,2) NOT NULL DEFAULT 0.00
            CONSTRAINT CK_Coupons_MinOrder CHECK (MinOrderAmount >= 0),
        TotalUsageLimit INT NULL
            CONSTRAINT CK_Coupons_TotalLimit CHECK (TotalUsageLimit IS NULL OR TotalUsageLimit >= 0),
        UsageLimitPerCustomer INT NOT NULL DEFAULT 1
            CONSTRAINT CK_Coupons_PerCustomer CHECK (UsageLimitPerCustomer >= 1),
        CurrentUsageCount INT NOT NULL DEFAULT 0
            CONSTRAINT CK_Coupons_CurrentCount CHECK (CurrentUsageCount >= 0),
        StartDate DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        EndDate DATETIMEOFFSET NULL,
        IsActive BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Coupons PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_Coupons_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_Coupons_Tenant_Code ON dbo.Coupons(TenantId, Code);
    CREATE NONCLUSTERED INDEX IX_Coupons_Tenant_Status ON dbo.Coupons(TenantId, IsActive, StartDate, EndDate);
END
GO

-- 2. Create dbo.CouponUsages Table
IF OBJECT_ID('dbo.CouponUsages', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CouponUsages (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        CouponId UNIQUEIDENTIFIER NOT NULL,
        OrderId UNIQUEIDENTIFIER NOT NULL,
        CustomerPhone NVARCHAR(20) NOT NULL,
        DiscountAmount DECIMAL(18,2) NOT NULL DEFAULT 0.00,
        UsedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_CouponUsages PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_CouponUsages_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id),
        CONSTRAINT FK_CouponUsages_Coupon FOREIGN KEY (CouponId) REFERENCES dbo.Coupons(Id),
        CONSTRAINT FK_CouponUsages_Order FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id)
    );

    CREATE NONCLUSTERED INDEX IX_CouponUsages_Lookup ON dbo.CouponUsages(TenantId, CouponId, CustomerPhone);
    CREATE NONCLUSTERED INDEX IX_CouponUsages_Order ON dbo.CouponUsages(TenantId, OrderId);
END
GO

-- 3. Add Coupon & Discount Columns to dbo.Orders
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'CouponCode'
)
BEGIN
    ALTER TABLE dbo.Orders ADD CouponCode NVARCHAR(50) NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'DiscountAmount'
)
BEGIN
    ALTER TABLE dbo.Orders ADD DiscountAmount DECIMAL(18,2) NOT NULL DEFAULT 0.00;
END
GO
