-- =============================================================================
-- Migration 009: Product Manager, COGS, Pricing & Matrix Attributes
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Add CostPrice to dbo.Products
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Products') AND name = 'CostPrice'
)
BEGIN
    ALTER TABLE dbo.Products ADD CostPrice DECIMAL(18,2) NOT NULL DEFAULT 0.00;
END
GO

-- 2. Add CompareAtPrice to dbo.Products
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Products') AND name = 'CompareAtPrice'
)
BEGIN
    ALTER TABLE dbo.Products ADD CompareAtPrice DECIMAL(18,2) NOT NULL DEFAULT 0.00;
END
GO

-- 3. Add Brand to dbo.Products
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Products') AND name = 'Brand'
)
BEGIN
    ALTER TABLE dbo.Products ADD Brand NVARCHAR(100) NULL;
END
GO

-- 4. Add Tags to dbo.Products
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Products') AND name = 'Tags'
)
BEGIN
    ALTER TABLE dbo.Products ADD Tags NVARCHAR(MAX) NULL;
END
GO

-- 5. Add Status to dbo.Products ('ACTIVE', 'DRAFT', 'ARCHIVED')
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Products') AND name = 'Status'
)
BEGIN
    ALTER TABLE dbo.Products ADD Status NVARCHAR(20) NOT NULL DEFAULT 'ACTIVE';
END
GO

-- 6. Add CostPrice to dbo.ProductVariants
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.ProductVariants') AND name = 'CostPrice'
)
BEGIN
    ALTER TABLE dbo.ProductVariants ADD CostPrice DECIMAL(18,2) NOT NULL DEFAULT 0.00;
END
GO

-- 7. Add CompareAtPrice to dbo.ProductVariants
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.ProductVariants') AND name = 'CompareAtPrice'
)
BEGIN
    ALTER TABLE dbo.ProductVariants ADD CompareAtPrice DECIMAL(18,2) NOT NULL DEFAULT 0.00;
END
GO

-- 8. Add Status to dbo.ProductVariants
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.ProductVariants') AND name = 'Status'
)
BEGIN
    ALTER TABLE dbo.ProductVariants ADD Status NVARCHAR(20) NOT NULL DEFAULT 'ACTIVE';
END
GO
