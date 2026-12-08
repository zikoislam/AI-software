-- =============================================================================
-- Migration 001: Initial Relational Schema (14 Tables)
-- Engine: Microsoft SQL Server 2022
-- All PKs: UNIQUEIDENTIFIER with NEWID() (Except BdPostalRegistry INT IDENTITY)
-- Timestamps: DATETIMEOFFSET with SYSUTCDATETIME()
-- Currency: DECIMAL(18,2) with non-negative CHECK constraints
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Tenants (Global Registry)
IF OBJECT_ID('dbo.Tenants', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Tenants (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        Name NVARCHAR(255) NOT NULL,
        Domain NVARCHAR(255) NULL,
        SubscriptionTier NVARCHAR(50) NOT NULL DEFAULT N'STARTER'
            CONSTRAINT CK_Tenants_Tier CHECK (SubscriptionTier IN (N'STARTER', N'GROWTH', N'ENTERPRISE')),
        Phone NVARCHAR(20) NULL,
        IsActive BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Tenants PRIMARY KEY CLUSTERED (Id)
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_Tenants_Domain ON dbo.Tenants(Domain) WHERE Domain IS NOT NULL;
END
GO

-- 2. Users (Staff & Authentication)
IF OBJECT_ID('dbo.Users', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Users (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        Email NVARCHAR(255) NOT NULL,
        PasswordHash NVARCHAR(255) NOT NULL,
        FullName NVARCHAR(255) NOT NULL,
        Role NVARCHAR(50) NOT NULL DEFAULT N'STAFF'
            CONSTRAINT CK_Users_Role CHECK (Role IN (N'OWNER', N'ADMIN', N'OPS', N'STAFF')),
        IsActive BIT NOT NULL DEFAULT 1,
        LastLoginAt DATETIMEOFFSET NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Users PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_Users_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_Users_Tenant_Email ON dbo.Users(TenantId, Email);
    CREATE NONCLUSTERED INDEX IX_Users_Tenant_Role ON dbo.Users(TenantId, Role);
END
GO

-- 3. TenantPageMappings (Social Media Page Integrations)
IF OBJECT_ID('dbo.TenantPageMappings', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.TenantPageMappings (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        Platform NVARCHAR(50) NOT NULL
            CONSTRAINT CK_TenantPageMappings_Platform CHECK (Platform IN (N'FACEBOOK', N'INSTAGRAM', N'WHATSAPP')),
        PlatformPageId NVARCHAR(100) NOT NULL,
        PageAccessToken NVARCHAR(MAX) NOT NULL,
        WebhookVerifyToken NVARCHAR(255) NOT NULL,
        IsActive BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_TenantPageMappings PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_TenantPageMappings_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_TenantPageMappings_Platform_Page ON dbo.TenantPageMappings(Platform, PlatformPageId);
    CREATE NONCLUSTERED INDEX IX_TenantPageMappings_Tenant ON dbo.TenantPageMappings(TenantId);
END
GO

-- 4. Products (Catalog Master)
IF OBJECT_ID('dbo.Products', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Products (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        Title NVARCHAR(255) NOT NULL,
        Description NVARCHAR(MAX) NULL,
        Category NVARCHAR(100) NULL,
        Images NVARCHAR(MAX) NULL, -- JSON array of image URLs
        IsPublished BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Products PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_Products_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );

    CREATE NONCLUSTERED INDEX IX_Products_Tenant_Category ON dbo.Products(TenantId, Category);
    CREATE NONCLUSTERED INDEX IX_Products_Tenant_Published ON dbo.Products(TenantId, IsPublished);
END
GO

-- 5. ProductVariants (SKUs with Atomic Inventory Stock)
IF OBJECT_ID('dbo.ProductVariants', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ProductVariants (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        ProductId UNIQUEIDENTIFIER NOT NULL,
        Sku NVARCHAR(100) NOT NULL,
        Title NVARCHAR(255) NOT NULL,
        Size NVARCHAR(50) NULL,
        Color NVARCHAR(50) NULL,
        Price DECIMAL(18,2) NOT NULL CONSTRAINT CK_ProductVariants_Price CHECK (Price >= 0),
        StockQuantity INT NOT NULL DEFAULT 0 CONSTRAINT CK_ProductVariants_Stock CHECK (StockQuantity >= 0),
        WeightKg DECIMAL(6,3) NOT NULL DEFAULT 0.500 CONSTRAINT CK_ProductVariants_Weight CHECK (WeightKg >= 0),
        Barcode NVARCHAR(100) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_ProductVariants PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_ProductVariants_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_ProductVariants_Product FOREIGN KEY (ProductId) REFERENCES dbo.Products(Id) ON DELETE CASCADE
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_ProductVariants_Tenant_Sku ON dbo.ProductVariants(TenantId, Sku);
    CREATE NONCLUSTERED INDEX IX_ProductVariants_Tenant_Stock ON dbo.ProductVariants(TenantId, StockQuantity);
    CREATE NONCLUSTERED INDEX IX_ProductVariants_Product ON dbo.ProductVariants(ProductId);
END
GO

-- 6. Orders (Sales Order Master)
IF OBJECT_ID('dbo.Orders', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Orders (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        OrderNumber NVARCHAR(50) NOT NULL,
        CustomerName NVARCHAR(255) NOT NULL,
        CustomerPhone NVARCHAR(20) NOT NULL,
        CustomerAddress NVARCHAR(500) NOT NULL,
        District NVARCHAR(100) NOT NULL,
        Thana NVARCHAR(100) NOT NULL,
        Subtotal DECIMAL(18,2) NOT NULL CONSTRAINT CK_Orders_Subtotal CHECK (Subtotal >= 0),
        DeliveryFee DECIMAL(18,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_Orders_DeliveryFee CHECK (DeliveryFee >= 0),
        AdvancePaid DECIMAL(18,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_Orders_AdvancePaid CHECK (AdvancePaid >= 0),
        CodAmount DECIMAL(18,2) NOT NULL CONSTRAINT CK_Orders_CodAmount CHECK (CodAmount >= 0),
        Status NVARCHAR(50) NOT NULL DEFAULT N'PENDING'
            CONSTRAINT CK_Orders_Status CHECK (Status IN (
                N'PENDING', N'CONFIRMED', N'PROCESSING', N'DISPATCHED',
                N'DELIVERED', N'CANCELLED', N'RTO_INITIATED', N'RTO_RETURNED'
            )),
        RiskScore INT NOT NULL DEFAULT 0 CONSTRAINT CK_Orders_RiskScore CHECK (RiskScore BETWEEN 0 AND 100),
        VerificationType NVARCHAR(50) NOT NULL DEFAULT N'NONE'
            CONSTRAINT CK_Orders_Verification CHECK (VerificationType IN (N'NONE', N'IVR_OTP', N'WHATSAPP_OTP', N'MANUAL_CSR')),
        RtoReason NVARCHAR(255) NULL,
        Channel NVARCHAR(50) NOT NULL DEFAULT N'WEB'
            CONSTRAINT CK_Orders_Channel CHECK (Channel IN (N'WEB', N'FACEBOOK_CHAT', N'WHATSAPP', N'POS_OFFLINE', N'MANUAL')),
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Orders PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_Orders_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_Orders_Tenant_OrderNumber ON dbo.Orders(TenantId, OrderNumber);
    CREATE NONCLUSTERED INDEX IX_Orders_Tenant_Status_CreatedAt ON dbo.Orders(TenantId, Status, CreatedAt DESC);
    CREATE NONCLUSTERED INDEX IX_Orders_Tenant_Phone ON dbo.Orders(TenantId, CustomerPhone);
    CREATE NONCLUSTERED INDEX IX_Orders_Tenant_Channel ON dbo.Orders(TenantId, Channel);
END
GO

-- 7. OrderItems (Line Items)
IF OBJECT_ID('dbo.OrderItems', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.OrderItems (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        OrderId UNIQUEIDENTIFIER NOT NULL,
        VariantId UNIQUEIDENTIFIER NOT NULL,
        Quantity INT NOT NULL CONSTRAINT CK_OrderItems_Quantity CHECK (Quantity > 0),
        UnitPrice DECIMAL(18,2) NOT NULL CONSTRAINT CK_OrderItems_UnitPrice CHECK (UnitPrice >= 0),
        Subtotal DECIMAL(18,2) NOT NULL CONSTRAINT CK_OrderItems_Subtotal CHECK (Subtotal >= 0),
        IsReturned BIT NOT NULL DEFAULT 0,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_OrderItems PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_OrderItems_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_OrderItems_Order FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE CASCADE,
        CONSTRAINT FK_OrderItems_Variant FOREIGN KEY (VariantId) REFERENCES dbo.ProductVariants(Id) ON DELETE NO ACTION
    );

    CREATE NONCLUSTERED INDEX IX_OrderItems_Tenant_Order ON dbo.OrderItems(TenantId, OrderId);
    CREATE NONCLUSTERED INDEX IX_OrderItems_Variant ON dbo.OrderItems(VariantId);
END
GO

-- 8. CourierConsignments (Logistics Bookings & COD Tracking)
IF OBJECT_ID('dbo.CourierConsignments', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CourierConsignments (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        OrderId UNIQUEIDENTIFIER NOT NULL,
        CourierName NVARCHAR(50) NOT NULL
            CONSTRAINT CK_Courier_Name CHECK (CourierName IN (N'STEADFAST', N'PATHAO', N'REDX')),
        ConsignmentId NVARCHAR(100) NULL,
        TrackingCode NVARCHAR(100) NULL,
        WeightKg DECIMAL(6,3) NOT NULL DEFAULT 0.500 CONSTRAINT CK_Courier_Weight CHECK (WeightKg >= 0),
        DeliveryCharge DECIMAL(18,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_Courier_Charge CHECK (DeliveryCharge >= 0),
        CodToCollect DECIMAL(18,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_Courier_Cod CHECK (CodToCollect >= 0),
        Status NVARCHAR(50) NOT NULL DEFAULT N'PENDING'
            CONSTRAINT CK_Courier_Status CHECK (Status IN (
                N'PENDING', N'IN_REVIEW', N'ACCEPTED', N'CANCELLED',
                N'IN_TRANSIT', N'DELIVERED', N'RETURN_INITIATED', N'RETURN_RECEIVED'
            )),
        RemittanceStatus NVARCHAR(50) NOT NULL DEFAULT N'UNPAID'
            CONSTRAINT CK_Courier_Remittance CHECK (RemittanceStatus IN (N'UNPAID', N'PARTIAL', N'SETTLED')),
        RemittedAmount DECIMAL(18,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_Courier_Remitted CHECK (RemittedAmount >= 0),
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_CourierConsignments PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_CourierConsignments_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_CourierConsignments_Order FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE CASCADE
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_Courier_Tenant_Tracking ON dbo.CourierConsignments(TenantId, TrackingCode) WHERE TrackingCode IS NOT NULL;
    CREATE NONCLUSTERED INDEX IX_Courier_Tenant_Status ON dbo.CourierConsignments(TenantId, Status);
    CREATE NONCLUSTERED INDEX IX_Courier_Order ON dbo.CourierConsignments(OrderId);
END
GO

-- 9. MfsTransactions (bKash & Nagad Transactions)
IF OBJECT_ID('dbo.MfsTransactions', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.MfsTransactions (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        OrderId UNIQUEIDENTIFIER NULL,
        Gateway NVARCHAR(50) NOT NULL
            CONSTRAINT CK_Mfs_Gateway CHECK (Gateway IN (N'BKASH', N'NAGAD')),
        TrxId NVARCHAR(100) NOT NULL,
        SenderPhone NVARCHAR(20) NOT NULL,
        Amount DECIMAL(18,2) NOT NULL CONSTRAINT CK_Mfs_Amount CHECK (Amount >= 0),
        FeeDeducted DECIMAL(18,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_Mfs_Fee CHECK (FeeDeducted >= 0),
        Status NVARCHAR(50) NOT NULL DEFAULT N'UNMATCHED'
            CONSTRAINT CK_Mfs_Status CHECK (Status IN (N'UNMATCHED', N'MATCHED', N'REFUNDED', N'SUSPICIOUS')),
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_MfsTransactions PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_MfsTransactions_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_MfsTransactions_Order FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE SET NULL
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_Mfs_Tenant_Gateway_TrxId ON dbo.MfsTransactions(TenantId, Gateway, TrxId);
    CREATE NONCLUSTERED INDEX IX_Mfs_Tenant_Status ON dbo.MfsTransactions(TenantId, Status);
    CREATE NONCLUSTERED INDEX IX_Mfs_Tenant_SenderPhone ON dbo.MfsTransactions(TenantId, SenderPhone);
END
GO

-- 10. CustomerRiskProfiles (Fraud Risk & Communal Blacklist)
IF OBJECT_ID('dbo.CustomerRiskProfiles', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CustomerRiskProfiles (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        Phone NVARCHAR(20) NOT NULL,
        TotalOrders INT NOT NULL DEFAULT 0 CONSTRAINT CK_Risk_Total CHECK (TotalOrders >= 0),
        SuccessfulDeliveries INT NOT NULL DEFAULT 0 CONSTRAINT CK_Risk_Success CHECK (SuccessfulDeliveries >= 0),
        CancelledOrders INT NOT NULL DEFAULT 0 CONSTRAINT CK_Risk_Cancelled CHECK (CancelledOrders >= 0),
        RtoCount INT NOT NULL DEFAULT 0 CONSTRAINT CK_Risk_Rto CHECK (RtoCount >= 0),
        LastRiskScore INT NOT NULL DEFAULT 0 CONSTRAINT CK_Risk_Score CHECK (LastRiskScore BETWEEN 0 AND 100),
        IsGlobalBlacklisted BIT NOT NULL DEFAULT 0,
        BlacklistReason NVARCHAR(255) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_CustomerRiskProfiles PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_CustomerRiskProfiles_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_CustomerRiskProfiles_Tenant_Phone ON dbo.CustomerRiskProfiles(TenantId, Phone);
    CREATE NONCLUSTERED INDEX IX_CustomerRiskProfiles_Score ON dbo.CustomerRiskProfiles(TenantId, LastRiskScore);
    CREATE NONCLUSTERED INDEX IX_CustomerRiskProfiles_Blacklist ON dbo.CustomerRiskProfiles(IsGlobalBlacklisted) WHERE IsGlobalBlacklisted = 1;
END
GO

-- 11. PosApiKeys (POS Counter Scoped API Keys)
IF OBJECT_ID('dbo.PosApiKeys', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PosApiKeys (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        KeyHash NVARCHAR(255) NOT NULL,
        Label NVARCHAR(100) NOT NULL,
        IsActive BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_PosApiKeys PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_PosApiKeys_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE CASCADE
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_PosApiKeys_Tenant_KeyHash ON dbo.PosApiKeys(TenantId, KeyHash);
    CREATE NONCLUSTERED INDEX IX_PosApiKeys_Tenant_Active ON dbo.PosApiKeys(TenantId, IsActive);
END
GO

-- 12. OtpVerifications (OTP Session Verification)
IF OBJECT_ID('dbo.OtpVerifications', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.OtpVerifications (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        OrderId UNIQUEIDENTIFIER NOT NULL,
        Phone NVARCHAR(20) NOT NULL,
        OtpCodeHash NVARCHAR(255) NOT NULL,
        Method NVARCHAR(50) NOT NULL
            CONSTRAINT CK_Otp_Method CHECK (Method IN (N'IVR_CALL', N'WHATSAPP_TEXT')),
        Status NVARCHAR(50) NOT NULL DEFAULT N'PENDING'
            CONSTRAINT CK_Otp_Status CHECK (Status IN (N'PENDING', N'VERIFIED', N'EXPIRED', N'FAILED')),
        Attempts INT NOT NULL DEFAULT 0 CONSTRAINT CK_Otp_Attempts CHECK (Attempts >= 0),
        ExpiresAt DATETIMEOFFSET NOT NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_OtpVerifications PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_OtpVerifications_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_OtpVerifications_Order FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE CASCADE
    );

    CREATE NONCLUSTERED INDEX IX_Otp_Tenant_Phone ON dbo.OtpVerifications(TenantId, Phone);
    CREATE NONCLUSTERED INDEX IX_Otp_OrderId ON dbo.OtpVerifications(OrderId);
    CREATE NONCLUSTERED INDEX IX_Otp_Status_Expires ON dbo.OtpVerifications(Status, ExpiresAt);
END
GO

-- 13. BdPostalRegistry (Global 495 Thanas & 64 Districts)
IF OBJECT_ID('dbo.BdPostalRegistry', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.BdPostalRegistry (
        Id INT IDENTITY(1,1) NOT NULL,
        District NVARCHAR(100) NOT NULL,
        Thana NVARCHAR(100) NOT NULL,
        PostCode NVARCHAR(20) NULL,
        Division NVARCHAR(100) NOT NULL,
        DeliveryZone NVARCHAR(50) NOT NULL
            CONSTRAINT CK_Postal_Zone CHECK (DeliveryZone IN (N'INSIDE_DHAKA', N'OUTSIDE_DHAKA')),
        CONSTRAINT PK_BdPostalRegistry PRIMARY KEY CLUSTERED (Id)
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_BdPostalRegistry_District_Thana_PostCode 
        ON dbo.BdPostalRegistry(District, Thana, PostCode);
    CREATE NONCLUSTERED INDEX IX_BdPostalRegistry_Zone ON dbo.BdPostalRegistry(DeliveryZone);
END
GO

-- 14. AuditLogs (Immutable System Audit Trail)
IF OBJECT_ID('dbo.AuditLogs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.AuditLogs (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        UserId UNIQUEIDENTIFIER NULL,
        Action NVARCHAR(100) NOT NULL,
        EntityType NVARCHAR(100) NOT NULL,
        EntityId UNIQUEIDENTIFIER NOT NULL,
        OldValue NVARCHAR(MAX) NULL,
        NewValue NVARCHAR(MAX) NULL,
        IpAddress NVARCHAR(50) NULL,
        CorrelationId NVARCHAR(100) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_AuditLogs PRIMARY KEY CLUSTERED (Id)
    );

    CREATE NONCLUSTERED INDEX IX_AuditLogs_Tenant_Entity ON dbo.AuditLogs(TenantId, EntityType, EntityId);
    CREATE NONCLUSTERED INDEX IX_AuditLogs_Tenant_CreatedAt ON dbo.AuditLogs(TenantId, CreatedAt DESC);
    CREATE NONCLUSTERED INDEX IX_AuditLogs_Correlation ON dbo.AuditLogs(CorrelationId) WHERE CorrelationId IS NOT NULL;
END
GO
