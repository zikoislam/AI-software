-- =============================================================================
-- Migration 002: Row-Level Security (RLS) Tenant Isolation
-- Engine: Microsoft SQL Server 2022
-- Implements Security Schema, Security Predicate Function, and Security Policy
-- Covers all 11 tenant-scoped tables with FILTER and BLOCK predicates
-- =============================================================================

USE [FCommerceDB];
GO

-- 1. Create dedicated Security Schema
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = N'Security')
BEGIN
    EXEC('CREATE SCHEMA Security;');
END
GO

-- 2. Drop existing policy if exists to enable clean recreation
IF EXISTS (SELECT * FROM sys.security_policies WHERE name = N'TenantIsolationPolicy')
BEGIN
    DROP SECURITY POLICY Security.TenantIsolationPolicy;
END
GO

-- 3. Drop existing predicate function if exists
IF OBJECT_ID('Security.fn_TenantFilter', 'IF') IS NOT NULL
BEGIN
    DROP FUNCTION Security.fn_TenantFilter;
END
GO

-- 4. Create Security Predicate Function (SCHEMABINDING required for SQL Server RLS)
-- Note: If SESSION_CONTEXT is NULL, System Admin / Master Login procedures (like Auth login)
-- can resolve identity if explicitly bypass-enabled via N'BypassRLS' or by setting TenantId.
CREATE FUNCTION Security.fn_TenantFilter(@TenantId UNIQUEIDENTIFIER)
RETURNS TABLE
WITH SCHEMABINDING
AS
RETURN
    SELECT 1 AS FilterResult
    WHERE @TenantId = CAST(SESSION_CONTEXT(N'TenantId') AS UNIQUEIDENTIFIER)
       OR CAST(SESSION_CONTEXT(N'BypassRLS') AS INT) = 1;
GO

-- 5. Create Security Policy across all 11 tenant-scoped tables
-- Tables with TenantId:
-- Users, TenantPageMappings, Products, ProductVariants, Orders,
-- OrderItems, CourierConsignments, MfsTransactions, CustomerRiskProfiles,
-- PosApiKeys, OtpVerifications
-- (Tenants, BdPostalRegistry, AuditLogs are excluded from RLS)
CREATE SECURITY POLICY Security.TenantIsolationPolicy
    -- Users (RLS Filter applies to standard queries, but login query needs to resolve tenant first)
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Users,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Users AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Users AFTER UPDATE,

    -- TenantPageMappings
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.TenantPageMappings,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.TenantPageMappings AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.TenantPageMappings AFTER UPDATE,

    -- Products
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Products,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Products AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Products AFTER UPDATE,

    -- ProductVariants
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ProductVariants,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ProductVariants AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ProductVariants AFTER UPDATE,

    -- Orders
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Orders,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Orders AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Orders AFTER UPDATE,

    -- OrderItems
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.OrderItems,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.OrderItems AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.OrderItems AFTER UPDATE,

    -- CourierConsignments
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.CourierConsignments,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.CourierConsignments AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.CourierConsignments AFTER UPDATE,

    -- MfsTransactions
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.MfsTransactions,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.MfsTransactions AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.MfsTransactions AFTER UPDATE,

    -- CustomerRiskProfiles
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.CustomerRiskProfiles,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.CustomerRiskProfiles AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.CustomerRiskProfiles AFTER UPDATE,

    -- PosApiKeys
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.PosApiKeys,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.PosApiKeys AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.PosApiKeys AFTER UPDATE,

    -- OtpVerifications
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.OtpVerifications,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.OtpVerifications AFTER INSERT,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.OtpVerifications AFTER UPDATE
    WITH (STATE = ON);
GO

