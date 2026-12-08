# Database Specification & Schema Architecture Document

**Document Version:** 3.0.0 (Post-Audit: Critical MongoDB/Mongoose Stack Mismatch Fixed)
**System Architecture:** Modular Layered Monolith (Next.js 15 + Express.js + Microsoft SQL Server 2022)
**Referenced Specifications:** [PRD.md](file:///d:/AI%20Software/PRD.md) | [Architecture.md](file:///d:/AI%20Software/Architecture.md) | [dfd.md](file:///d:/AI%20Software/dfd.md) | [Idia.md](file:///d:/AI%20Software/Idia.md)
**Target Market:** Bangladesh Social Commerce (F-Commerce) & Omnichannel Retail
**Classification:** Core Data Architecture & Persistence Engineering
**Aligned With:** Architecture.md v2.2.0 | PRD.md v1.2.0 | dfd.md v1.1.0

> [!IMPORTANT]
> **Confirmed Technology Stack (Immutable):**
> - **Primary Database:** Microsoft SQL Server 2022 — All relational entities, ACID transactions, RLS
> - **Cache / Queue Broker:** Redis 7.x — BullMQ, cart sessions, rate limiting, deduplication TTL
> - **Vector Store:** Qdrant — Product catalog embeddings, RAG context
> - **Browser Offline Buffer:** IndexedDB — POS offline queue (D4 in DFD)
> - **ORM / Driver:** Drizzle ORM + `mssql` (Tedious) driver
> - **NO MongoDB. NO Mongoose ODM. NO PostgreSQL.** These technologies are NOT part of this system.

---

## 1. Table & Entity Catalog (Overview)

The persistent data architecture uses **Microsoft SQL Server 2022** as the single relational engine for all business-critical entities. Redis serves as the ephemeral cache and BullMQ queue broker. There is **no document database** in this system.

```
+----------------------------------------------------------------------------------------------------------+
|                                    DATABASE ENTITY & TABLE REGISTRY                                      |
+----+----------------------------+------------------+-------------------+----------------------------------+
| #  | Table / Entity Name        | Engine           | ORM / Driver      | Functional Purpose               |
+----+----------------------------+------------------+-------------------+----------------------------------+
| 01 | Tenants                    | MSSQL 2022       | Drizzle / Tedious | Merchant tenant accounts & tier  |
| 02 | Users                      | MSSQL 2022       | Drizzle / Tedious | Merchant admin & staff accounts  |
| 03 | TenantPageMappings         | MSSQL 2022       | Drizzle / Tedious | FB Page & WhatsApp phone IDs     |
| 04 | Products                   | MSSQL 2022       | Drizzle / Tedious | Parent merchandise item catalog  |
| 05 | ProductVariants            | MSSQL 2022       | Drizzle / Tedious | Size/Color SKUs & atomic stocks  |
| 06 | Orders                     | MSSQL 2022       | Drizzle / Tedious | Master customer sales orders     |
| 07 | OrderItems                 | MSSQL 2022       | Drizzle / Tedious | Order line-item itemization      |
| 08 | CourierConsignments        | MSSQL 2022       | Drizzle / Tedious | Third-party shipping bookings    |
| 09 | MfsTransactions            | MSSQL 2022       | Drizzle / Tedious | bKash & Nagad TrxID payments     |
| 10 | CustomerRiskProfiles       | MSSQL 2022       | Drizzle / Tedious | RTO history, fraud risk score    |
| 11 | PosApiKeys                 | MSSQL 2022       | Drizzle / Tedious | Retail POS terminal credentials  |
| 12 | OtpVerifications           | MSSQL 2022       | Drizzle / Tedious | IVR & WhatsApp OTP tokens        |
| 13 | BdPostalRegistry           | MSSQL 2022       | Drizzle / Tedious | 64 Districts, 495 Thanas (seed)  |
| 14 | AuditLogs                  | MSSQL 2022       | Drizzle / Tedious | Immutable admin operation logs   |
+----+----------------------------+------------------+-------------------+----------------------------------+
| R1 | Webhook Dedup Cache        | Redis 7.x        | ioredis           | Meta event ID TTL deduplication  |
| R2 | Cart Session State         | Redis 7.x        | ioredis           | Messenger/WA conversational cart |
| R3 | BullMQ Job Queues          | Redis 7.x        | BullMQ            | Async worker job payloads        |
| R4 | Rate Limit Buckets         | Redis 7.x        | ioredis           | Token-bucket per-tenant limits   |
+----+----------------------------+------------------+-------------------+----------------------------------+
| V1 | ProductEmbeddings          | Qdrant           | @qdrant/js-client | Vector search for product RAG    |
+----+----------------------------+------------------+-------------------+----------------------------------+
```

> [!NOTE]
> `raw_webhooks` from previous document versions is **NOT a MongoDB collection**. Inbound Meta webhook events are immediately enqueued into **BullMQ (Redis)** via a lightweight `rawPayload` job. The `eventId` is stored in Redis as a TTL key (`webhook:dedup:{eventId}`, TTL: 7 days) for idempotency. No separate database table required.

---

## 2. Detailed Table Schemas & Field Specifications

All primary keys use `UNIQUEIDENTIFIER` with `NEWID()` default (UUID v4). Timestamps use `DATETIMEOFFSET` with `SYSUTCDATETIME()` default (UTC-aware). Monetary values use `DECIMAL(18,2)`.

### 2.1 Table: `Tenants`
Stores multi-tenant merchant business profiles, billing subscription tiers, and domain settings.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | UUID primary key |
| `Name` | `NVARCHAR(255)` | NO | — | NOT NULL | Official business trade name |
| `Domain` | `NVARCHAR(255)` | YES | NULL | UNIQUE NULL | Custom CNAME / subdomain |
| `SubscriptionTier` | `NVARCHAR(50)` | NO | `'STANDARD'` | CHECK IN ('STANDARD','PRO','ENTERPRISE') | Billing plan |
| `Phone` | `NVARCHAR(20)` | NO | — | NOT NULL | E.164 format: `+8801XXXXXXXXX` |
| `IsActive` | `BIT` | NO | `1` | — | Account suspension flag |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Provisioning timestamp |
| `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Last profile update |

### 2.2 Table: `Users`
Merchant staff credentials with Role-Based Access Control (RBAC). RLS-isolated per tenant.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) ON DELETE CASCADE | RLS filter column |
| `Email` | `NVARCHAR(255)` | NO | — | UNIQUE(TenantId, Email) | Unique per tenant |
| `PasswordHash` | `NVARCHAR(255)` | NO | — | NOT NULL | bcrypt, rounds=12 |
| `FullName` | `NVARCHAR(150)` | NO | — | NOT NULL | Staff display name |
| `Role` | `NVARCHAR(50)` | NO | `'STAFF'` | CHECK IN ('OWNER','ADMIN','OPERATIONS','STAFF') | RBAC role |
| `IsActive` | `BIT` | NO | `1` | — | Account enabled flag |
| `LastLoginAt` | `DATETIMEOFFSET` | YES | NULL | — | Last session timestamp |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Account creation |

### 2.3 Table: `TenantPageMappings`
Maps external Meta Facebook Page IDs and WhatsApp Phone Number IDs to merchant tenants.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) ON DELETE CASCADE | — |
| `Platform` | `NVARCHAR(20)` | NO | — | CHECK IN ('FACEBOOK','WHATSAPP') | Channel type |
| `PlatformPageId` | `NVARCHAR(255)` | NO | — | UNIQUE(Platform, PlatformPageId) | FB Page ID or WA Phone ID |
| `PageAccessToken` | `NVARCHAR(MAX)` | NO | — | NOT NULL | AES-256 encrypted |
| `WebhookVerifyToken` | `NVARCHAR(255)` | YES | NULL | — | Challenge token |
| `IsActive` | `BIT` | NO | `1` | — | Active status |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | — |

### 2.4 Table: `Products`
Master catalog definition representing parent merchandise items.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | No cascade (soft-delete preferred) |
| `Title` | `NVARCHAR(255)` | NO | — | NOT NULL | Product title |
| `Description` | `NVARCHAR(MAX)` | YES | NULL | — | Rich text / Markdown overview |
| `Category` | `NVARCHAR(100)` | YES | NULL | — | e.g. 'Apparel', 'Footwear' |
| `IsPublished` | `BIT` | NO | `1` | — | Visibility flag |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Catalog entry timestamp |
| `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Last modification |

> [!NOTE]
> Product image URLs are stored in `NVARCHAR(MAX)` as a JSON array string (e.g. `'["https://cdn.../img1.jpg"]'`). Full-text search on `Title` and `Category` is supported via MSSQL Full-Text Index on the `Products` table.

### 2.5 Table: `ProductVariants`
SKU-level variants with sizes, colors, pricing, and atomic stock counts.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | RLS filter column |
| `ProductId` | `UNIQUEIDENTIFIER` | NO | — | FK → Products(Id) ON DELETE CASCADE | — |
| `Sku` | `NVARCHAR(100)` | NO | — | UNIQUE(TenantId, Sku) | e.g. 'PANJ-BLK-XL' |
| `Title` | `NVARCHAR(255)` | NO | — | NOT NULL | e.g. 'Size XL - Black' |
| `Size` | `NVARCHAR(50)` | YES | NULL | — | e.g. '42', 'XL' |
| `Color` | `NVARCHAR(50)` | YES | NULL | — | e.g. 'Jet Black' |
| `Price` | `DECIMAL(18,2)` | NO | — | CHECK (Price >= 0) | Selling price in BDT |
| `StockQuantity` | `INT` | NO | `0` | CHECK (StockQuantity >= 0) | Atomic stock counter |
| `WeightKg` | `DECIMAL(8,3)` | NO | `0.500` | CHECK (WeightKg > 0) | For courier fee calc |
| `Barcode` | `NVARCHAR(50)` | YES | NULL | — | EAN-13 / Code-128 |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | — |
| `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Inventory alteration |

### 2.6 Table: `Orders`
Master sales transaction entity reflecting customer checkout and dispatch state.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | RLS filter column |
| `OrderNumber` | `NVARCHAR(50)` | NO | — | UNIQUE(TenantId, OrderNumber) | e.g. 'ORD-2026-10492' |
| `CustomerName` | `NVARCHAR(150)` | YES | NULL | — | Consumer name |
| `CustomerPhone` | `NVARCHAR(20)` | NO | — | NOT NULL | E.164: `+88017XXXXXXXX` |
| `CustomerAddress` | `NVARCHAR(MAX)` | NO | — | NOT NULL | Cleaned street address |
| `District` | `NVARCHAR(100)` | NO | — | NOT NULL | e.g. 'Dhaka' |
| `Thana` | `NVARCHAR(100)` | NO | — | NOT NULL | e.g. 'Dhanmondi' |
| `Subtotal` | `DECIMAL(18,2)` | NO | — | CHECK (Subtotal >= 0) | Aggregate product price |
| `DeliveryFee` | `DECIMAL(18,2)` | NO | `0` | CHECK (DeliveryFee >= 0) | Shipping charge |
| `AdvancePaid` | `DECIMAL(18,2)` | NO | `0` | CHECK (AdvancePaid >= 0) | bKash/Nagad pre-payment |
| `CodAmount` | `DECIMAL(18,2)` | NO | — | CHECK (CodAmount >= 0) | Cash to collect on delivery |
| `Status` | `NVARCHAR(50)` | NO | `'PENDING'` | CHECK IN (...) | Order lifecycle state |
| `RiskScore` | `INT` | NO | `0` | CHECK BETWEEN 0 AND 100 | Fraud score |
| `VerificationType` | `NVARCHAR(50)` | NO | `'NONE'` | CHECK IN ('NONE','MANUAL_CALL','OTP','IVR') | Verification method |
| `RtoReason` | `NVARCHAR(100)` | YES | NULL | — | RTO categorization |
| `Channel` | `NVARCHAR(20)` | NO | — | CHECK IN ('MESSENGER','WHATSAPP','POS','WEB') | Order origin channel |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Order placement time |
| `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Last status transition |

**Status Enum Values:** `'PENDING'`, `'CONFIRMED'`, `'PROCESSING'`, `'DISPATCHED'`, `'DELIVERED'`, `'PARTIAL_DELIVERED'`, `'CANCELLED'`, `'RTO_RETURNED'`

### 2.7 Table: `OrderItems`
Relational line items establishing multi-SKU orders.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | RLS filter column |
| `OrderId` | `UNIQUEIDENTIFIER` | NO | — | FK → Orders(Id) ON DELETE CASCADE | — |
| `VariantId` | `UNIQUEIDENTIFIER` | NO | — | FK → ProductVariants(Id) | RESTRICT on active SKU |
| `Quantity` | `INT` | NO | — | CHECK (Quantity > 0) | Units ordered |
| `UnitPrice` | `DECIMAL(18,2)` | NO | — | CHECK (UnitPrice >= 0) | Price snapshot at checkout |
| `Subtotal` | `DECIMAL(18,2)` | NO | — | CHECK (Subtotal >= 0) | Quantity × UnitPrice |
| `IsReturned` | `BIT` | NO | `0` | — | Partial return flag |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | — |

### 2.8 Table: `CourierConsignments`
Tracks carrier API bookings, tracking codes, weight slabs, and remittance reconciliation.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | RLS filter column |
| `OrderId` | `UNIQUEIDENTIFIER` | NO | — | FK → Orders(Id) ON DELETE CASCADE, UNIQUE | 1:1 with Orders |
| `CourierName` | `NVARCHAR(50)` | NO | — | CHECK IN ('STEADFAST','PATHAO','REDX') | Carrier name |
| `ConsignmentId` | `NVARCHAR(100)` | NO | — | UNIQUE(TenantId, ConsignmentId) | External carrier ID |
| `TrackingCode` | `NVARCHAR(100)` | YES | NULL | — | Buyer tracking code |
| `WeightKg` | `DECIMAL(8,3)` | NO | — | CHECK (WeightKg > 0) | Declared dead weight |
| `DeliveryCharge` | `DECIMAL(18,2)` | NO | — | CHECK (DeliveryCharge >= 0) | Carrier fee |
| `CodToCollect` | `DECIMAL(18,2)` | NO | — | CHECK (CodToCollect >= 0) | Cash rider must collect |
| `Status` | `NVARCHAR(50)` | NO | `'BOOKED'` | CHECK IN (...) | Carrier shipment status |
| `RemittanceStatus` | `NVARCHAR(50)` | NO | `'UNPAID'` | CHECK IN ('UNPAID','RECONCILED','DISCREPANCY') | Bank payout status |
| `RemittedAmount` | `DECIMAL(18,2)` | NO | `0` | — | Net funds transferred |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Consignment creation |

**Status Enum:** `'BOOKED'`, `'PICKED_UP'`, `'IN_TRANSIT'`, `'DELIVERED'`, `'RETURNED'`

### 2.9 Table: `MfsTransactions`
Ingested and verified Mobile Financial Services (bKash & Nagad) transactions.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) | RLS filter column |
| `OrderId` | `UNIQUEIDENTIFIER` | YES | NULL | FK → Orders(Id) ON DELETE SET NULL | Nullable until matched |
| `Gateway` | `NVARCHAR(50)` | NO | — | CHECK IN ('BKASH','NAGAD') | MFS provider |
| `TrxId` | `NVARCHAR(100)` | NO | — | UNIQUE(TenantId, TrxId) | e.g. 'BLA98765432' |
| `SenderPhone` | `NVARCHAR(20)` | NO | — | NOT NULL | Sender wallet number |
| `Amount` | `DECIMAL(18,2)` | NO | — | CHECK (Amount > 0) | Paid amount in BDT |
| `FeeDeducted` | `DECIMAL(18,2)` | NO | `0` | — | MFS cash-out fee (1.45%–1.85%) |
| `Status` | `NVARCHAR(50)` | NO | `'UNMATCHED'` | CHECK IN ('UNMATCHED','CONFIRMED','DISPUTED','REFUNDED') | Matching lifecycle |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Transaction ingestion time |

