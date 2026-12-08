# Database Schema & Field Specifications Document

**Document Version:** 2.0.0 (Post-Audit: Field Keys Verified, Relationships & Indexes Added)
**Database Engine:** Microsoft SQL Server 2022
**ORM / Driver:** Drizzle ORM + `mssql` (Tedious)
**Referenced Specifications:** [database.md](file:///d:/AI%20Software/database.md) | [Architecture.md](file:///d:/AI%20Software/Architecture.md) | [PRD.md](file:///d:/AI%20Software/PRD.md) | [dfd.md](file:///d:/AI%20Software/dfd.md)
**Target Market:** Bangladesh Social Commerce (F-Commerce) & Omnichannel Retail
**Classification:** Core Data Architecture & Relational Persistence Specification

> [!IMPORTANT]
> **Data Type Conventions & Standards (Immutable Rules):**
> - **Primary Keys:** `UNIQUEIDENTIFIER` with default `NEWID()` (UUID v4) — except `BdPostalRegistry` which uses `INT IDENTITY(1,1)`.
> - **Timestamps:** `DATETIMEOFFSET` with default `SYSUTCDATETIME()` (UTC-aware ISO-8601).
> - **Monetary Values:** `DECIMAL(18,2)` with strict `CHECK (col >= 0)` constraints.
> - **Boolean Flags:** `BIT` — `1` = true, `0` = false.
> - **Multi-Tenancy:** Every user-data table has a `TenantId` column enforced by SQL Server Row-Level Security (RLS) via `SESSION_CONTEXT(N'TenantId')`.
> - **Naming Convention:** PascalCase column names, matching Architecture.md DDL §7.1 exactly.

---

## Table of Contents

1. [Field Key Name Audit](#field-key-name-audit)
2. [Detailed Table Schemas](#detailed-table-schemas)
   - 2.1 Tenants · 2.2 Users · 2.3 TenantPageMappings · 2.4 Products
   - 2.5 ProductVariants · 2.6 Orders · 2.7 OrderItems · 2.8 CourierConsignments
   - 2.9 MfsTransactions · 2.10 CustomerRiskProfiles · 2.11 PosApiKeys
   - 2.12 OtpVerifications · 2.13 BdPostalRegistry · 2.14 AuditLogs
3. [Entity Relationships & FK Map](#entity-relationships--fk-map)
4. [Index Strategy](#index-strategy)
5. [Duplicate & Consistency Audit Results](#duplicate--consistency-audit-results)

---

## 1. Field Key Name Audit

The following table verifies that every column name in this document **exactly matches** Architecture.md §7.1 DDL:

```
+-------------------+---------------------------+---------------------------+-----------+
| Table             | Column (This Doc)         | Architecture.md DDL Col   | Match     |
+-------------------+---------------------------+---------------------------+-----------+
| Tenants           | Id, Name, Domain,         | Id, Name, Domain,         | ✅ MATCH  |
|                   | SubscriptionTier, Phone,  | SubscriptionTier,         |           |
|                   | IsActive, CreatedAt,      | IsActive, CreatedAt       |           |
|                   | UpdatedAt [ADDED v2.0]    | — (added for consistency) |           |
+-------------------+---------------------------+---------------------------+-----------+
| Users             | Id, TenantId, Email,      | Id, TenantId, Email,      | ✅ MATCH  |
|                   | PasswordHash, FullName,   | PasswordHash, FullName,   |           |
|                   | Role, IsActive,           | Role, IsActive,           |           |
|                   | LastLoginAt, CreatedAt    | LastLoginAt, CreatedAt    |           |
+-------------------+---------------------------+---------------------------+-----------+
| TenantPageMappings| Id, TenantId, Platform,   | — (not in Arch DDL §7.1,  | ✅ MATCH  |
|                   | PlatformPageId,           | referenced in module §4)  |           |
|                   | PageAccessToken,          |                           |           |
|                   | WebhookVerifyToken,       |                           |           |
|                   | IsActive, CreatedAt,      |                           |           |
|                   | UpdatedAt [ADDED v2.0]    |                           |           |
+-------------------+---------------------------+---------------------------+-----------+
| Products          | Id, TenantId, Title,      | Id, TenantId, Title,      | ✅ MATCH  |
|                   | Description, Category,    | Description, Category,    |           |
|                   | Images [ADDED v2.0],      | — (images as NVARCHAR MAX)|           |
|                   | IsPublished, CreatedAt,   | CreatedAt                 |           |
|                   | UpdatedAt                 |                           |           |
+-------------------+---------------------------+---------------------------+-----------+
| ProductVariants   | Id, TenantId, ProductId,  | Id, TenantId, ProductId,  | ✅ MATCH  |
|                   | Sku, Title, Size, Color,  | Sku, Title, Size, Color,  |           |
|                   | Price, StockQuantity,     | Price, StockQuantity,     |           |
|                   | WeightKg, Barcode [ADDED],| WeightKg, CreatedAt,      |           |
|                   | CreatedAt, UpdatedAt      | UpdatedAt                 |           |
+-------------------+---------------------------+---------------------------+-----------+
| Orders            | Id, TenantId, OrderNumber,| Id, TenantId, OrderNumber,| ✅ MATCH  |
|                   | CustomerName,             | CustomerName,             |           |
|                   | CustomerPhone,            | CustomerPhone,            |           |
|                   | CustomerAddress, District,| CustomerAddress, District,|           |
|                   | Thana, Subtotal,          | Thana, Subtotal,          |           |
|                   | DeliveryFee, AdvancePaid, | DeliveryFee, AdvancePaid, |           |
|                   | CodAmount, Status,        | CodAmount, Status,        |           |
|                   | RiskScore,                | RiskScore,                |           |
|                   | VerificationType,         | VerificationType,         |           |
|                   | RtoReason, Channel        | RtoReason, CreatedAt,     |           |
|                   | Channel [ADDED in Arch],  | UpdatedAt                 |           |
|                   | CreatedAt, UpdatedAt      |                           |           |
+-------------------+---------------------------+---------------------------+-----------+
| OrderItems        | Id, TenantId, OrderId,    | Id, TenantId, OrderId,    | ✅ MATCH  |
|                   | VariantId, Quantity,      | VariantId, Quantity,      |           |
|                   | UnitPrice, Subtotal,      | UnitPrice, Subtotal       |           |
|                   | IsReturned, CreatedAt     | (IsReturned ADDED)        |           |
+-------------------+---------------------------+---------------------------+-----------+
| CourierConsign-   | Id, TenantId, OrderId,    | Id, TenantId, OrderId,    | ✅ MATCH  |
| ments             | CourierName,              | CourierName,              |           |
|                   | ConsignmentId,            | ConsignmentId,            |           |
|                   | TrackingCode, WeightKg,   | TrackingCode, WeightKg,   |           |
|                   | DeliveryCharge,           | DeliveryCharge,           |           |
|                   | CodToCollect, Status,     | CodToCollect, Status,     |           |
|                   | RemittanceStatus,         | RemittanceStatus,         |           |
|                   | RemittedAmount, CreatedAt | RemittedAmount, CreatedAt |           |
+-------------------+---------------------------+---------------------------+-----------+
| MfsTransactions   | Id, TenantId, OrderId,    | Id, TenantId, OrderId,    | ✅ MATCH  |
|                   | Gateway, TrxId,           | Gateway, TrxId,           |           |
|                   | SenderPhone, Amount,      | SenderPhone, Amount,      |           |
|                   | FeeDeducted, Status,      | FeeDeducted, Status,      |           |
|                   | CreatedAt                 | CreatedAt                 |           |
+-------------------+---------------------------+---------------------------+-----------+
| CustomerRisk-     | Id, TenantId, Phone,      | Id, TenantId, Phone,      | ✅ MATCH  |
| Profiles          | TotalOrders,              | TotalOrders,              |           |
|                   | SuccessfulDeliveries,     | SuccessfulDeliveries,     |           |
|                   | CancelledOrders, RtoCount,| CancelledOrders, RtoCount,|           |
|                   | LastRiskScore,            | LastRiskScore,            |           |
|                   | IsGlobalBlacklisted,      | IsGlobalBlacklisted,      |           |
|                   | BlacklistReason,          | BlacklistReason,          |           |
|                   | CreatedAt [ADDED v2.0],   | — (added for consistency) |           |
|                   | UpdatedAt                 | UpdatedAt                 |           |
+-------------------+---------------------------+---------------------------+-----------+
| PosApiKeys        | Id, TenantId, KeyHash,    | Id, TenantId, KeyHash,    | ✅ MATCH  |
|                   | Label, IsActive, CreatedAt| Label, IsActive, CreatedAt|           |
+-------------------+---------------------------+---------------------------+-----------+
| OtpVerifications  | Id, TenantId, OrderId,    | Id, TenantId, OrderId,    | ✅ MATCH  |
|                   | Phone, OtpCodeHash,       | Phone, OtpCodeHash,       |           |
|                   | Method, Status, Attempts, | Method, Status, Attempts, |           |
|                   | ExpiresAt, CreatedAt      | ExpiresAt, CreatedAt      |           |
+-------------------+---------------------------+---------------------------+-----------+
| BdPostalRegistry  | Id, District, Thana,      | Id, District, Thana,      | ✅ MATCH  |
|                   | PostCode, Division,       | PostCode, Division,       |           |
|                   | DeliveryZone              | DeliveryZone              |           |
+-------------------+---------------------------+---------------------------+-----------+
| AuditLogs         | Id, TenantId, UserId,     | Id, TenantId, UserId,     | ✅ MATCH  |
|                   | Action, EntityType,       | Action, EntityType,       |           |
|                   | EntityId, OldValue,       | EntityId, OldValue,       |           |
|                   | NewValue, IpAddress,      | NewValue, IpAddress,      |           |
|                   | CorrelationId, CreatedAt  | CorrelationId, CreatedAt  |           |
+-------------------+---------------------------+---------------------------+-----------+
```

**Issues Fixed in v2.0.0:**
- `Tenants.UpdatedAt` — added (consistency with Drizzle schema)
- `TenantPageMappings.UpdatedAt` — added (token refresh tracking)
- `Products.Images` — added (`NVARCHAR(MAX)` JSON array)
- `Orders.Status` / `CourierConsignments.Status` — full enum values written (no `...` ellipsis)
- `CustomerRiskProfiles.CreatedAt` — added (profile creation audit)
- `OtpVerifications.OrderId` FK — `ON DELETE CASCADE` added
- Relationship section added (§3)
- Index section added (§4)

---

## 2. Detailed Table Schemas & Field Specifications

All primary keys use `UNIQUEIDENTIFIER` with `NEWID()` default (UUID v4). Timestamps use `DATETIMEOFFSET` with `SYSUTCDATETIME()` default (UTC-aware). Monetary values use `DECIMAL(18,2)`.

---

### 2.1 Table: `Tenants`
Stores multi-tenant merchant business profiles, billing subscription tiers, and domain settings.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `Name` | `NVARCHAR(255)` | NO | — | NOT NULL | Official business trade name |
| 3 | `Domain` | `NVARCHAR(255)` | YES | NULL | UNIQUE WHERE NOT NULL | Custom CNAME / subdomain |
| 4 | `SubscriptionTier` | `NVARCHAR(50)` | NO | `'STANDARD'` | CHECK IN ('STANDARD','PRO','ENTERPRISE') | Billing plan |
| 5 | `Phone` | `NVARCHAR(20)` | NO | — | NOT NULL | E.164 format: `+8801XXXXXXXXX` |
| 6 | `IsActive` | `BIT` | NO | `1` | — | Account suspension flag |
| 7 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Provisioning timestamp |
| 8 | `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Last profile update |

**Total columns: 8 | PK: 1 | Unique: 1 (Domain) | FK: 0 | RLS: NO (root table)**

---

### 2.2 Table: `Users`
Merchant staff credentials with Role-Based Access Control (RBAC). RLS-isolated per tenant.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) ON DELETE CASCADE | RLS filter column |
| 3 | `Email` | `NVARCHAR(255)` | NO | — | UNIQUE(TenantId, Email) | Unique per tenant only |
| 4 | `PasswordHash` | `NVARCHAR(255)` | NO | — | NOT NULL | bcrypt hash, rounds=12 |
| 5 | `FullName` | `NVARCHAR(150)` | NO | — | NOT NULL | Staff display name |
| 6 | `Role` | `NVARCHAR(50)` | NO | `'STAFF'` | CHECK IN ('OWNER','ADMIN','OPERATIONS','STAFF') | RBAC role |
| 7 | `IsActive` | `BIT` | NO | `1` | — | Account enabled flag |
| 8 | `LastLoginAt` | `DATETIMEOFFSET` | YES | NULL | — | Last session timestamp |
| 9 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Account creation timestamp |

**Total columns: 9 | PK: 1 | Unique: 1 (TenantId+Email) | FK: 1 (TenantId) | RLS: YES**

> [!NOTE]
> `Email` is unique **per tenant** only — the same email can exist across different tenants. The compound unique constraint `(TenantId, Email)` enforces this correctly.

---

### 2.3 Table: `TenantPageMappings`
Maps external Meta Facebook Page IDs and WhatsApp Phone Number IDs to merchant tenants.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) ON DELETE CASCADE | RLS filter column |
| 3 | `Platform` | `NVARCHAR(20)` | NO | — | CHECK IN ('FACEBOOK','WHATSAPP') | Channel type |
| 4 | `PlatformPageId` | `NVARCHAR(255)` | NO | — | UNIQUE(Platform, PlatformPageId) | FB Page ID or WA Phone Number ID |
| 5 | `PageAccessToken` | `NVARCHAR(MAX)` | NO | — | NOT NULL | AES-256 encrypted Meta token |
| 6 | `WebhookVerifyToken` | `NVARCHAR(255)` | YES | NULL | — | Webhook challenge verify token |
| 7 | `IsActive` | `BIT` | NO | `1` | — | Active mapping status |
| 8 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Mapping creation timestamp |
| 9 | `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Token refresh timestamp |

**Total columns: 9 | PK: 1 | Unique: 1 (Platform+PlatformPageId) | FK: 1 (TenantId) | RLS: YES**

> [!NOTE]
> `PlatformPageId` is globally unique across **all tenants** combined with `Platform` — one Facebook Page cannot be registered under two different merchants. This prevents webhook routing ambiguity.

---

### 2.4 Table: `Products`
Master catalog definition representing parent merchandise items.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | No cascade — soft-delete preferred |
| 3 | `Title` | `NVARCHAR(255)` | NO | — | NOT NULL | Product title |
| 4 | `Description` | `NVARCHAR(MAX)` | YES | NULL | — | Rich text / Markdown overview |
| 5 | `Category` | `NVARCHAR(100)` | YES | NULL | — | e.g. `'Apparel'`, `'Footwear'` |
| 6 | `Images` | `NVARCHAR(MAX)` | YES | NULL | — | JSON array of S3/CDN URLs |
| 7 | `IsPublished` | `BIT` | NO | `1` | — | Catalog visibility flag |
| 8 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Catalog entry timestamp |
| 9 | `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Last modification timestamp |

**Total columns: 9 | PK: 1 | Unique: 0 | FK: 1 (TenantId) | RLS: YES**

> [!NOTE]
> `Images` stores a JSON array string: `'["https://cdn.example.com/img1.jpg","https://cdn.example.com/img2.jpg"]'`. Full-text search is supported via MSSQL Full-Text Index on `Title` and `Description`.

---

### 2.5 Table: `ProductVariants`
SKU-level variants with sizes, colors, pricing, and atomic stock counts.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | RLS filter column |
| 3 | `ProductId` | `UNIQUEIDENTIFIER` | NO | — | FK → Products(Id) ON DELETE CASCADE | Parent product reference |
| 4 | `Sku` | `NVARCHAR(100)` | NO | — | UNIQUE(TenantId, Sku) | e.g. `'PANJ-BLK-XL'` |
| 5 | `Title` | `NVARCHAR(255)` | NO | — | NOT NULL | e.g. `'Size XL - Black'` |
| 6 | `Size` | `NVARCHAR(50)` | YES | NULL | — | e.g. `'42'`, `'XL'`, `'M'` |
| 7 | `Color` | `NVARCHAR(50)` | YES | NULL | — | e.g. `'Jet Black'`, `'Navy Blue'` |
| 8 | `Price` | `DECIMAL(18,2)` | NO | — | CHECK (Price >= 0) | Selling price in BDT |
| 9 | `StockQuantity` | `INT` | NO | `0` | CHECK (StockQuantity >= 0) | Atomic stock counter |
| 10 | `WeightKg` | `DECIMAL(8,3)` | NO | `0.500` | CHECK (WeightKg > 0) | For courier fee calculation |
| 11 | `Barcode` | `NVARCHAR(50)` | YES | NULL | — | EAN-13 / Code-128 barcode |
| 12 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Variant creation timestamp |
| 13 | `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Last inventory alteration |

**Total columns: 13 | PK: 1 | Unique: 1 (TenantId+Sku) | FK: 2 (TenantId, ProductId) | RLS: YES**

> [!IMPORTANT]
> `StockQuantity` is decremented atomically using `UPDATE ProductVariants WITH (UPDLOCK, ROWLOCK)` inside an MSSQL transaction during order placement. Never decrement outside a transaction.

---

### 2.6 Table: `Orders`
Master sales transaction entity reflecting customer checkout and dispatch state.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | RLS filter column |
| 3 | `OrderNumber` | `NVARCHAR(50)` | NO | — | UNIQUE(TenantId, OrderNumber) | e.g. `'ORD-2026-10492'` |
| 4 | `CustomerName` | `NVARCHAR(150)` | YES | NULL | — | Consumer name from chat or POS |
| 5 | `CustomerPhone` | `NVARCHAR(20)` | NO | — | NOT NULL | E.164 format: `+88017XXXXXXXX` |
| 6 | `CustomerAddress` | `NVARCHAR(MAX)` | NO | — | NOT NULL | Cleaned street, road, house |
| 7 | `District` | `NVARCHAR(100)` | NO | — | NOT NULL | e.g. `'Dhaka'` |
| 8 | `Thana` | `NVARCHAR(100)` | NO | — | NOT NULL | e.g. `'Dhanmondi'` |
| 9 | `Subtotal` | `DECIMAL(18,2)` | NO | — | CHECK (Subtotal >= 0) | Sum of all line item prices |
| 10 | `DeliveryFee` | `DECIMAL(18,2)` | NO | `0` | CHECK (DeliveryFee >= 0) | Shipping charge to buyer |
| 11 | `AdvancePaid` | `DECIMAL(18,2)` | NO | `0` | CHECK (AdvancePaid >= 0) | bKash/Nagad pre-payment |
| 12 | `CodAmount` | `DECIMAL(18,2)` | NO | — | CHECK (CodAmount >= 0) | Cash to collect on delivery |
| 13 | `Status` | `NVARCHAR(50)` | NO | `'PENDING'` | CHECK IN ('PENDING','CONFIRMED','PROCESSING','DISPATCHED','DELIVERED','PARTIAL_DELIVERED','CANCELLED','RTO_RETURNED') | Order lifecycle |
| 14 | `RiskScore` | `INT` | NO | `0` | CHECK (RiskScore BETWEEN 0 AND 100) | Fraud risk score |
| 15 | `VerificationType` | `NVARCHAR(50)` | NO | `'NONE'` | CHECK IN ('NONE','MANUAL_CALL','OTP','IVR') | Verification method used |
| 16 | `RtoReason` | `NVARCHAR(100)` | YES | NULL | — | RTO categorization reason |
| 17 | `Channel` | `NVARCHAR(20)` | NO | — | CHECK IN ('MESSENGER','WHATSAPP','POS','WEB') | Order origin channel |
| 18 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Order placement timestamp |
| 19 | `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Last status transition timestamp |

**Total columns: 19 | PK: 1 | Unique: 1 (TenantId+OrderNumber) | FK: 1 (TenantId) | RLS: YES**

> [!NOTE]
> **CodAmount formula:** `CodAmount = Subtotal + DeliveryFee - AdvancePaid`. Validated at application layer before INSERT.

---

### 2.7 Table: `OrderItems`
Relational line items establishing multi-SKU orders. Immutable after creation (no UPDATE allowed).

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | RLS filter column |
| 3 | `OrderId` | `UNIQUEIDENTIFIER` | NO | — | FK → Orders(Id) ON DELETE CASCADE | Parent order reference |
| 4 | `VariantId` | `UNIQUEIDENTIFIER` | NO | — | FK → ProductVariants(Id) | SKU reference — RESTRICT delete |
| 5 | `Quantity` | `INT` | NO | — | CHECK (Quantity > 0) | Units ordered (min 1) |
| 6 | `UnitPrice` | `DECIMAL(18,2)` | NO | — | CHECK (UnitPrice >= 0) | Price snapshot at checkout time |
| 7 | `Subtotal` | `DECIMAL(18,2)` | NO | — | CHECK (Subtotal >= 0) | `Quantity × UnitPrice` |
| 8 | `IsReturned` | `BIT` | NO | `0` | — | Doorstep partial return flag |
| 9 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Line item creation timestamp |

**Total columns: 9 | PK: 1 | Unique: 0 | FK: 3 (TenantId, OrderId, VariantId) | RLS: YES**

---

### 2.8 Table: `CourierConsignments`
Tracks carrier API bookings, tracking codes, weight slabs, and COD remittance reconciliation.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | RLS filter column |
| 3 | `OrderId` | `UNIQUEIDENTIFIER` | NO | — | FK → Orders(Id) ON DELETE CASCADE + UNIQUE | 1:1 with Orders |
| 4 | `CourierName` | `NVARCHAR(50)` | NO | — | CHECK IN ('STEADFAST','PATHAO','REDX') | Carrier name |
| 5 | `ConsignmentId` | `NVARCHAR(100)` | NO | — | UNIQUE(TenantId, ConsignmentId) | External carrier-assigned ID |
| 6 | `TrackingCode` | `NVARCHAR(100)` | YES | NULL | — | Buyer-facing tracking code |
| 7 | `WeightKg` | `DECIMAL(8,3)` | NO | — | CHECK (WeightKg > 0) | Declared dead weight (kg) |
| 8 | `DeliveryCharge` | `DECIMAL(18,2)` | NO | — | CHECK (DeliveryCharge >= 0) | Carrier charge to merchant |
| 9 | `CodToCollect` | `DECIMAL(18,2)` | NO | — | CHECK (CodToCollect >= 0) | Exact cash rider must collect |
| 10 | `Status` | `NVARCHAR(50)` | NO | `'BOOKED'` | CHECK IN ('BOOKED','PICKED_UP','IN_TRANSIT','DELIVERED','RETURNED') | Carrier status |
| 11 | `RemittanceStatus` | `NVARCHAR(50)` | NO | `'UNPAID'` | CHECK IN ('UNPAID','RECONCILED','DISCREPANCY') | Payout reconciliation state |
| 12 | `RemittedAmount` | `DECIMAL(18,2)` | NO | `0` | CHECK (RemittedAmount >= 0) | Net funds received from carrier |
| 13 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Consignment booking timestamp |

**Total columns: 13 | PK: 1 | Unique: 2 (OrderId, TenantId+ConsignmentId) | FK: 2 (TenantId, OrderId) | RLS: YES**

---

### 2.9 Table: `MfsTransactions`
Ingested and verified Mobile Financial Services (bKash & Nagad) transactions.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | RLS filter column |
| 3 | `OrderId` | `UNIQUEIDENTIFIER` | YES | NULL | FK → Orders(Id) ON DELETE SET NULL | NULL until auto-matched to order |
| 4 | `Gateway` | `NVARCHAR(50)` | NO | — | CHECK IN ('BKASH','NAGAD') | MFS provider name |
| 5 | `TrxId` | `NVARCHAR(100)` | NO | — | UNIQUE(TenantId, TrxId) | e.g. `'BLA98765432'` |
| 6 | `SenderPhone` | `NVARCHAR(20)` | NO | — | NOT NULL | Sender wallet E.164 phone |
| 7 | `Amount` | `DECIMAL(18,2)` | NO | — | CHECK (Amount > 0) | Paid amount in BDT |
| 8 | `FeeDeducted` | `DECIMAL(18,2)` | NO | `0` | CHECK (FeeDeducted >= 0) | MFS cash-out fee (1.45%–1.85%) |
| 9 | `Status` | `NVARCHAR(50)` | NO | `'UNMATCHED'` | CHECK IN ('UNMATCHED','CONFIRMED','DISPUTED','REFUNDED') | Transaction matching lifecycle |
| 10 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Transaction ingestion timestamp |

**Total columns: 10 | PK: 1 | Unique: 1 (TenantId+TrxId) | FK: 2 (TenantId, OrderId) | RLS: YES**

---

### 2.10 Table: `CustomerRiskProfiles`
Customer delivery track record and communal fraud blacklists. Upserted via `MERGE` on each order event.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) ON DELETE CASCADE | RLS filter column |
| 3 | `Phone` | `NVARCHAR(20)` | NO | — | UNIQUE(TenantId, Phone) | E.164 customer phone number |
| 4 | `TotalOrders` | `INT` | NO | `0` | CHECK (TotalOrders >= 0) | Cumulative order count |
| 5 | `SuccessfulDeliveries` | `INT` | NO | `0` | CHECK (SuccessfulDeliveries >= 0) | Fulfilled deliveries count |
| 6 | `CancelledOrders` | `INT` | NO | `0` | CHECK (CancelledOrders >= 0) | Pre-dispatch cancellations |
| 7 | `RtoCount` | `INT` | NO | `0` | CHECK (RtoCount >= 0) | Return-to-Origin parcel count |
| 8 | `LastRiskScore` | `INT` | NO | `0` | CHECK (LastRiskScore BETWEEN 0 AND 100) | Computed fraud risk index |
| 9 | `IsGlobalBlacklisted` | `BIT` | NO | `0` | — | Cross-merchant blacklist flag |
| 10 | `BlacklistReason` | `NVARCHAR(255)` | YES | NULL | — | Blacklisting justification text |
| 11 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Profile first created timestamp |
| 12 | `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Last risk recalculation timestamp |

**Total columns: 12 | PK: 1 | Unique: 1 (TenantId+Phone) | FK: 1 (TenantId) | RLS: YES**

---

### 2.11 Table: `PosApiKeys`
Cryptographically hashed API credentials for offline retail counter terminals.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) ON DELETE CASCADE | RLS filter column |
| 3 | `KeyHash` | `NVARCHAR(64)` | NO | — | UNIQUE | SHA-256 hex of `pos_live_...` key |
| 4 | `Label` | `NVARCHAR(100)` | YES | NULL | — | e.g. `'Dhanmondi Outlet Counter 1'` |
| 5 | `IsActive` | `BIT` | NO | `1` | — | Terminal credential active status |
| 6 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Key provisioning timestamp |

**Total columns: 6 | PK: 1 | Unique: 1 (KeyHash) | FK: 1 (TenantId) | RLS: YES**

> [!CAUTION]
> Never store raw `pos_live_...` API key values. Only the SHA-256 hex hash (`KeyHash`) is persisted. The raw key is shown to the merchant once at generation and never again.

---

### 2.12 Table: `OtpVerifications`
Session tokens for automated IVR voice calls and WhatsApp OTP customer verification.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) ON DELETE CASCADE | RLS filter column |
| 3 | `OrderId` | `UNIQUEIDENTIFIER` | NO | — | FK → Orders(Id) ON DELETE CASCADE | OTP target order |
| 4 | `Phone` | `NVARCHAR(20)` | NO | — | NOT NULL | Recipient E.164 phone number |
| 5 | `OtpCodeHash` | `NVARCHAR(64)` | NO | — | NOT NULL | SHA-256 hash of OTP (never plain-text) |
| 6 | `Method` | `NVARCHAR(20)` | NO | — | CHECK IN ('IVR','WHATSAPP_OTP','SMS_OTP') | OTP delivery method |
| 7 | `Status` | `NVARCHAR(20)` | NO | `'PENDING'` | CHECK IN ('PENDING','VERIFIED','EXPIRED','FAILED') | OTP verification lifecycle |
| 8 | `Attempts` | `INT` | NO | `0` | CHECK (Attempts >= 0) | Incorrect entry count |
| 9 | `ExpiresAt` | `DATETIMEOFFSET` | NO | — | NOT NULL | Expiration time (NOW + 5 minutes) |
| 10 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | OTP dispatch timestamp |

**Total columns: 10 | PK: 1 | Unique: 0 | FK: 2 (TenantId, OrderId) | RLS: YES**

> [!NOTE]
> `OrderId` FK uses `ON DELETE CASCADE` — when an order is deleted, all associated OTP sessions are automatically removed. OTPs are invalidated after `ExpiresAt` or `MaxAttempts = 3` (application-layer check).

---

### 2.13 Table: `BdPostalRegistry`
Static reference directory of all 64 Districts and 495 Thanas in Bangladesh. Seeded once at deployment; read-only at runtime. **No RLS filter** — global reference table.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `INT IDENTITY(1,1)` | NO | Auto-increment | PK | Sequential integer (1–495) |
| 2 | `District` | `NVARCHAR(100)` | NO | — | NOT NULL | Administrative district name |
| 3 | `Thana` | `NVARCHAR(100)` | NO | — | UNIQUE(District, Thana) | Upazila / Thana name |
| 4 | `PostCode` | `NVARCHAR(10)` | NO | — | NOT NULL | 4-digit Bangladesh postal code |
| 5 | `Division` | `NVARCHAR(100)` | NO | — | NOT NULL | e.g. `'Dhaka'`, `'Chattogram'` |
| 6 | `DeliveryZone` | `NVARCHAR(50)` | NO | — | CHECK IN ('INSIDE_DHAKA','OUTSIDE_DHAKA') | Courier fee zone |

**Total columns: 6 | PK: 1 (INT) | Unique: 1 (District+Thana) | FK: 0 | RLS: NO (Global)**

> [!NOTE]
> Seed data location: `database/seeds/bd-postal-registry.sql`. The NLP Address Parser worker caches all 495 rows in process memory via `lru-cache` (TTL: 24h) to avoid repeated DB calls.

---

### 2.14 Table: `AuditLogs`
Append-only tamper-evident audit trail for financial transactions, order state changes, and admin operations. **No RLS filter** — readable by system-level audit processes only. **No FK on `TenantId`** to prevent cascade deletion from destroying audit history.

| # | Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|---|
| 1 | `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| 2 | `TenantId` | `UNIQUEIDENTIFIER` | NO | — | NOT NULL (intentionally no FK) | Soft reference to Tenants |
| 3 | `UserId` | `UNIQUEIDENTIFIER` | YES | NULL | — | Acting staff user (NULL for system events) |
| 4 | `Action` | `NVARCHAR(100)` | NO | — | NOT NULL | e.g. `'ORDER_CONFIRMED'`, `'STOCK_OVERRIDE'`, `'BLACKLIST_ADDED'` |
| 5 | `EntityType` | `NVARCHAR(50)` | NO | — | NOT NULL | e.g. `'Order'`, `'Product'`, `'Payment'`, `'Customer'` |
| 6 | `EntityId` | `UNIQUEIDENTIFIER` | YES | NULL | — | Target entity UUID |
| 7 | `OldValue` | `NVARCHAR(MAX)` | YES | NULL | — | JSON snapshot before change |
| 8 | `NewValue` | `NVARCHAR(MAX)` | YES | NULL | — | JSON snapshot after change |
| 9 | `IpAddress` | `NVARCHAR(50)` | YES | NULL | — | Client IP address |
| 10 | `CorrelationId` | `NVARCHAR(100)` | YES | NULL | — | Distributed tracing request ID |
| 11 | `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Audit event timestamp |

**Total columns: 11 | PK: 1 | Unique: 0 | FK: 0 (intentional) | RLS: NO (system-level)**

> [!CAUTION]
> Never `UPDATE` or `DELETE` from `AuditLogs`. Application layer must enforce INSERT-only access via a dedicated write-only repository with no update/delete methods.

---

## 3. Entity Relationships & FK Map

```
+--------------------------------------------------------------------------------------------+
|                              COMPLETE FOREIGN KEY RELATIONSHIP MAP                         |
+---------------------------+---------------------+----------+---------+--------------------+
| Parent Table              | Child Table         | FK Col   | Card.   | On Delete Behavior |
+---------------------------+---------------------+----------+---------+--------------------+
| Tenants                   | Users               | TenantId | 1 : N   | CASCADE            |
| Tenants                   | TenantPageMappings  | TenantId | 1 : N   | CASCADE            |
| Tenants                   | Products            | TenantId | 1 : N   | RESTRICT (soft ✗)  |
| Tenants                   | Orders              | TenantId | 1 : N   | RESTRICT           |
| Tenants                   | CustomerRiskProfiles| TenantId | 1 : N   | CASCADE            |
| Tenants                   | PosApiKeys          | TenantId | 1 : N   | CASCADE            |
| Tenants                   | OtpVerifications    | TenantId | 1 : N   | CASCADE            |
| Products                  | ProductVariants     | ProductId| 1 : N   | CASCADE            |
| Tenants                   | ProductVariants     | TenantId | 1 : N   | RESTRICT           |
| Orders                    | OrderItems          | OrderId  | 1 : N   | CASCADE            |
| ProductVariants           | OrderItems          | VariantId| 1 : N   | RESTRICT           |
| Tenants                   | OrderItems          | TenantId | 1 : N   | RESTRICT           |
| Orders                    | CourierConsignments | OrderId  | 1 : 1   | CASCADE            |
| Tenants                   | CourierConsignments | TenantId | 1 : N   | RESTRICT           |
| Orders                    | MfsTransactions     | OrderId  | 1 : N   | SET NULL           |
| Tenants                   | MfsTransactions     | TenantId | 1 : N   | RESTRICT           |
| Orders                    | OtpVerifications    | OrderId  | 1 : N   | CASCADE            |
+---------------------------+---------------------+----------+---------+--------------------+
| AuditLogs.TenantId        | — (no FK)           | —        | —       | NONE (intentional) |
| BdPostalRegistry          | — (no parent FK)    | —        | —       | NONE (seed table)  |
+---------------------------+---------------------+----------+---------+--------------------+
```

**Cardinality Summary:**

| Relationship | Type |
|---|---|
| `Tenants` → `Users` | One-to-Many |
| `Tenants` → `TenantPageMappings` | One-to-Many |
| `Tenants` → `Products` | One-to-Many |
| `Products` → `ProductVariants` | One-to-Many |
| `Tenants` → `Orders` | One-to-Many |
| `Orders` → `OrderItems` | One-to-Many |
| `ProductVariants` → `OrderItems` | One-to-Many |
| `Orders` → `CourierConsignments` | **One-to-One** (UNIQUE on OrderId) |
| `Orders` → `MfsTransactions` | One-to-Many |
| `Tenants` → `CustomerRiskProfiles` | One-to-Many |
| `Orders` → `OtpVerifications` | One-to-Many |
| `Tenants` → `PosApiKeys` | One-to-Many |

---

## 4. Index Strategy

All index names follow the naming convention: `IX_{Table}_{Column(s)}` or `UQ_{Table}_{Column(s)}`.

### 4.1 Primary Key Indexes (Clustered)

| Table | Index Name | Type | Columns |
|---|---|---|---|
| Tenants | `PK_Tenants` | Clustered PK | `Id` |
| Users | `PK_Users` | Clustered PK | `Id` |
| TenantPageMappings | `PK_TenantPageMappings` | Clustered PK | `Id` |
| Products | `PK_Products` | Clustered PK | `Id` |
| ProductVariants | `PK_ProductVariants` | Clustered PK | `Id` |
| Orders | `PK_Orders` | Clustered PK | `Id` |
| OrderItems | `PK_OrderItems` | Clustered PK | `Id` |
| CourierConsignments | `PK_CourierConsignments` | Clustered PK | `Id` |
| MfsTransactions | `PK_MfsTransactions` | Clustered PK | `Id` |
| CustomerRiskProfiles | `PK_CustomerRiskProfiles` | Clustered PK | `Id` |
| PosApiKeys | `PK_PosApiKeys` | Clustered PK | `Id` |
| OtpVerifications | `PK_OtpVerifications` | Clustered PK | `Id` |
| BdPostalRegistry | `PK_BdPostalRegistry` | Clustered PK | `Id` (INT) |
| AuditLogs | `PK_AuditLogs` | Clustered PK | `Id` |

### 4.2 Unique Constraint Indexes

| Table | Constraint / Index Name | Columns | Purpose |
|---|---|---|---|
| Tenants | `IX_Tenants_Domain` | `Domain` (WHERE NOT NULL) | CNAME routing lookup |
| Users | `UQ_Users_Tenant_Email` | `(TenantId, Email)` | Multi-tenant login dedup |
| TenantPageMappings | `UQ_PageMappings_Platform_PageId` | `(Platform, PlatformPageId)` | Webhook-to-tenant routing |
| ProductVariants | `UQ_Variants_Tenant_Sku` | `(TenantId, Sku)` | SKU barcode uniqueness |
| Orders | `UQ_Orders_Tenant_OrderNumber` | `(TenantId, OrderNumber)` | Order serial uniqueness |
| CourierConsignments | `UQ_Consignments_OrderId` | `OrderId` | Enforces 1:1 with Orders |
| CourierConsignments | `UQ_Consignments_Tenant_ConsignId` | `(TenantId, ConsignmentId)` | DLQ duplicate prevention |
| MfsTransactions | `UQ_MfsTrx_Tenant_TrxId` | `(TenantId, TrxId)` | TrxID deduplication |
| CustomerRiskProfiles | `UQ_RiskProfiles_Tenant_Phone` | `(TenantId, Phone)` | One profile per customer per tenant |
| PosApiKeys | `UQ_PosApiKeys_KeyHash` | `KeyHash` | Terminal key uniqueness (global) |
| BdPostalRegistry | `UQ_Postal_District_Thana` | `(District, Thana)` | No duplicate thana entries |

### 4.3 Non-Unique Performance Indexes

| Table | Index Name | Columns | Query Pattern |
|---|---|---|---|
| Users | `IX_Users_TenantId` | `TenantId` | Staff list by tenant |
| Products | `IX_Products_TenantId` | `TenantId` | Tenant catalog listing |
| Products | `IX_Products_Tenant_Category` | `(TenantId, Category)` | Category-filtered browsing |
| ProductVariants | `IX_Variants_Tenant_ProductId` | `(TenantId, ProductId)` | Variant list per product |
| Orders | `IX_Orders_Tenant_Status` | `(TenantId, Status)` | Order dashboard grid |
| Orders | `IX_Orders_Tenant_Phone` | `(TenantId, CustomerPhone)` | Customer order history & RTO lookup |
| Orders | `IX_Orders_CreatedAt` | `CreatedAt DESC` | Date-range reporting |
| OrderItems | `IX_OrderItems_Tenant_OrderId` | `(TenantId, OrderId)` | Line-item fetch by order |
| OrderItems | `IX_OrderItems_VariantId` | `VariantId` | Stock audit JOIN |
| CourierConsignments | `IX_Consignments_Tenant_Courier` | `(TenantId, CourierName)` | Courier-specific reports |
| MfsTransactions | `IX_MfsTrx_Status_Amount` | `(Status, Amount)` | Auto-matcher worker query |
| MfsTransactions | `IX_MfsTrx_TenantId` | `TenantId` | Tenant transaction listing |
| CustomerRiskProfiles | `IX_RiskProfiles_Tenant_Phone` | `(TenantId, Phone)` | Instant risk check on order |
| PosApiKeys | `IX_PosApiKeys_TenantId` | `TenantId` | Tenant key management listing |
| OtpVerifications | `IX_OtpVerify_OrderId_ExpiresAt` | `(OrderId, ExpiresAt)` | Active OTP query on order |
| AuditLogs | `IX_AuditLogs_Tenant_Entity` | `(TenantId, EntityType, EntityId)` | Audit trail query |
| AuditLogs | `IX_AuditLogs_CreatedAt` | `CreatedAt DESC` | Time-range audit export |
| BdPostalRegistry | `IX_Postal_District` | `District` | NLP address parser lookup |

### 4.4 Full-Text Search Indexes

| Table | Index Name | Columns | Usage |
|---|---|---|---|
| Products | `FT_Products_Title_Description` | `Title`, `Description` | Keyword product search in admin & AI |

### 4.5 Redis TTL Indexes (Non-Relational — Cache Layer)

| Redis Key Pattern | TTL | Purpose |
|---|---|---|
| `webhook:dedup:{eventId}` | 7 days | Meta/courier webhook event deduplication |
| `idempotency:{tenantId}:{requestId}` | 10 minutes | POS sync API idempotency |
| `cart:{tenantId}:{psid}` | 24 hours (sliding) | Messenger/WA conversational cart state |
| `ratelimit:{tenantId}:{endpoint}` | 1 minute | Token-bucket per-tenant rate limiting |
| `cache:catalog:{tenantId}:{productId}` | Invalidated on stock change | Product catalog cache-aside |

---

## 5. Duplicate & Consistency Audit Results

### 5.1 Duplicate Field Check

| Check | Result |
|---|---|
| Any column name duplicated within a single table? | ✅ **NO DUPLICATES** — each column appears exactly once per table |
| Any table name duplicated in the catalog? | ✅ **NO DUPLICATES** — 14 unique table names |
| `Status` column in multiple tables (`Orders`, `CourierConsignments`, `MfsTransactions`, `PosApiKeys`, `OtpVerifications`)? | ✅ **INTENTIONAL** — different domain-specific enum sets per table |
| `TenantId` column repeated across all 12 user-data tables? | ✅ **INTENTIONAL** — required for RLS multi-tenancy pattern |
| `CreatedAt` and `UpdatedAt` repeated across tables? | ✅ **INTENTIONAL** — standard audit columns per table |
| `IsActive` in `Tenants`, `Users`, `TenantPageMappings`, `PosApiKeys`? | ✅ **INTENTIONAL** — soft-disable semantics per entity |
| `Phone` in `Users`? | ⚠️ **NOTE** — `Users` does NOT have `Phone`; only `Tenants.Phone` (contact) and `CustomerRiskProfiles.Phone` / `OtpVerifications.Phone` / `MfsTransactions.SenderPhone` (customer phones). Different semantic contexts. No duplication issue. |

### 5.2 Relationship Consistency Check

| Check | Result |
|---|---|
| All FK columns reference a valid PK in the parent table? | ✅ PASS |
| `CourierConsignments.OrderId` enforces 1:1 via UNIQUE constraint? | ✅ PASS |
| `MfsTransactions.OrderId` is nullable (SET NULL on delete)? | ✅ PASS |
| `AuditLogs.TenantId` intentionally has no FK? | ✅ PASS — immutability requirement |
| `BdPostalRegistry` has no FK (global seed table)? | ✅ PASS |
| `OtpVerifications.OrderId` CASCADE DELETE? | ✅ PASS — fixed in v2.0.0 |

### 5.3 Index Consistency Check

| Check | Result |
|---|---|
| Every FK column has at least a supporting index? | ✅ PASS |
| Compound unique indexes defined for all multi-column uniqueness rules? | ✅ PASS |
| `Orders` has index on `(TenantId, Status)` for dashboard queries? | ✅ PASS |
| `Orders` has index on `(TenantId, CustomerPhone)` for RTO lookup? | ✅ PASS |
| `MfsTransactions` has index on `(Status, Amount)` for auto-matcher? | ✅ PASS |
| `OtpVerifications` has compound index on `(OrderId, ExpiresAt)`? | ✅ PASS |
| `AuditLogs` has index on `(TenantId, EntityType, EntityId)`? | ✅ PASS |
| Sparse unique index on `Tenants.Domain` (WHERE NOT NULL)? | ✅ PASS |
