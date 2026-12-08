-- =============================================================================
-- Migration 014: Due Manager (Courier Receivables & Customer Due Ledger)
-- =============================================================================

USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Create dbo.CustomerDueEntries (Customer Dues & Credit Ledger)
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'CustomerDueEntries')
BEGIN
    CREATE TABLE dbo.CustomerDueEntries (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        OrderId UNIQUEIDENTIFIER NULL,
        CustomerName NVARCHAR(255) NOT NULL,
        CustomerPhone NVARCHAR(20) NOT NULL,
        TotalBill DECIMAL(18,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_CustomerDue_Total CHECK (TotalBill >= 0),
        PaidAmount DECIMAL(18,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_CustomerDue_Paid CHECK (PaidAmount >= 0),
        DueAmount AS (TotalBill - PaidAmount),
        Status NVARCHAR(20) NOT NULL DEFAULT N'DUE'
            CONSTRAINT CK_CustomerDue_Status CHECK (Status IN (N'DUE', N'PARTIALLY_PAID', N'SETTLED', N'BAD_DEBT')),
        DueDate DATETIMEOFFSET NULL,
        Notes NVARCHAR(500) NULL,
        LastReminderSentAt DATETIMEOFFSET NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_CustomerDueEntries PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_CustomerDueEntries_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_CustomerDueEntries_Order FOREIGN KEY (OrderId) REFERENCES dbo.Orders(Id) ON DELETE SET NULL
    );

    CREATE NONCLUSTERED INDEX IX_CustomerDueEntries_Tenant_Status ON dbo.CustomerDueEntries(TenantId, Status);
    CREATE NONCLUSTERED INDEX IX_CustomerDueEntries_Tenant_Phone ON dbo.CustomerDueEntries(TenantId, CustomerPhone);
END
GO

-- 2. Create dbo.CustomerDuePayments (Payment transactions towards dues)
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'CustomerDuePayments')
BEGIN
    CREATE TABLE dbo.CustomerDuePayments (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        DueEntryId UNIQUEIDENTIFIER NOT NULL,
        Amount DECIMAL(18,2) NOT NULL CONSTRAINT CK_DuePayment_Amount CHECK (Amount > 0),
        PaymentMethod NVARCHAR(50) NOT NULL DEFAULT N'CASH'
            CONSTRAINT CK_DuePayment_Method CHECK (PaymentMethod IN (N'BKASH', N'NAGAD', N'BANK', N'CASH', N'OTHER')),
        TrxId NVARCHAR(100) NULL,
        Notes NVARCHAR(255) NULL,
        PaidAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_CustomerDuePayments PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_CustomerDuePayments_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_CustomerDuePayments_DueEntry FOREIGN KEY (DueEntryId) REFERENCES dbo.CustomerDueEntries(Id) ON DELETE CASCADE
    );

    CREATE NONCLUSTERED INDEX IX_CustomerDuePayments_Tenant_Due ON dbo.CustomerDuePayments(TenantId, DueEntryId);
END
GO

-- 3. Create dbo.CourierSettlementRecords (Courier settlement payouts)
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'CourierSettlementRecords')
BEGIN
    CREATE TABLE dbo.CourierSettlementRecords (
        Id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        TenantId UNIQUEIDENTIFIER NOT NULL,
        CourierName NVARCHAR(50) NOT NULL,
        BatchReference NVARCHAR(100) NULL,
        SettledAmount DECIMAL(18,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_CourierSettlement_Amount CHECK (SettledAmount >= 0),
        SettlementMethod NVARCHAR(50) NOT NULL DEFAULT N'BANK'
            CONSTRAINT CK_CourierSettlement_Method CHECK (SettlementMethod IN (N'BANK', N'BKASH', N'NAGAD', N'CASH')),
        BankReference NVARCHAR(100) NULL,
        ConsignmentsSettled INT NOT NULL DEFAULT 0,
        SettledAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        Notes NVARCHAR(500) NULL,
        CreatedAt DATETIMEOFFSET NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_CourierSettlementRecords PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT FK_CourierSettlementRecords_Tenant FOREIGN KEY (TenantId) REFERENCES dbo.Tenants(Id) ON DELETE NO ACTION
    );

    CREATE NONCLUSTERED INDEX IX_CourierSettlement_Tenant_Courier ON dbo.CourierSettlementRecords(TenantId, CourierName, SettledAt);
END
GO

-- 4. Add Settlement tracking columns to dbo.CourierConsignments
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.CourierConsignments') AND name = 'SettlementRecordId'
)
BEGIN
    ALTER TABLE dbo.CourierConsignments ADD SettlementRecordId UNIQUEIDENTIFIER NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.CourierConsignments') AND name = 'SettledAt'
)
BEGIN
    ALTER TABLE dbo.CourierConsignments ADD SettledAt DATETIMEOFFSET NULL;
END
GO