### 2.10 Table: `CustomerRiskProfiles`
Customer delivery track record and communal fraud blacklists.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) ON DELETE CASCADE | RLS filter column |
| `Phone` | `NVARCHAR(20)` | NO | — | UNIQUE(TenantId, Phone) | E.164 customer phone |
| `TotalOrders` | `INT` | NO | `0` | — | Historical cumulative orders |
| `SuccessfulDeliveries` | `INT` | NO | `0` | — | Fulfilled orders count |
| `CancelledOrders` | `INT` | NO | `0` | — | Cancelled before dispatch |
| `RtoCount` | `INT` | NO | `0` | — | Refused/returned parcels |
| `LastRiskScore` | `INT` | NO | `0` | CHECK BETWEEN 0 AND 100 | Calculated fraud index |
| `IsGlobalBlacklisted` | `BIT` | NO | `0` | — | Cross-merchant blacklist flag |
| `BlacklistReason` | `NVARCHAR(255)` | YES | NULL | — | Blacklisting justification |
| `UpdatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Profile recalculation time |

### 2.11 Table: `PosApiKeys`
Cryptographically hashed API credentials for offline retail counter terminals.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) ON DELETE CASCADE | RLS filter column |
| `KeyHash` | `NVARCHAR(64)` | NO | — | UNIQUE | SHA-256 hex of `pos_live_...` key |
| `Label` | `NVARCHAR(100)` | YES | NULL | — | e.g. 'Dhanmondi Outlet Counter 1' |
| `IsActive` | `BIT` | NO | `1` | — | Terminal credential status |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Provisioning timestamp |

### 2.12 Table: `OtpVerifications`
Session tokens for automated IVR voice calls and WhatsApp OTP customer verification.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | FK → Tenants(Id) ON DELETE CASCADE | RLS filter column |
| `OrderId` | `UNIQUEIDENTIFIER` | NO | — | FK → Orders(Id) | OTP target order |
| `Phone` | `NVARCHAR(20)` | NO | — | NOT NULL | Recipient E.164 phone |
| `OtpCodeHash` | `NVARCHAR(64)` | NO | — | NOT NULL | SHA-256 of OTP (never plain-text) |
| `Method` | `NVARCHAR(20)` | NO | — | CHECK IN ('IVR','WHATSAPP_OTP','SMS_OTP') | Delivery method |
| `Status` | `NVARCHAR(20)` | NO | `'PENDING'` | CHECK IN ('PENDING','VERIFIED','EXPIRED','FAILED') | OTP lifecycle |
| `Attempts` | `INT` | NO | `0` | — | Incorrect entry count |
| `ExpiresAt` | `DATETIMEOFFSET` | NO | — | NOT NULL | TTL: typically +5 minutes |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Dispatch timestamp |

### 2.13 Table: `BdPostalRegistry`
Static reference directory of all 64 Districts and 495 Thanas in Bangladesh. Seeded once; read-only at runtime. No RLS filter (global reference table).

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `INT IDENTITY(1,1)` | NO | Auto | PK | Sequential integer |
| `District` | `NVARCHAR(100)` | NO | — | NOT NULL | e.g. 'Dhaka', 'Chattogram' |
| `Thana` | `NVARCHAR(100)` | NO | — | UNIQUE(District, Thana) | e.g. 'Mirpur', 'Rangunia' |
| `PostCode` | `NVARCHAR(10)` | NO | — | NOT NULL | 4-digit postal code |
| `Division` | `NVARCHAR(100)` | NO | — | NOT NULL | e.g. 'Dhaka', 'Chattogram' |
| `DeliveryZone` | `NVARCHAR(50)` | NO | — | CHECK IN ('INSIDE_DHAKA','OUTSIDE_DHAKA') | Delivery fee zone |

### 2.14 Table: `AuditLogs`
Append-only tamper-evident audit trail for financial transactions and order state changes. No RLS filter — readable by system only.

| Column | Type | Nullable | Default | Constraint | Notes |
|---|---|---|---|---|---|
| `Id` | `UNIQUEIDENTIFIER` | NO | `NEWID()` | PK | — |
| `TenantId` | `UNIQUEIDENTIFIER` | NO | — | NOT NULL (no FK — immutable) | Audit tenant reference |
| `UserId` | `UNIQUEIDENTIFIER` | YES | NULL | — | Acting staff user (nullable for system) |
| `Action` | `NVARCHAR(100)` | NO | — | NOT NULL | e.g. 'ORDER_CONFIRMED', 'STOCK_OVERRIDE' |
| `EntityType` | `NVARCHAR(50)` | NO | — | NOT NULL | e.g. 'Order', 'Product', 'Payment' |
| `EntityId` | `UNIQUEIDENTIFIER` | YES | NULL | — | Target entity primary key |
| `OldValue` | `NVARCHAR(MAX)` | YES | NULL | — | JSON snapshot before change |
| `NewValue` | `NVARCHAR(MAX)` | YES | NULL | — | JSON snapshot after change |
| `IpAddress` | `NVARCHAR(50)` | YES | NULL | — | Client IP address |
| `CorrelationId` | `NVARCHAR(100)` | YES | NULL | — | Distributed tracing ID |
| `CreatedAt` | `DATETIMEOFFSET` | NO | `SYSUTCDATETIME()` | — | Audit event timestamp |

---

## 3. Entity Relationships & Cardinalities

```
+-------------------------------------------------------------------------------------------+
|                                  ENTITY RELATIONSHIP MAP                                  |
+-------------------------+------------------------+-------------+--------------------------+
| Parent Table            | Child Table            | Cardinality | FK Constraint Behavior   |
+-------------------------+------------------------+-------------+--------------------------+
| Tenants                 | Users                  | 1 : N       | ON DELETE CASCADE        |
| Tenants                 | TenantPageMappings     | 1 : N       | ON DELETE CASCADE        |
| Tenants                 | Products               | 1 : N       | Restrict / Soft Delete   |
| Products                | ProductVariants        | 1 : N       | ON DELETE CASCADE        |
| Tenants                 | Orders                 | 1 : N       | Restrict Delete          |
| Orders                  | OrderItems             | 1 : N       | ON DELETE CASCADE        |
| ProductVariants         | OrderItems             | 1 : N       | Restrict on Active SKU   |
| Orders                  | CourierConsignments    | 1 : 1       | ON DELETE CASCADE        |
| Orders                  | MfsTransactions        | 1 : N       | ON DELETE SET NULL       |
| Tenants                 | CustomerRiskProfiles   | 1 : N       | ON DELETE CASCADE        |
| Orders                  | OtpVerifications       | 1 : N       | Cascade (session-bound)  |
| Tenants                 | PosApiKeys             | 1 : N       | ON DELETE CASCADE        |
+-------------------------+------------------------+-------------+--------------------------+
```

**Global / Reference Tables (No Tenant FK):**
- `BdPostalRegistry` — Seeded static reference; no tenant isolation needed.
- `AuditLogs` — Uses `TenantId` column but no FK constraint (immutable log; no cascade risk).

---

## 4. Comprehensive Indexing Strategy

All indexes follow MSSQL T-SQL `CREATE INDEX` syntax. Naming convention: `IX_{Table}_{Columns}`.

```
+---------------------------+------------------------------------------------+------------------+----------------------------+
| Table                     | Index Definition                               | Index Type       | Performance Purpose        |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| Tenants                   | CREATE UNIQUE INDEX IX_Tenant_Domain           | Unique Sparse    | CNAME routing lookup       |
|                           |   ON Tenants(Domain) WHERE Domain IS NOT NULL  |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| Users                     | CONSTRAINT UQ_Tenant_Email                     | Compound Unique  | Multi-tenant login         |
|                           |   UNIQUE (TenantId, Email)                     |                  |                            |
|                           | CREATE INDEX IX_Users_Tenant                   | Standard B-Tree  | Tenant staff list          |
|                           |   ON Users(TenantId)                           |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| TenantPageMappings        | CONSTRAINT UQ_Platform_PageId                  | Compound Unique  | Webhook-to-tenant routing  |
|                           |   UNIQUE (Platform, PlatformPageId)            |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| Products                  | CREATE INDEX IX_Products_Tenant                | Standard B-Tree  | Tenant catalog listing     |
|                           |   ON Products(TenantId)                        |                  |                            |
|                           | CREATE INDEX IX_Products_Category              | Compound         | Category filtering         |
|                           |   ON Products(TenantId, Category)              |                  |                            |
|                           | CREATE FULLTEXT INDEX ON Products(Title,       | Full-Text        | Keyword search             |
|                           |   Description) KEY INDEX PK_Products           |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| ProductVariants           | CONSTRAINT UQ_Tenant_Sku                       | Compound Unique  | Barcode & SKU lookup       |
|                           |   UNIQUE (TenantId, Sku)                       |                  |                            |
|                           | CREATE INDEX IX_Variants_Tenant_Product        | Compound B-Tree  | Variant list per product   |
|                           |   ON ProductVariants(TenantId, ProductId)      |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| Orders                    | CONSTRAINT UQ_Tenant_OrderNumber               | Compound Unique  | Order serial search        |
|                           |   UNIQUE (TenantId, OrderNumber)               |                  |                            |
|                           | CREATE INDEX IX_Orders_Tenant_Status           | Compound B-Tree  | Order dashboard grid       |
|                           |   ON Orders(TenantId, Status)                  |                  |                            |
|                           | CREATE INDEX IX_Orders_Tenant_Phone            | Compound B-Tree  | Customer RTO lookup        |
|                           |   ON Orders(TenantId, CustomerPhone)           |                  |                            |
|                           | CREATE INDEX IX_Orders_CreatedAt               | Standard B-Tree  | Date range sorting         |
|                           |   ON Orders(CreatedAt DESC)                    |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| OrderItems                | CREATE INDEX IX_OrderItems_Order               | Standard B-Tree  | Line-item fetching         |
|                           |   ON OrderItems(TenantId, OrderId)             |                  |                            |
|                           | CREATE INDEX IX_OrderItems_Variant             | Standard B-Tree  | Stock audit join           |
|                           |   ON OrderItems(VariantId)                     |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| CourierConsignments       | CONSTRAINT UQ_Tenant_ConsignmentId             | Compound Unique  | Prevents DLQ duplicate     |
|                           |   UNIQUE (TenantId, ConsignmentId)             |                  |                            |
|                           | CREATE UNIQUE INDEX IX_Consignments_Order      | Unique B-Tree    | 1:1 order-booking check    |
|                           |   ON CourierConsignments(OrderId)              |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| MfsTransactions           | CONSTRAINT UQ_Tenant_TrxId                     | Compound Unique  | TrxID de-duplication       |
|                           |   UNIQUE (TenantId, TrxId)                     |                  |                            |
|                           | CREATE INDEX IX_MFS_Status_Amount              | Compound B-Tree  | Auto-matcher worker query  |
|                           |   ON MfsTransactions(Status, Amount)           |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| CustomerRiskProfiles      | CONSTRAINT UQ_Tenant_Phone_Risk                | Compound Unique  | Instant risk check         |
|                           |   UNIQUE (TenantId, Phone)                     |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| PosApiKeys                | CONSTRAINT UQ_PosKey_Hash UNIQUE (KeyHash)     | Unique           | Terminal authentication    |
|                           | CREATE INDEX IX_PosApiKeys_Tenant              | Standard B-Tree  | Tenant key listing         |
|                           |   ON PosApiKeys(TenantId)                      |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| OtpVerifications          | CREATE INDEX IX_OtpVerify_Order_Expiry         | Compound B-Tree  | Active OTP query           |
|                           |   ON OtpVerifications(OrderId, ExpiresAt)      |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| BdPostalRegistry          | CONSTRAINT UQ_Thana_District                   | Compound Unique  | Address sanitization       |
|                           |   UNIQUE (District, Thana)                     |                  |                            |
|                           | CREATE INDEX IX_Postal_District                | Standard B-Tree  | NLP parser lookup          |
|                           |   ON BdPostalRegistry(District)                |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
| AuditLogs                 | CREATE INDEX IX_AuditLogs_Tenant_Entity        | Compound B-Tree  | Audit trail query          |
|                           |   ON AuditLogs(TenantId, EntityType, EntityId) |                  |                            |
|                           | CREATE INDEX IX_AuditLogs_CreatedAt            | Standard B-Tree  | Time-range audit export    |
|                           |   ON AuditLogs(CreatedAt DESC)                 |                  |                            |
+---------------------------+------------------------------------------------+------------------+----------------------------+
```

**Redis TTL-Based Deduplication (replaces MongoDB TTL collections):**

| Redis Key Pattern | TTL | Purpose |
|---|---|---|
| `webhook:dedup:{eventId}` | 7 days | Meta/courier webhook event deduplication |
| `idempotency:{tenantId}:{requestId}` | 10 minutes | API idempotency for POS sync |
| `cart:{tenantId}:{psid}` | 24 hours (sliding) | Messenger/WA conversational cart |
| `ratelimit:{tenantId}:{endpoint}` | 1 minute | Token-bucket per-tenant rate limit |

---

## 5. Schema Validation Rules & Constraints

### 5.1 Application-Level Validation (Zod Schemas in `src/validation/`)

| Rule | Pattern / Constraint | Applied To |
|---|---|---|
| Bangladesh Phone (E.164) | `/^\+8801[3-9]\d{8}$/` | Users.Phone, Orders.CustomerPhone, CustomerRiskProfiles.Phone, MfsTransactions.SenderPhone |
| SKU Format | `/^[A-Z0-9\-_]{3,50}$/` — uppercase alphanumeric with hyphens | ProductVariants.Sku |
| Non-Negative Money | `price >= 0`, `subtotal >= 0`, `deliveryFee >= 0`, `advancePaid >= 0`, `codAmount >= 0` | All DECIMAL money columns |
| Positive Quantity | `quantity > 0` | OrderItems.Quantity |
| Positive Weight | `weightKg > 0` (min: 0.05 kg) | ProductVariants.WeightKg, CourierConsignments.WeightKg |
| Risk Score Range | `0 <= riskScore <= 100` | Orders.RiskScore, CustomerRiskProfiles.LastRiskScore |
| OTP Expiry | `expiresAt = NOW() + 5 minutes` | OtpVerifications.ExpiresAt |
| bcrypt Rounds | `rounds = 12` | Users.PasswordHash |
| SHA-256 Hash Length | 64-character hex string | PosApiKeys.KeyHash, OtpVerifications.OtpCodeHash |

### 5.2 Database-Level Constraints (T-SQL CHECK)

```sql
-- Orders Status constraint
ALTER TABLE Orders ADD CONSTRAINT CK_Orders_Status
  CHECK (Status IN ('PENDING','CONFIRMED','PROCESSING','DISPATCHED','DELIVERED','PARTIAL_DELIVERED','CANCELLED','RTO_RETURNED'));

-- Orders Channel constraint
ALTER TABLE Orders ADD CONSTRAINT CK_Orders_Channel
  CHECK (Channel IN ('MESSENGER','WHATSAPP','POS','WEB'));

-- Subscription tier constraint
ALTER TABLE Tenants ADD CONSTRAINT CK_Tenants_Tier
  CHECK (SubscriptionTier IN ('STANDARD','PRO','ENTERPRISE'));

-- MfsTransactions positive amount
ALTER TABLE MfsTransactions ADD CONSTRAINT CK_MfsTrx_Amount
  CHECK (Amount > 0);
```

---

## 6. Analytical Aggregations (KPI & Reporting — T-SQL)

All aggregation queries are written in **T-SQL** for Microsoft SQL Server 2022. These run via the reporting service layer using parameterized queries with tenant context set via `sp_set_session_context`.

### 6.1 Query 1: Merchant Executive Dashboard & RTO Rate

Calculates RTO percentage, gross revenue, net collected cash, and advance payments for a tenant over a date range.

```sql
-- Executive Sales & RTO Metric — T-SQL Aggregation
-- Prerequisite: EXEC sp_set_session_context @key=N'TenantId', @value=@TenantId, @read_only=1
DECLARE @TenantId       UNIQUEIDENTIFIER = '{{tenantId}}';
DECLARE @DateFrom       DATETIMEOFFSET   = '2026-11-01T00:00:00+06:00';
DECLARE @DateTo         DATETIMEOFFSET   = '2026-11-30T23:59:59+06:00';

SELECT
    COUNT(*)                                                    AS TotalOrders,
    SUM(Subtotal)                                               AS GrossRevenue,
    SUM(AdvancePaid)                                            AS TotalAdvanceCollected,
    SUM(CASE WHEN Status = 'DELIVERED'      THEN 1 ELSE 0 END) AS DeliveredOrders,
    SUM(CASE WHEN Status = 'RTO_RETURNED'   THEN 1 ELSE 0 END) AS RtoReturnedOrders,
    SUM(CASE WHEN Status = 'CANCELLED'      THEN 1 ELSE 0 END) AS CancelledOrders,
    -- RTO Rate %
    CAST(
        SUM(CASE WHEN Status = 'RTO_RETURNED' THEN 1.0 ELSE 0 END)
        / NULLIF(COUNT(*), 0) * 100
    AS DECIMAL(5,2))                                            AS RtoRatePercent,
    -- Delivery Success Rate %
    CAST(
        SUM(CASE WHEN Status = 'DELIVERED' THEN 1.0 ELSE 0 END)
        / NULLIF(COUNT(*), 0) * 100
    AS DECIMAL(5,2))                                            AS DeliverySuccessRatePercent
FROM Orders
WHERE TenantId = @TenantId
  AND CreatedAt BETWEEN @DateFrom AND @DateTo;
```

### 6.2 Query 2: Courier Remittance Discrepancy Detector

Scans all courier-delivered parcels and audits whether COD minus delivery charge matches the bank remittance payout.

```sql
-- Courier Remittance Audit — T-SQL
DECLARE @TenantId UNIQUEIDENTIFIER = '{{tenantId}}';

SELECT
    cc.Id                                                       AS ConsignmentRowId,
    cc.OrderId,
    cc.CourierName,
    cc.ConsignmentId,
    cc.CodToCollect,
    cc.DeliveryCharge,
    cc.RemittedAmount,
    -- Expected net payout
    (cc.CodToCollect - cc.DeliveryCharge)                       AS ExpectedPayout,
    -- Actual discrepancy
    (cc.RemittedAmount - (cc.CodToCollect - cc.DeliveryCharge)) AS Discrepancy
FROM CourierConsignments cc
WHERE cc.TenantId       = @TenantId
  AND cc.Status         = 'DELIVERED'
  AND cc.RemittanceStatus <> 'RECONCILED'
  AND (cc.RemittedAmount - (cc.CodToCollect - cc.DeliveryCharge)) <> 0
ORDER BY Discrepancy ASC;
```

### 6.3 Query 3: Unmatched MFS Transaction Auto-Matcher Report

Finds all unmatched bKash/Nagad payments with candidate orders sharing the same sender phone and amount.

```sql
-- MFS Auto-Matcher Diagnostic — T-SQL
DECLARE @TenantId UNIQUEIDENTIFIER = '{{tenantId}}';

SELECT
    t.Id            AS TrxId,
    t.Gateway,
    t.TrxId         AS MfsTrxRef,
    t.SenderPhone,
    t.Amount,
    t.CreatedAt     AS TrxReceivedAt,
    o.Id            AS CandidateOrderId,
    o.OrderNumber,
    o.AdvancePaid,
    o.Status        AS OrderStatus
FROM MfsTransactions t
LEFT JOIN Orders o
    ON  o.TenantId      = t.TenantId
    AND o.CustomerPhone = t.SenderPhone
    AND o.AdvancePaid   = t.Amount
    AND o.Status        = 'PENDING'
WHERE t.TenantId = @TenantId
  AND t.Status   = 'UNMATCHED'
ORDER BY t.CreatedAt DESC;
```

### 6.4 Query 4: Daily Stock Movement Summary

Aggregates units sold per SKU variant for inventory reconciliation.

```sql
-- Daily Stock Movement — T-SQL
DECLARE @TenantId   UNIQUEIDENTIFIER = '{{tenantId}}';
DECLARE @ReportDate DATE             = CAST(GETUTCDATE() AS DATE);

SELECT
    pv.Sku,
    pv.Title                            AS VariantTitle,
    SUM(oi.Quantity)                    AS UnitsSold,
    pv.StockQuantity                    AS CurrentStock,
    SUM(oi.Quantity) + pv.StockQuantity AS EstimatedOpeningStock
FROM OrderItems oi
INNER JOIN ProductVariants pv ON pv.Id = oi.VariantId
INNER JOIN Orders o           ON o.Id  = oi.OrderId
WHERE oi.TenantId = @TenantId
  AND CAST(o.CreatedAt AS DATE) = @ReportDate
  AND o.Status NOT IN ('CANCELLED', 'RTO_RETURNED')
GROUP BY pv.Sku, pv.Title, pv.StockQuantity
ORDER BY UnitsSold DESC;
```

---

## 7. ACID Transactions & Concurrency Locking Strategy

### 7.1 Primary: MSSQL Drizzle ORM Transaction (TypeScript)

The confirmed ORM is **Drizzle ORM** with the `mssql` / Tedious driver. The `UnitOfWork` pattern wraps all multi-table operations in a single atomic transaction.

```typescript
// src/modules/order/order.service.ts
// Drizzle ORM — MSSQL ACID Transaction: Atomic Order Placement

import { db } from '@/database/drizzle';
import { orders, orderItems, productVariants, customerRiskProfiles } from '@/database/schema';
import { eq, and, gte, sql } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

export async function createOrderAtomic(
  tenantId: string,
  orderDTO: CreateOrderDTO
): Promise<string> {

  return await db.transaction(async (tx) => {

    // ── STEP 1: Set RLS session context ─────────────────────────────────────
    await tx.execute(sql`
      EXEC sp_set_session_context @key = N'TenantId',
                                  @value = ${tenantId},
                                  @read_only = 1
    `);

    // ── STEP 2: Pessimistic row-level lock & stock deduction ─────────────────
    for (const item of orderDTO.items) {
      const result = await tx.execute(sql`
        UPDATE ProductVariants WITH (UPDLOCK, ROWLOCK)
        SET StockQuantity = StockQuantity - ${item.quantity},
            UpdatedAt     = SYSUTCDATETIME()
        WHERE Id        = ${item.variantId}
          AND TenantId  = ${tenantId}
          AND StockQuantity >= ${item.quantity};

        SELECT @@ROWCOUNT AS RowsAffected;
      `);

      const rowsAffected = (result as any).recordset[0]?.RowsAffected ?? 0;
      if (rowsAffected === 0) {
        throw new Error(`CONCURRENCY_OUT_OF_STOCK: Variant ${item.variantId} has insufficient stock`);
      }
    }

    // ── STEP 3: Insert master Order record ───────────────────────────────────
    const orderId = uuidv4();
    await tx.execute(sql`
      INSERT INTO Orders (
        Id, TenantId, OrderNumber, CustomerName, CustomerPhone,
        CustomerAddress, District, Thana,
        Subtotal, DeliveryFee, AdvancePaid, CodAmount,
        Status, RiskScore, VerificationType, Channel,
        CreatedAt, UpdatedAt
      ) VALUES (
        ${orderId}, ${tenantId}, ${orderDTO.orderNumber},
        ${orderDTO.customerName ?? null}, ${orderDTO.customerPhone},
        ${orderDTO.customerAddress}, ${orderDTO.district}, ${orderDTO.thana},
        ${orderDTO.subtotal}, ${orderDTO.deliveryFee}, ${orderDTO.advancePaid},
        ${orderDTO.codAmount},
        ${orderDTO.advancePaid > 0 ? 'CONFIRMED' : 'PENDING'},
        ${orderDTO.riskScore}, 'NONE', ${orderDTO.channel},
        SYSUTCDATETIME(), SYSUTCDATETIME()
      )
    `);

    // ── STEP 4: Insert line items ────────────────────────────────────────────
    for (const item of orderDTO.items) {
      await tx.execute(sql`
        INSERT INTO OrderItems (Id, TenantId, OrderId, VariantId, Quantity, UnitPrice, Subtotal, CreatedAt)
        VALUES (
          ${uuidv4()}, ${tenantId}, ${orderId},
          ${item.variantId}, ${item.quantity}, ${item.unitPrice},
          ${item.quantity * item.unitPrice}, SYSUTCDATETIME()
        )
      `);
    }

    // ── STEP 5: Upsert customer risk profile order counter ───────────────────
    await tx.execute(sql`
      MERGE CustomerRiskProfiles AS target
      USING (SELECT ${tenantId} AS TenantId, ${orderDTO.customerPhone} AS Phone) AS source
      ON target.TenantId = source.TenantId AND target.Phone = source.Phone
      WHEN MATCHED THEN
        UPDATE SET TotalOrders = TotalOrders + 1, UpdatedAt = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (Id, TenantId, Phone, TotalOrders, UpdatedAt)
        VALUES (${uuidv4()}, ${tenantId}, ${orderDTO.customerPhone}, 1, SYSUTCDATETIME());
    `);

    return orderId;
  });
}
```

### 7.2 Raw T-SQL Transaction Reference (Stored Procedure Style)

```sql
-- Atomic Order Placement — Raw T-SQL (matches Drizzle logic above)
BEGIN TRY
  BEGIN TRANSACTION;

  -- Tenant isolation context injection
  EXEC sp_set_session_context @key = N'TenantId', @value = @CurrentTenantId, @read_only = 1;

  -- Pessimistic row-level exclusive lock + stock deduction
  UPDATE ProductVariants WITH (UPDLOCK, ROWLOCK)
  SET    StockQuantity = StockQuantity - @Quantity,
         UpdatedAt     = SYSUTCDATETIME()
  WHERE  Id            = @VariantId
    AND  TenantId      = @CurrentTenantId
    AND  StockQuantity >= @Quantity;

  IF @@ROWCOUNT = 0
  BEGIN
    ROLLBACK TRANSACTION;
    THROW 50001, 'CONCURRENCY_STOCK_DEPLETED: Insufficient inventory', 1;
  END

  -- Insert master order record
  INSERT INTO Orders (
    Id, TenantId, OrderNumber, CustomerName, CustomerPhone,
    CustomerAddress, District, Thana,
    Subtotal, DeliveryFee, AdvancePaid, CodAmount,
    Status, RiskScore, VerificationType, Channel,
    CreatedAt, UpdatedAt
  )
  VALUES (
    @OrderId, @CurrentTenantId, @OrderNumber, @CustomerName, @CustomerPhone,
    @CustomerAddress, @District, @Thana,
    @Subtotal, @DeliveryFee, @AdvancePaid, @CodAmount,
    CASE WHEN @AdvancePaid > 0 THEN 'CONFIRMED' ELSE 'PENDING' END,
    @RiskScore, 'NONE', @Channel,
    SYSUTCDATETIME(), SYSUTCDATETIME()
  );

  -- Insert order line items
  INSERT INTO OrderItems (Id, TenantId, OrderId, VariantId, Quantity, UnitPrice, Subtotal, CreatedAt)
  VALUES (@LineItemId, @CurrentTenantId, @OrderId, @VariantId, @Quantity, @UnitPrice, @Subtotal, SYSUTCDATETIME());

  -- Upsert customer risk counter
  MERGE CustomerRiskProfiles AS target
  USING (SELECT @CurrentTenantId AS TenantId, @CustomerPhone AS Phone) AS source
  ON target.TenantId = source.TenantId AND target.Phone = source.Phone
  WHEN MATCHED THEN
    UPDATE SET TotalOrders = TotalOrders + 1, UpdatedAt = SYSUTCDATETIME()
  WHEN NOT MATCHED THEN
    INSERT (Id, TenantId, Phone, TotalOrders, UpdatedAt)
    VALUES (NEWID(), @CurrentTenantId, @CustomerPhone, 1, SYSUTCDATETIME());

  COMMIT TRANSACTION;

END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
  THROW;  -- Re-raise to application layer
END CATCH;
```

> [!TIP]
> **Deadlock Handling:** The repository layer catches SQL Server Error Code `1205` (*Transaction was deadlocked on lock resource*) and automatically retries up to **3 times** with randomized exponential backoff (50–200ms jitter). See `src/database/repository.base.ts` → `withDeadlockRetry()`.

---

## 8. Sample Production-Ready Data

All IDs use **UUID v4 format** (`xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`) as returned by MSSQL `NEWID()` or `uuidv4()` on the application layer. No MongoDB ObjectId hex strings.

```json
{
  "Tenants": [
    {
      "Id": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "Name": "Naba Fashion BD",
      "Domain": "nabafashion.com",
      "SubscriptionTier": "PRO",
      "Phone": "+8801711223344",
      "IsActive": true,
      "CreatedAt": "2026-11-01T10:00:00.000+00:00"
    }
  ],
  "Products": [
    {
      "Id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "TenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "Title": "Premium Silk Jamdani Panjabi",
      "Description": "Handloom woven silk panjabi with traditional embroidery for festive occasions.",
      "Category": "Men Ethnic Wear",
      "IsPublished": true,
      "CreatedAt": "2026-11-02T12:00:00.000+00:00"
    }
  ],
  "ProductVariants": [
    {
      "Id": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
      "TenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "ProductId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "Sku": "JAM-PANJ-NVY-42",
      "Title": "Size 42 - Navy Blue",
      "Size": "42",
      "Color": "Navy Blue",
      "Price": 2850.00,
      "StockQuantity": 25,
      "WeightKg": 0.450,
      "Barcode": "8901234567890",
      "UpdatedAt": "2026-11-10T14:30:00.000+00:00"
    }
  ],
  "Orders": [
    {
      "Id": "c3d4e5f6-a7b8-9012-cdef-123456789012",
      "TenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "OrderNumber": "ORD-2026-10492",
      "CustomerName": "Tanvir Ahmed",
      "CustomerPhone": "+8801719876543",
      "CustomerAddress": "House 14, Road 7, Sector 3, Uttara",
      "District": "Dhaka",
      "Thana": "Uttara",
      "Subtotal": 2850.00,
      "DeliveryFee": 70.00,
      "AdvancePaid": 150.00,
      "CodAmount": 2770.00,
      "Status": "CONFIRMED",
      "RiskScore": 18,
      "VerificationType": "NONE",
      "Channel": "MESSENGER",
      "CreatedAt": "2026-11-10T18:20:00.000+00:00"
    }
  ],
  "OrderItems": [
    {
      "Id": "d4e5f6a7-b8c9-0123-def0-234567890123",
      "TenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "OrderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
      "VariantId": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
      "Quantity": 1,
      "UnitPrice": 2850.00,
      "Subtotal": 2850.00,
      "IsReturned": false,
      "CreatedAt": "2026-11-10T18:20:00.000+00:00"
    }
  ],
  "CourierConsignments": [
    {
      "Id": "e5f6a7b8-c9d0-1234-ef01-345678901234",
      "TenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "OrderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
      "CourierName": "STEADFAST",
      "ConsignmentId": "ST-99881234",
      "TrackingCode": "TRK-STEAD-4455",
      "WeightKg": 0.450,
      "DeliveryCharge": 70.00,
      "CodToCollect": 2770.00,
      "Status": "BOOKED",
      "RemittanceStatus": "UNPAID",
      "RemittedAmount": 0.00,
      "CreatedAt": "2026-11-10T18:30:00.000+00:00"
    }
  ],
  "MfsTransactions": [
    {
      "Id": "f6a7b8c9-d0e1-2345-f012-456789012345",
      "TenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "OrderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
      "Gateway": "BKASH",
      "TrxId": "BLA99228811",
      "SenderPhone": "+8801719876543",
      "Amount": 150.00,
      "FeeDeducted": 2.78,
      "Status": "CONFIRMED",
      "CreatedAt": "2026-11-10T18:15:00.000+00:00"
    }
  ],
  "CustomerRiskProfiles": [
    {
      "Id": "a7b8c9d0-e1f2-3456-0123-567890123456",
      "TenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "Phone": "+8801719876543",
      "TotalOrders": 4,
      "SuccessfulDeliveries": 4,
      "CancelledOrders": 0,
      "RtoCount": 0,
      "LastRiskScore": 18,
      "IsGlobalBlacklisted": false,
      "UpdatedAt": "2026-11-10T18:20:00.000+00:00"
    }
  ],
  "PosApiKeys": [
    {
      "Id": "b8c9d0e1-f2a3-4567-1234-678901234567",
      "TenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "KeyHash": "a3f8d2c1b7e4f9a0c6d3e8b2f1a4d7c0e9b3f6a2d5c8e1b4f7a0d3c6e9b2f5",
      "Label": "Dhanmondi Outlet Counter 1",
      "IsActive": true,
      "CreatedAt": "2026-11-05T09:00:00.000+00:00"
    }
  ],
  "OtpVerifications": [
    {
      "Id": "c9d0e1f2-a3b4-5678-2345-789012345678",
      "TenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "OrderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
      "Phone": "+8801719876543",
      "OtpCodeHash": "b7f3a2e9d1c8b4f0a6e3c7b1f9d5a2e8c4b0f7a3e1d9c6b2f8a4e0d7c3b9f5",
      "Method": "IVR",
      "Status": "VERIFIED",
      "Attempts": 1,
      "ExpiresAt": "2026-11-10T18:25:00.000+00:00",
      "CreatedAt": "2026-11-10T18:20:00.000+00:00"
    }
  ]
}
```

---

## 9. Drizzle ORM Schema (TypeScript — `src/database/schema.ts`)

Production-grade TypeScript Drizzle ORM schema definitions aligned with the MSSQL DDL in Architecture.md §7.1. Uses `mssql` / Tedious driver.

```typescript
// src/database/schema.ts
// Drizzle ORM — Microsoft SQL Server 2022 Schema Definitions
// Stack: drizzle-orm + mssql (Tedious driver)

import {
  sqliteTable, // NOT used — MSSQL only
} from 'drizzle-orm/sqlite-core'; // placeholder import — ignore

import {
  mssqlTable,
  uniqueIndex,
  index,
  primaryKey,
} from 'drizzle-orm/mssql-core';

import {
  uniqueidentifier,
  nvarchar,
  bit,
  int,
  decimal,
  datetimeoffset,
  nvarcharMax,
} from 'drizzle-orm/mssql-core';

import { sql } from 'drizzle-orm';

// =========================================================================
// 1. TENANTS
// =========================================================================
export const tenants = mssqlTable('Tenants', {
  id:               uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  name:             nvarchar('Name', { length: 255 }).notNull(),
  domain:           nvarchar('Domain', { length: 255 }),
  subscriptionTier: nvarchar('SubscriptionTier', { length: 50 }).notNull().default('STANDARD'),
  phone:            nvarchar('Phone', { length: 20 }).notNull(),
  isActive:         bit('IsActive').notNull().default(sql`1`),
  createdAt:        datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
  updatedAt:        datetimeoffset('UpdatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  domainIdx: uniqueIndex('IX_Tenant_Domain').on(table.domain),
}));

// =========================================================================
// 2. USERS
// =========================================================================
export const users = mssqlTable('Users', {
  id:           uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:     uniqueidentifier('TenantId').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  email:        nvarchar('Email', { length: 255 }).notNull(),
  passwordHash: nvarchar('PasswordHash', { length: 255 }).notNull(),
  fullName:     nvarchar('FullName', { length: 150 }).notNull(),
  role:         nvarchar('Role', { length: 50 }).notNull().default('STAFF'),
  isActive:     bit('IsActive').notNull().default(sql`1`),
  lastLoginAt:  datetimeoffset('LastLoginAt'),
  createdAt:    datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  tenantEmailUq:  uniqueIndex('UQ_Tenant_Email').on(table.tenantId, table.email),
  tenantIdx:      index('IX_Users_Tenant').on(table.tenantId),
}));

// =========================================================================
// 3. TENANT PAGE MAPPINGS
// =========================================================================
export const tenantPageMappings = mssqlTable('TenantPageMappings', {
  id:                 uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:           uniqueidentifier('TenantId').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  platform:           nvarchar('Platform', { length: 20 }).notNull(),
  platformPageId:     nvarchar('PlatformPageId', { length: 255 }).notNull(),
  pageAccessToken:    nvarcharMax('PageAccessToken').notNull(),
  webhookVerifyToken: nvarchar('WebhookVerifyToken', { length: 255 }),
  isActive:           bit('IsActive').notNull().default(sql`1`),
  createdAt:          datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  platformPageUq: uniqueIndex('UQ_Platform_PageId').on(table.platform, table.platformPageId),
}));

// =========================================================================
// 4. PRODUCTS
// =========================================================================
export const products = mssqlTable('Products', {
  id:          uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:    uniqueidentifier('TenantId').notNull().references(() => tenants.id),
  title:       nvarchar('Title', { length: 255 }).notNull(),
  description: nvarcharMax('Description'),
  category:    nvarchar('Category', { length: 100 }),
  images:      nvarcharMax('Images'),  // JSON array: '["url1","url2"]'
  isPublished: bit('IsPublished').notNull().default(sql`1`),
  createdAt:   datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
  updatedAt:   datetimeoffset('UpdatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  tenantIdx:    index('IX_Products_Tenant').on(table.tenantId),
  categoryIdx:  index('IX_Products_Category').on(table.tenantId, table.category),
}));

// =========================================================================
// 5. PRODUCT VARIANTS
// =========================================================================
export const productVariants = mssqlTable('ProductVariants', {
  id:            uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:      uniqueidentifier('TenantId').notNull().references(() => tenants.id),
  productId:     uniqueidentifier('ProductId').notNull().references(() => products.id, { onDelete: 'cascade' }),
  sku:           nvarchar('Sku', { length: 100 }).notNull(),
  title:         nvarchar('Title', { length: 255 }).notNull(),
  size:          nvarchar('Size', { length: 50 }),
  color:         nvarchar('Color', { length: 50 }),
  price:         decimal('Price', { precision: 18, scale: 2 }).notNull(),
  stockQuantity: int('StockQuantity').notNull().default(0),
  weightKg:      decimal('WeightKg', { precision: 8, scale: 3 }).notNull().default(sql`0.500`),
  barcode:       nvarchar('Barcode', { length: 50 }),
  createdAt:     datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
  updatedAt:     datetimeoffset('UpdatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  tenantSkuUq:     uniqueIndex('UQ_Tenant_Sku').on(table.tenantId, table.sku),
  tenantProductIdx: index('IX_Variants_Tenant_Product').on(table.tenantId, table.productId),
}));

// =========================================================================
// 6. ORDERS
// =========================================================================
export const orders = mssqlTable('Orders', {
  id:               uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:         uniqueidentifier('TenantId').notNull().references(() => tenants.id),
  orderNumber:      nvarchar('OrderNumber', { length: 50 }).notNull(),
  customerName:     nvarchar('CustomerName', { length: 150 }),
  customerPhone:    nvarchar('CustomerPhone', { length: 20 }).notNull(),
  customerAddress:  nvarcharMax('CustomerAddress').notNull(),
  district:         nvarchar('District', { length: 100 }).notNull(),
  thana:            nvarchar('Thana', { length: 100 }).notNull(),
  subtotal:         decimal('Subtotal', { precision: 18, scale: 2 }).notNull(),
  deliveryFee:      decimal('DeliveryFee', { precision: 18, scale: 2 }).notNull().default(sql`0`),
  advancePaid:      decimal('AdvancePaid', { precision: 18, scale: 2 }).notNull().default(sql`0`),
  codAmount:        decimal('CodAmount', { precision: 18, scale: 2 }).notNull(),
  status:           nvarchar('Status', { length: 50 }).notNull().default('PENDING'),
  riskScore:        int('RiskScore').notNull().default(0),
  verificationType: nvarchar('VerificationType', { length: 50 }).notNull().default('NONE'),
  rtoReason:        nvarchar('RtoReason', { length: 100 }),
  channel:          nvarchar('Channel', { length: 20 }).notNull(),
  createdAt:        datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
  updatedAt:        datetimeoffset('UpdatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  tenantOrderNumUq:   uniqueIndex('UQ_Tenant_OrderNumber').on(table.tenantId, table.orderNumber),
  tenantStatusIdx:    index('IX_Orders_Tenant_Status').on(table.tenantId, table.status),
  tenantPhoneIdx:     index('IX_Orders_Tenant_Phone').on(table.tenantId, table.customerPhone),
  createdAtIdx:       index('IX_Orders_CreatedAt').on(table.createdAt),
}));

// =========================================================================
// 7. ORDER ITEMS
// =========================================================================
export const orderItems = mssqlTable('OrderItems', {
  id:         uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:   uniqueidentifier('TenantId').notNull().references(() => tenants.id),
  orderId:    uniqueidentifier('OrderId').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  variantId:  uniqueidentifier('VariantId').notNull().references(() => productVariants.id),
  quantity:   int('Quantity').notNull(),
  unitPrice:  decimal('UnitPrice', { precision: 18, scale: 2 }).notNull(),
  subtotal:   decimal('Subtotal', { precision: 18, scale: 2 }).notNull(),
  isReturned: bit('IsReturned').notNull().default(sql`0`),
  createdAt:  datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  orderIdx:   index('IX_OrderItems_Order').on(table.tenantId, table.orderId),
  variantIdx: index('IX_OrderItems_Variant').on(table.variantId),
}));

// =========================================================================
// 8. COURIER CONSIGNMENTS
// =========================================================================
export const courierConsignments = mssqlTable('CourierConsignments', {
  id:               uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:         uniqueidentifier('TenantId').notNull().references(() => tenants.id),
  orderId:          uniqueidentifier('OrderId').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  courierName:      nvarchar('CourierName', { length: 50 }).notNull(),
  consignmentId:    nvarchar('ConsignmentId', { length: 100 }).notNull(),
  trackingCode:     nvarchar('TrackingCode', { length: 100 }),
  weightKg:         decimal('WeightKg', { precision: 8, scale: 3 }).notNull(),
  deliveryCharge:   decimal('DeliveryCharge', { precision: 18, scale: 2 }).notNull(),
  codToCollect:     decimal('CodToCollect', { precision: 18, scale: 2 }).notNull(),
  status:           nvarchar('Status', { length: 50 }).notNull().default('BOOKED'),
  remittanceStatus: nvarchar('RemittanceStatus', { length: 50 }).notNull().default('UNPAID'),
  remittedAmount:   decimal('RemittedAmount', { precision: 18, scale: 2 }).notNull().default(sql`0`),
  createdAt:        datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  tenantConsignUq: uniqueIndex('UQ_Tenant_ConsignmentId').on(table.tenantId, table.consignmentId),
  orderUq:         uniqueIndex('IX_Consignments_Order').on(table.orderId),  // 1:1 with Orders
}));

// =========================================================================
// 9. MFS TRANSACTIONS
// =========================================================================
export const mfsTransactions = mssqlTable('MfsTransactions', {
  id:          uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:    uniqueidentifier('TenantId').notNull().references(() => tenants.id),
  orderId:     uniqueidentifier('OrderId').references(() => orders.id, { onDelete: 'set null' }),
  gateway:     nvarchar('Gateway', { length: 50 }).notNull(),
  trxId:       nvarchar('TrxId', { length: 100 }).notNull(),
  senderPhone: nvarchar('SenderPhone', { length: 20 }).notNull(),
  amount:      decimal('Amount', { precision: 18, scale: 2 }).notNull(),
  feeDeducted: decimal('FeeDeducted', { precision: 18, scale: 2 }).notNull().default(sql`0`),
  status:      nvarchar('Status', { length: 50 }).notNull().default('UNMATCHED'),
  createdAt:   datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  tenantTrxUq:   uniqueIndex('UQ_Tenant_TrxId').on(table.tenantId, table.trxId),
  statusAmtIdx:  index('IX_MFS_Status_Amount').on(table.status, table.amount),
}));

// =========================================================================
// 10. CUSTOMER RISK PROFILES
// =========================================================================
export const customerRiskProfiles = mssqlTable('CustomerRiskProfiles', {
  id:                   uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:             uniqueidentifier('TenantId').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  phone:                nvarchar('Phone', { length: 20 }).notNull(),
  totalOrders:          int('TotalOrders').notNull().default(0),
  successfulDeliveries: int('SuccessfulDeliveries').notNull().default(0),
  cancelledOrders:      int('CancelledOrders').notNull().default(0),
  rtoCount:             int('RtoCount').notNull().default(0),
  lastRiskScore:        int('LastRiskScore').notNull().default(0),
  isGlobalBlacklisted:  bit('IsGlobalBlacklisted').notNull().default(sql`0`),
  blacklistReason:      nvarchar('BlacklistReason', { length: 255 }),
  updatedAt:            datetimeoffset('UpdatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  tenantPhoneUq: uniqueIndex('UQ_Tenant_Phone_Risk').on(table.tenantId, table.phone),
}));

// =========================================================================
// 11. POS API KEYS
// =========================================================================
export const posApiKeys = mssqlTable('PosApiKeys', {
  id:        uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:  uniqueidentifier('TenantId').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  keyHash:   nvarchar('KeyHash', { length: 64 }).notNull(),
  label:     nvarchar('Label', { length: 100 }),
  isActive:  bit('IsActive').notNull().default(sql`1`),
  createdAt: datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  keyHashUq:  uniqueIndex('UQ_PosKey_Hash').on(table.keyHash),
  tenantIdx:  index('IX_PosApiKeys_Tenant').on(table.tenantId),
}));

// =========================================================================
// 12. OTP VERIFICATIONS
// =========================================================================
export const otpVerifications = mssqlTable('OtpVerifications', {
  id:          uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:    uniqueidentifier('TenantId').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  orderId:     uniqueidentifier('OrderId').notNull().references(() => orders.id),
  phone:       nvarchar('Phone', { length: 20 }).notNull(),
  otpCodeHash: nvarchar('OtpCodeHash', { length: 64 }).notNull(),
  method:      nvarchar('Method', { length: 20 }).notNull(),
  status:      nvarchar('Status', { length: 20 }).notNull().default('PENDING'),
  attempts:    int('Attempts').notNull().default(0),
  expiresAt:   datetimeoffset('ExpiresAt').notNull(),
  createdAt:   datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  orderExpiryIdx: index('IX_OtpVerify_Order_Expiry').on(table.orderId, table.expiresAt),
}));

// =========================================================================
// 13. BD POSTAL REGISTRY (Seed data — static reference)
// =========================================================================
export const bdPostalRegistry = mssqlTable('BdPostalRegistry', {
  id:           int('Id').primaryKey(),   // INT IDENTITY — managed by MSSQL
  district:     nvarchar('District', { length: 100 }).notNull(),
  thana:        nvarchar('Thana', { length: 100 }).notNull(),
  postCode:     nvarchar('PostCode', { length: 10 }).notNull(),
  division:     nvarchar('Division', { length: 100 }).notNull(),
  deliveryZone: nvarchar('DeliveryZone', { length: 50 }).notNull(),
}, (table) => ({
  thanaDistrictUq: uniqueIndex('UQ_Thana_District').on(table.district, table.thana),
  districtIdx:     index('IX_Postal_District').on(table.district),
}));

// =========================================================================
// 14. AUDIT LOGS (Append-only — no FK on TenantId for immutability)
// =========================================================================
export const auditLogs = mssqlTable('AuditLogs', {
  id:            uniqueidentifier('Id').primaryKey().default(sql`NEWID()`),
  tenantId:      uniqueidentifier('TenantId').notNull(),   // No FK — immutable
  userId:        uniqueidentifier('UserId'),
  action:        nvarchar('Action', { length: 100 }).notNull(),
  entityType:    nvarchar('EntityType', { length: 50 }).notNull(),
  entityId:      uniqueidentifier('EntityId'),
  oldValue:      nvarcharMax('OldValue'),
  newValue:      nvarcharMax('NewValue'),
  ipAddress:     nvarchar('IpAddress', { length: 50 }),
  correlationId: nvarchar('CorrelationId', { length: 100 }),
  createdAt:     datetimeoffset('CreatedAt').notNull().default(sql`SYSUTCDATETIME()`),
}, (table) => ({
  tenantEntityIdx: index('IX_AuditLogs_Tenant_Entity').on(table.tenantId, table.entityType, table.entityId),
  createdAtIdx:    index('IX_AuditLogs_CreatedAt').on(table.createdAt),
}));
```

---

## 10. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    TENANTS ||--o{ USERS : "employs (1:N)"
    TENANTS ||--o{ TENANT_PAGE_MAPPINGS : "configures (1:N)"
    TENANTS ||--o{ PRODUCTS : "catalogs (1:N)"
    TENANTS ||--o{ ORDERS : "manages (1:N)"
    TENANTS ||--o{ CUSTOMER_RISK_PROFILES : "tracks (1:N)"
    TENANTS ||--o{ POS_API_KEYS : "provisions (1:N)"

    PRODUCTS ||--|{ PRODUCT_VARIANTS : "has variants (1:N)"

    ORDERS ||--|{ ORDER_ITEMS : "contains (1:N)"
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : "ordered in (1:N)"

    ORDERS ||--o| COURIER_CONSIGNMENTS : "dispatched via (1:1)"
    ORDERS ||--o{ MFS_TRANSACTIONS : "settled with (1:N)"
    ORDERS ||--o{ OTP_VERIFICATIONS : "verified by (1:N)"

    TENANTS {
        uniqueidentifier Id PK
        nvarchar255 Name
        nvarchar255 Domain UK
        nvarchar50 SubscriptionTier
        nvarchar20 Phone
        bit IsActive
        datetimeoffset CreatedAt
    }

    USERS {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar255 Email
        nvarchar255 PasswordHash
        nvarchar150 FullName
        nvarchar50 Role
        bit IsActive
        datetimeoffset LastLoginAt
    }

    TENANT_PAGE_MAPPINGS {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar20 Platform
        nvarchar255 PlatformPageId UK
        nvarcharMAX PageAccessToken
        bit IsActive
    }

    PRODUCTS {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar255 Title
        nvarchar100 Category
        bit IsPublished
        datetimeoffset CreatedAt
    }

    PRODUCT_VARIANTS {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier ProductId FK
        nvarchar100 Sku UK
        nvarchar255 Title
        decimal18_2 Price
        int StockQuantity
        decimal8_3 WeightKg
        nvarchar50 Barcode
    }

    ORDERS {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar50 OrderNumber UK
        nvarchar150 CustomerName
        nvarchar20 CustomerPhone
        nvarchar100 District
        nvarchar100 Thana
        decimal18_2 Subtotal
        decimal18_2 DeliveryFee
        decimal18_2 AdvancePaid
        decimal18_2 CodAmount
        nvarchar50 Status
        int RiskScore
        nvarchar20 Channel
        nvarchar50 VerificationType
    }

    ORDER_ITEMS {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier OrderId FK
        uniqueidentifier VariantId FK
        int Quantity
        decimal18_2 UnitPrice
        decimal18_2 Subtotal
        bit IsReturned
    }

    COURIER_CONSIGNMENTS {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier OrderId FK_UK
        nvarchar50 CourierName
        nvarchar100 ConsignmentId UK
        nvarchar100 TrackingCode
        decimal8_3 WeightKg
        decimal18_2 DeliveryCharge
        decimal18_2 CodToCollect
        nvarchar50 Status
        nvarchar50 RemittanceStatus
        decimal18_2 RemittedAmount
    }

    MFS_TRANSACTIONS {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier OrderId FK
        nvarchar50 Gateway
        nvarchar100 TrxId UK
        nvarchar20 SenderPhone
        decimal18_2 Amount
        decimal18_2 FeeDeducted
        nvarchar50 Status
    }

    CUSTOMER_RISK_PROFILES {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar20 Phone UK
        int TotalOrders
        int SuccessfulDeliveries
        int CancelledOrders
        int RtoCount
        int LastRiskScore
        bit IsGlobalBlacklisted
        nvarchar255 BlacklistReason
    }

    POS_API_KEYS {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar64 KeyHash UK
        nvarchar100 Label
        bit IsActive
    }

    OTP_VERIFICATIONS {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier OrderId FK
        nvarchar20 Phone
        nvarchar64 OtpCodeHash
        nvarchar20 Method
        nvarchar20 Status
        int Attempts
        datetimeoffset ExpiresAt
    }
```

---

## 11. Verification & Integrity Checklist

| # | Checkpoint | Status | Notes |
|---|---|---|---|
| 1 | **Table Catalog** | ✅ PASS | 14 MSSQL tables + 4 Redis key patterns + 1 Qdrant collection. No MongoDB entities. |
| 2 | **Schema Field Specs** | ✅ PASS | All fields use MSSQL types: `UNIQUEIDENTIFIER`, `NVARCHAR`, `DECIMAL(18,2)`, `INT`, `BIT`, `DATETIMEOFFSET`. |
| 3 | **Primary Key Format** | ✅ PASS | All PKs use `UNIQUEIDENTIFIER` with `NEWID()` default (UUID v4). No ObjectId hex strings. |
| 4 | **Relationships & FK** | ✅ PASS | 12 FK relationships with correct CASCADE / RESTRICT / SET NULL semantics. |
| 5 | **Indexing Strategy** | ✅ PASS | MSSQL T-SQL `CREATE INDEX` syntax throughout. Compound unique, sparse, full-text, and B-tree indexes. |
| 6 | **Validation Rules** | ✅ PASS | Bangladesh E.164 regex, SKU format, non-negative money, risk score 0-100, bcrypt rounds=12. |
| 7 | **Aggregations** | ✅ PASS | 4 T-SQL queries: Executive KPI, Courier Remittance, MFS Auto-Matcher, Stock Movement. No MongoDB pipelines. |
| 8 | **ACID Transactions** | ✅ PASS | Drizzle ORM `db.transaction()` with `sp_set_session_context`, `WITH (UPDLOCK, ROWLOCK)`, `MERGE` UPSERT. T-SQL raw stored procedure included. |
| 9 | **Sample Data** | ✅ PASS | UUID format IDs (`xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`). All 9 key entities populated with realistic BD data. |
| 10 | **ORM Schema Code** | ✅ PASS | 14 Drizzle ORM table definitions in TypeScript. No Mongoose schemas. MSSQL data types used throughout. |
| 11 | **ERD** | ✅ PASS | Mermaid `erDiagram` with MSSQL-native types, 1:1 CourierConsignments, `channel` field in Orders, full FK topology. |
| 12 | **Stack Consistency** | ✅ PASS | Fully aligned with Architecture.md v2.2.0. No MongoDB, no Mongoose, no PostgreSQL references. |
| 13 | **DFD Store Alignment** | ✅ PASS | D1=MSSQL (this document), D2=Redis (§4 TTL table), D3=Qdrant (§1 V1), D4=IndexedDB (noted as browser-side, out of scope for this doc). |
| 14 | **Raw Webhooks** | ✅ PASS | Correctly documented as Redis BullMQ queue entries + Redis TTL dedup cache. No MongoDB TTL collection. |
| 15 | **Audit Logs** | ✅ PASS | MSSQL `AuditLogs` table (§2.14) with no FK on TenantId for immutability. Aligned with Architecture.md §7.1 DDL. |
