# System Architecture & Technical Design Document

**Document Version:** 2.2.0 (Post-Audit: 17 Issues Fixed — DDL Complete)  
**Project:** Omnichannel F-Commerce SaaS & Operations Engine  
**Architecture Pattern:** Modular Layered Monolith (Next.js 15 + Express.js + Microsoft SQL Server)  
**Referenced Specifications:** [PRD.md](file:///d:/AI%20Software/PRD.md) | [requment validtion.md](file:///d:/AI%20Software/requment%20validtion.md) | [prd analysis.md](file:///d:/AI%20Software/prd%20analysis.md)  
**Target Market:** Bangladesh Social Commerce & Hybrid Omnichannel Retail  
**Status:** Approved Master Architecture  

---

## 1. High Level Architecture (HLA)

The system is architected as an **Event-Driven Modular Layered Monolith** running inside a containerized, cloud-agnostic execution environment. It insulates internal relational data stores from volatile, asynchronous social chat bursts while guaranteeing strict multi-tenant isolation and transactional ACID compliance.

```
+---------------------------------------------------------------------------------------------------+
|                                      HIGH-LEVEL TOPOLOGY                                          |
+---------------------------------------------------------------------------------------------------+
|                                         EDGE LAYER                                                |
|                   Cloudflare CDN / Edge WAF / Reverse Proxy (SSL Termination)                     |
|                   - DDoS Shield    - Rate Limiting    - Static Asset Caching                      |
+------------------------------------------+--------------------------------------------------------+
                                           | HTTPS (Port 443) / WSS
                                           v
+---------------------------------------------------------------------------------------------------+
|                                  INGRESS & LOAD BALANCING                                         |
|                          Cloud Load Balancer (AWS ALB / Azure AGW)                                |
|                          - Path-Based Routing:                                                    |
|                            * `/api/*`       --> Express Application Monolith                      |
|                            * `/*`           --> Next.js Frontend (SSR / RSC)                      |
+--------------------+-----------------------------------------------------+------------------------+
                     |                                                     |
                     v (Private Subnet - TCP 5000)                         v (Private Subnet - TCP 3000)
+---------------------------------------------------+     +-----------------------------------------+
|      BACKEND MONOLITH: WEB ROLE (Stateless)       |     |       FRONTEND: NEXT.JS 15 APP          |
|  +---------------------------------------------+  |     |  +-----------------------------------+  |
|  | Express.js App (Horizontal Pod Autoscaling) |  |     |  | React Server Components (RSC)     |  |
|  | - Auth & Tenant Context Middleware          |  |     |  | Merchant Admin Dashboard          |  |
|  | - Meta Webhook Buffer (Instant HTTP 200 OK) |  |     |  | 4x6 Thermal Label Printing Engine |  |
|  | - DTO Validation & Controller Layer         |  |     |  | Courier Reconciliation Interface  |  |
|  +---------------------------------------------+  |     |  +-----------------------------------+  |
+--------------------+------------------------------+     +-----------------------------------------+
                     |
                     +--------------------------------------+
                     | Enqueues Asynchronous Workloads      |
                     v                                      |
+---------------------------------------------------+       |
|      BACKEND MONOLITH: WORKER ROLE (Background)   |       |
|  +---------------------------------------------+  |       |
|  | BullMQ Queue Consumers (Shared Codebase)    |  |       |
|  | - Courier DLQ & Exponential Retry Workers   |  |       |
|  | - MFS SMS Reconciliation Listener Worker    |  |       |
|  | - NLP Address Parser & Sanitization Worker  |  |       |
|  | - WhatsApp / Meta 24-hr Utility Dispatchers |  |       |
|  +---------------------------------------------+  |       |
+--------------------+------------------------------+       |
                     |                                      |
                     +-------------------+------------------+
                                         |
                                         v
+---------------------------------------------------------------------------------------------------+
|                                       DATA & CACHE TIER                                           |
|  +-------------------------------+  +-------------------------------+  +-----------------------+  |
|  | Microsoft SQL Server 2022     |  | Redis 7.x Cluster             |  | Qdrant Vector Store   |  |
|  | - Shared Schema, Tenant RLS   |  | - BullMQ Message Broker       |  | - Product Catalog     |  |
|  | - Atomic Row Locks (UPDLOCK)  |  | - Cart Session State (24h TTL)|  |   Vector Embeddings   |  |
|  | - Primary Node (Read/Write)   |  | - Distributed Rate Limiting   |  | - Read-Only RAG       |  |
|  | - Secondary Replica (ReadOnly)|  | - Catalog Cache-Aside Store   |  |   Context Retrieval   |  |
|  +-------------------------------+  +-------------------------------+  +-----------------------+  |
+---------------------------------------------------------------------------------------------------+
```

### 1.1 Network Segmentation & Security Zones
* **Public Edge Zone:** Cloudflare edge handles TLS 1.3 termination, bot protection, and Web Application Firewall (WAF) filtering.
* **DMZ / Ingress Subnet:** Cloud Load Balancer routes traffic to internal private subnets only; zero container ports are exposed to the public internet.
* **Private Application Subnet:** Express web pods, Next.js dashboard containers, and BullMQ worker processes reside in an isolated Virtual Private Cloud (VPC) subnet.
* **Private Secure Data Subnet:** Microsoft SQL Server (Port 1433), Redis (Port 6379), and Qdrant (Port 6333) reside in an egress-restricted subnet accessible solely by application subnet security groups.

---

## 2. Low Level Architecture (LLA) & Execution Flow

The system enforces a strict **Controller-Service-Repository Pattern** with a **Transactional Unit-of-Work** pipeline.

```mermaid
flowchart TD
    Req["Client Request"] --> CMW["CorrelationId Middleware (X-Correlation-ID)"]
    CMW --> AuthMW["Auth Middleware (JWT / HMAC / API Key)"]
    AuthMW --> TenMW["TenantContext Middleware (req.tenantId)"]
    TenMW --> Ctrl["Controller Layer (Zod DTO Validation)"]
    Ctrl --> Svc["Domain Service Layer (Business Rules & Orchestration)"]
    Svc --> UoW["Unit of Work Wrapper (MSSQL Connection Pool)"]
    UoW --> SP["EXEC sp_set_session_context @TenantId"]
    SP --> Repo["Repository Layer (Drizzle / Tedious)"]
    Repo --> Lock["Pessimistic Row Lock: WITH (UPDLOCK, ROWLOCK)"]
    Lock --> SQL[("SQL Server Tables")]
    Svc --> Queue["BullMQ Producer (Async Side Effects)"]
    Ctrl --> Env["Uniform JSON Response Envelope"]
```

### 2.0 Express App Bootstrap — Critical Configuration
`	ypescript
// src/app.ts (Critical configurations must appear in this order)
import express from 'express';
import cors from 'cors';

const app = express();

// 1. CORS — before any routes
app.use(cors({
  origin: [process.env.FRONTEND_URL!, /\.yourdomain\.com$/],
  credentials: true,       // Required for HttpOnly refresh token cookie
  methods: ['GET','POST','PUT','PATCH','DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-ID', 'X-Tenant-POS-Key']
}));

// 2. Raw body capture BEFORE json() — required for Meta HMAC-SHA256 verification
app.use(express.json({
  verify: (req: any, _res, buf) => { req.rawBody = buf; }
}));

// 3. Webhook routes BEFORE general auth middleware (uses HMAC, not JWT)
app.use('/api/v1/webhooks', webhookRouter);
// ... other routes with JWT auth
`

### 2.1 Concrete Layer Interfaces & Contracts

#### 2.1.1 Order Service Contract (`IOrderService`)
```typescript
// src/modules/orders/orders.interface.ts
export interface CreateOrderDTO {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  district: string;
  thana: string;
  items: Array<{ variantId: string; quantity: number }>;
  paymentMethod: 'COD' | 'BKASH' | 'NAGAD';
  trxId?: string;
}

export interface OrderResult {
  orderId: string;
  orderNumber: string;
  totalAmount: number;
  codAmount: number;
  status: string;
  riskScore: number;
}

export interface OrderFilters {
  status?: string;
  phone?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface IOrderService {
  createOrder(tenantId: string, dto: CreateOrderDTO): Promise<OrderResult>;
  getOrderById(tenantId: string, orderId: string): Promise<OrderResult | null>;
  listOrders(tenantId: string, filters: OrderFilters): Promise<PaginatedResult<OrderResult>>;
  cancelOrder(tenantId: string, orderId: string, reason: string): Promise<void>;
  updateOrderStatus(tenantId: string, orderId: string, status: string): Promise<void>;
}
```

#### 2.1.2 Transactional Unit-of-Work with SQL Server RLS
```typescript
// src/core/database/unit-of-work.ts
import { ConnectionPool, Transaction } from 'mssql';

export class UnitOfWork {
  constructor(private pool: ConnectionPool) {}

  async executeInTransaction<T>(
    tenantId: string,
    work: (tx: Transaction) => Promise<T>
  ): Promise<T> {
    const tx = new Transaction(this.pool);
    await tx.begin();
    try {
      // 1. Mandatory RLS Context Injection
      const req = tx.request();
      req.input('TenantId', tenantId);
      await req.query(
        "EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId, @read_only = 1;"
      );

      // 2. Execute Domain Work
      const result = await work(tx);

      // 3. Commit Transaction
      await tx.commit();
      return result;
    } catch (error) {
      await tx.rollback();
      throw error;
    }
  }
}
```

---

## 3. Module Breakdown & Domain Contracts

The modular monolith encapsulates domain logic into 10 cohesive modules. Modules interact via **direct TypeScript in-memory interfaces** (zero microservice network latency):

```
+----------------------------------------------------------------------------------------------------+
|                                    MODULE BREAKDOWN MATRIX                                         |
+--------------------+------------------------------------------+--------------------+---------------+
| Module Name        | Core Responsibilities                    | Emitted Events /   | Dependencies  |
|                    |                                          | Queue Jobs         |               |
+--------------------+------------------------------------------+--------------------+---------------+
| **1. Auth**        | Merchant login, JWT issue/refresh,       | `auth.password_    | Core/Config   |
|                    | password hash, RBAC permission checks    | reset`             |               |
+--------------------+------------------------------------------+--------------------+---------------+
| **2. Webhooks**    | Fast ingestion of Meta, Courier, and     | `webhook.meta.raw` | Queue / Redis |
|                    | MFS events; instant 200 OK (<200ms)      | `webhook.sms.raw`  |               |
+--------------------+------------------------------------------+--------------------+---------------+
| **3. Orders**      | Order state machine, cart management,    | `order.created`    | Inventory,    |
|                    | checkout totals, partial acceptance      | `order.cancelled`  | Fraud, Pay    |
+--------------------+------------------------------------------+--------------------+---------------+
| **4. Inventory**   | Master catalog, variants, atomic stock   | `stock.depleted`   | MSSQL RLS     |
|                    | locking, low-stock threshold triggers    | `stock.adjusted`   |               |
+--------------------+------------------------------------------+--------------------+---------------+
| **5. Fraud**       | Risk scoring ($0-100\%$), communal       | `risk.high_flagged`| Orders        |
|                    | blacklists, OTP / IVR call triggers      | `risk.verified`    |               |
+--------------------+------------------------------------------+--------------------+---------------+
| **6. Payments**    | Dynamic MFS deep links, TrxID SMS        | `payment.confirmed`| Orders        |
|                    | matching, cash-out fee calculation       | `payment.disputed` |               |
+--------------------+------------------------------------------+--------------------+---------------+
| **7. Couriers**    | Unified adapters (Steadfast, Pathao,     | `courier.booked`   | Logistics,    |
|                    | RedX), DLQ exponential backoff retry     | `courier.failed`   | Queue         |
+--------------------+------------------------------------------+--------------------+---------------+
| **8. Logistics**   | 4x6 Thermal labels, manifest generation, | `manifest.printed` | Couriers,     |
|                    | courier COD remittance reconciliation    | `remit.discrepant` | Orders        |
+--------------------+------------------------------------------+--------------------+---------------+
| **9. POS Sync**    | Counter sales ingestion, offline change  | `pos.synced`       | Inventory     |
|                    | stream conflict resolution               |                    |               |
+--------------------+------------------------------------------+--------------------+---------------+
| **10. AI Agent**   | Read-only RAG, Qdrant vector retrieval,  | `ai.inquiry_logged`| Inventory     |
|                    | conversational intent generation         |                    |               |
+--------------------+------------------------------------------+--------------------+---------------+
```

### 3.1 Inter-Module In-Memory Invocation Example
When an order is created, `OrdersService` calls `InventoryService` directly in-memory within the same process:
```typescript
// Inside OrdersService: In-memory synchronous validation & reservation
await this.inventoryService.reserveStock(tenantId, items, tx);
const risk = await this.fraudService.calculateRiskScore(tenantId, customerPhone);
```

---

## 4. Folder Structure (Backend & Frontend)

### 4.1 Backend Project Layout (`backend/`)
```
backend/
├── src/
│   ├── config/                      # Environment & infrastructure configuration
│   │   ├── env.ts                   # Validated Zod environment variables
│   │   ├── database.ts              # MSSQL connection pool (Tedious / Drizzle)
│   │   ├── redis.ts                 # Redis client instance
│   │   └── queue.ts                 # BullMQ queue instances
│   │
│   ├── core/                        # Cross-cutting foundational modules
│   │   ├── constants/               # System enums, error codes, HTTP statuses
│   │   ├── errors/                  # AppError, BadRequestError, ConcurrencyError
│   │   ├── middlewares/             # CorrelationId, AuthGuard, TenantContext, RateLimiter
│   │   ├── utils/                   # E.164 normalizer, Unicode mapper, Currency math
│   │   └── logger/                  # Winston JSON logger with PII masking
│   │
│   ├── database/                    # Database migrations & schemas
│   │   ├── migrations/              # SQL Server DDL migration scripts (.sql)
│   │   ├── seeds/                   # System seeds (BD Districts, Thanas, Couriers)
│   │   └── schema.ts                # Drizzle ORM schema definition
│   │
│   ├── modules/                     # Domain modules (Layered structure)
│   │   ├── auth/                    # auth.routes.ts, auth.controller.ts, auth.service.ts
│   │   ├── webhooks/                # webhooks.routes.ts, meta-raw.middleware.ts
│   │   ├── orders/                  # orders.routes.ts, orders.service.ts, orders.repository.ts
│   │   ├── inventory/               # inventory.routes.ts, inventory.service.ts
│   │   ├── fraud/                   # fraud.service.ts, fraud.repository.ts
│   │   ├── payments/                # payments.service.ts, mfs-matcher.service.ts
│   │   ├── couriers/                # couriers.service.ts, adapters/ (steadfast, pathao, redx)
│   │   ├── logistics/               # logistics.service.ts, thermal-label.service.ts
│   │   ├── pos/                     # pos.routes.ts, pos.service.ts
│   │   └── ai-agent/                # ai.routes.ts, ai.service.ts, qdrant.client.ts
│   │
│   ├── workers/                     # BullMQ Queue Workers
│   │   ├── webhook.worker.ts        # Parses raw webhooks, extracts phone/address
│   │   ├── courier-dlq.worker.ts    # Retries failed courier API bookings (DLQ backoff)
│   │   ├── mfs.worker.ts            # Matches incoming SMS payloads to orders
│   │   ├── risk-scoring.worker.ts   # Async fraud risk calculation & blacklist updates
│   │   ├── vector-sync.worker.ts    # Batch Qdrant product embedding upserts
│   │   └── notification.worker.ts   # Dispatches Meta utility templates & SMS
│   │
│   ├── app.ts                       # Express application bootstrap & route mounting
│   ├── server.ts                    # HTTP server entrypoint (Role: web-server)
│   └── worker.ts                    # Worker process entrypoint (Role: worker-runner)
├── Dockerfile.web
├── Dockerfile.worker
├── package.json
└── tsconfig.json
```

### 4.2 Frontend Project Layout (`frontend/`)
```
frontend/
├── src/
│   ├── app/                         # Next.js 15 App Router
│   │   ├── (auth)/                  # /login, /register, /forgot-password
│   │   ├── (dashboard)/             # Protected Merchant Admin Panel
│   │   │   ├── layout.tsx           # Sidebar, Navbar, Tenant Context Switcher
│   │   │   ├── page.tsx             # Executive Overview & KPI Dashboard
│   │   │   ├── orders/              # Orders data grid, status pills, filter drawer
│   │   │   ├── inventory/           # Variant management, atomic stock editor
│   │   │   ├── logistics/           # 4x6 Thermal label printer, manifests
│   │   │   ├── remittances/         # Courier disbursement reconciliation
│   │   │   └── settings/            # Meta page connect, courier API keys
│   │   │
│   │   └── api/                     # Next.js Route Handlers (BFF token refresh proxy)
│   │
│   ├── components/
│   │   ├── ui/                      # Shadcn UI primitives (Button, Table, Dialog, Badge)
│   │   ├── orders/                  # Order status pills, risk radar, timeline
│   │   └── logistics/               # 4x6 Printable CSS barcode label component
│   │
│   ├── hooks/                       # Custom React hooks (useOrders, useCourierDispatch)
│   ├── lib/                         # Axios client, auth interceptors, queryClient
│   └── stores/                      # Zustand state management
├── tailwind.config.js
└── next.config.js
```

---

## 5. API Boundary & Interface Specifications

All HTTP communication adheres to a deterministic RESTful URI hierarchy, standardized envelopes, and explicit rate limits:

### 5.1 Endpoint Catalog & Route Boundaries

```
+----------------------------------------------------------------------------------------------------+
|                                    API ENDPOINT BOUNDARIES                                         |
+--------+------------------------------------+------------------+---------------+-------------------+
| Verb   | Endpoint Path                      | Auth Level       | Rate Limit    | Primary Function  |
+--------+------------------------------------+------------------+---------------+-------------------+
| `POST` | `/api/v1/auth/login`               | Public           | 5 req/min     | Issues JWT pair   |
| `POST` | `/api/v1/auth/refresh`             | HttpOnly Cookie  | 10 req/min    | Rotates tokens    |
| `POST` | `/api/v1/webhooks/meta`            | Meta HMAC-SHA256 | 2,000 req/sec | Ingests chat DMs  |
| `POST` | `/api/v1/webhooks/mfs/sms`         | HMAC + DeviceId  | 60 req/min    | Ingests SMS TrxID |
| `POST` | `/api/v1/pos/sync`                 | Scoped POS Key   | 120 req/min   | Ingests POS sales |
| `GET`  | `/api/v1/orders`                   | JWT (Tenant)     | 100 req/min   | Lists orders      |
| `POST` | `/api/v1/orders`                   | JWT (Tenant)     | 50 req/min    | Manual order entry|
| `POST` | `/api/v1/logistics/labels/bulk`    | JWT (Tenant)     | 30 req/min    | Generates 4x6 PDF |
| `POST` | `/api/v1/couriers/dispatch`        | JWT (Tenant)     | 60 req/min    | Consignment book  |
+--------+------------------------------------+------------------+---------------+-------------------+
```

### 5.2 Standard Response Envelopes
* **Success Envelope (HTTP 200 / 201):**
  ```json
  {
    "success": true,
    "data": {
      "orderId": "b18b7654-e91b-419b-a312-d021f1d1b329",
      "orderNumber": "ORD-10921",
      "status": "CONFIRMED"
    },
    "meta": {
      "correlationId": "corr_4a8f9c10",
      "timestamp": "2026-11-10T22:15:00.000Z"
    }
  }
  ```
* **Error Envelope (HTTP 4xx / 5xx):**
  ```json
  {
    "success": false,
    "error": {
      "code": "CONCURRENCY_STOCK_DEPLETED",
      "message": "Stock quantity for SKU-BL-XL was depleted by a concurrent checkout.",
      "details": [{ "variantId": "v-102", "available": 0, "requested": 1 }]
    },
    "meta": {
      "correlationId": "corr_4a8f9c10",
      "timestamp": "2026-11-10T22:15:00.000Z"
    }
  }
  ```

---

## 6. Authentication & Authorization Flows

### 6.1 Merchant Dual-Token JWT & Rotation Flow
```mermaid
sequenceDiagram
    autonumber
    actor Merchant as Merchant Admin
    participant Next as Next.js Dashboard
    participant API as Express API
    participant MSSQL as Microsoft SQL Server
    participant Redis as Redis Token Store

    Merchant->>Next: Enters email & password
    Next->>API: POST /api/v1/auth/login
    API->>MSSQL: Validate bcrypt password hash
    MSSQL-->>API: Valid (Role: 'OPERATIONS', TenantId: 'T-100')
    API->>Redis: SET session:{userId}:{tokenId} (TTL: 7 days)
    API-->>Next: Returns Access Token (15m in JSON) + Refresh Token (HttpOnly Cookie)
    Next-->>Merchant: Dashboard loaded
    
    Note over Next,API: 15 minutes later (Access Token Expired)...
    Next->>API: POST /api/v1/auth/refresh (Cookie attached)
    API->>Redis: Check session token active & not blacklisted
    API->>Redis: Invalidate old token; Issue new token pair (Rotation)
    API-->>Next: Returns Fresh Access Token (15m)
```

### 6.2 Meta Webhook Signature Verification Code Implementation
```typescript
// src/core/middlewares/meta-webhook.middleware.ts
import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';

export const verifyMetaSignature = (req: Request, res: Response, next: NextFunction) => {
  const signature = req.headers['x-hub-signature-256'] as string;
  if (!signature) {
    return res.status(401).json({ error: 'MISSING_SIGNATURE' });
  }

  const elements = signature.split('=');
  const signatureHash = elements[1];
  const expectedHash = crypto
    .createHmac('sha256', process.env.META_APP_SECRET!)
    .update((req as any).rawBody) // Raw buffer captured before json parsing
    .digest('hex');

  const isValid = crypto.timingSafeEqual(
    Buffer.from(signatureHash, 'hex'),
    Buffer.from(expectedHash, 'hex')
  );

  if (!isValid) {
    return res.status(401).json({ error: 'INVALID_SIGNATURE' });
  }

  next();
};
```

### 6.3 POS Scoped API Key Verification Code Implementation
```typescript
// src/core/middlewares/pos-auth.middleware.ts
import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { pool } from '../../config/database';

export const verifyPosApiKey = async (req: Request, res: Response, next: NextFunction) => {
  const apiKey = req.headers['x-tenant-pos-key'] as string;
  if (!apiKey || !apiKey.startsWith('pos_live_')) {
    return res.status(401).json({ error: 'INVALID_API_KEY_FORMAT' });
  }

  const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
  
  // Lookup in SQL Server
  const result = await pool.request()
    .input('KeyHash', keyHash)
    .query('SELECT TenantId, IsActive FROM PosApiKeys WHERE KeyHash = @KeyHash');

  if (!result.recordset.length || !result.recordset[0].IsActive) {
    return res.status(403).json({ error: 'UNAUTHORIZED_OR_REVOKED_KEY' });
  }

  req.tenantId = result.recordset[0].TenantId;
  next();
};
```

---

## 7. Database Architecture & Multi-Tenancy in Microsoft SQL Server

Multi-tenancy is enforced natively via **SQL Server Row-Level Security (RLS)** with session context:

```sql
-- Dynamic Tenant Context Injection on Every Transaction
EXEC sp_set_session_context @key = N'TenantId', @value = @CurrentTenantId, @read_only = 1;
```

### 7.1 Complete SQL Server DDL Schema Blueprint
```sql
CREATE SCHEMA Security;
GO

-- 1. Tenants Table
CREATE TABLE Tenants (
    Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    Name NVARCHAR(255) NOT NULL,
    Domain NVARCHAR(255) UNIQUE NULL,
    SubscriptionTier NVARCHAR(50) DEFAULT 'STANDARD',
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIMEOFFSET DEFAULT SYSUTCDATETIME()
);
GO

-- 2. Master Product Catalog
CREATE TABLE Products (
    Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Tenants(Id), -- No cascade (multi-path risk); use soft-delete
    Title NVARCHAR(255) NOT NULL,
    Description NVARCHAR(MAX) NULL,
    Category NVARCHAR(100) NULL,
    CreatedAt DATETIMEOFFSET DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_Products_Tenant ON Products(TenantId);
GO

-- 3. Product Variants & Atomic Stock (SKUs)
CREATE TABLE ProductVariants (
    Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Tenants(Id),
    ProductId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Products(Id) ON DELETE CASCADE,
    Sku NVARCHAR(100) NOT NULL,
    Title NVARCHAR(255) NOT NULL,
    Size NVARCHAR(50) NULL,
    Color NVARCHAR(50) NULL,
    Price DECIMAL(18, 2) NOT NULL CHECK (Price >= 0),
    StockQuantity INT NOT NULL DEFAULT 0 CHECK (StockQuantity >= 0),
    WeightKg DECIMAL(8, 3) DEFAULT 0.500 CHECK (WeightKg > 0),
    CreatedAt DATETIMEOFFSET DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIMEOFFSET DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Tenant_Sku UNIQUE (TenantId, Sku)
);
CREATE INDEX IX_Variants_Tenant_Product ON ProductVariants(TenantId, ProductId);
GO

-- 4. Orders Master Table
CREATE TABLE Orders (
    Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Tenants(Id),
    OrderNumber NVARCHAR(50) NOT NULL,
    CustomerName NVARCHAR(150) NULL,
    CustomerPhone NVARCHAR(20) NOT NULL,
    CustomerAddress NVARCHAR(MAX) NOT NULL,
    District NVARCHAR(100) NOT NULL,
    Thana NVARCHAR(100) NOT NULL,
    Subtotal DECIMAL(18, 2) NOT NULL CHECK (Subtotal >= 0),
    DeliveryFee DECIMAL(18, 2) NOT NULL DEFAULT 0 CHECK (DeliveryFee >= 0),
    AdvancePaid DECIMAL(18, 2) NOT NULL DEFAULT 0 CHECK (AdvancePaid >= 0),
    CodAmount DECIMAL(18, 2) NOT NULL CHECK (CodAmount >= 0),
    Status NVARCHAR(50) DEFAULT 'PENDING',
    RiskScore INT DEFAULT 0 CHECK (RiskScore BETWEEN 0 AND 100),
    VerificationType NVARCHAR(50) DEFAULT 'NONE',
    RtoReason NVARCHAR(100) NULL,
    CreatedAt DATETIMEOFFSET DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIMEOFFSET DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Tenant_OrderNumber UNIQUE (TenantId, OrderNumber)
);
CREATE INDEX IX_Orders_Tenant_Status ON Orders(TenantId, Status);
CREATE INDEX IX_Orders_Tenant_Phone ON Orders(TenantId, CustomerPhone);
GO

-- 5. Order Line Items Table
CREATE TABLE OrderItems (
    Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Tenants(Id),
    OrderId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Orders(Id) ON DELETE CASCADE,
    VariantId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES ProductVariants(Id),
    Quantity INT NOT NULL CHECK (Quantity > 0),
    UnitPrice DECIMAL(18, 2) NOT NULL CHECK (UnitPrice >= 0),
    Subtotal DECIMAL(18, 2) NOT NULL CHECK (Subtotal >= 0)
);
CREATE INDEX IX_OrderItems_Tenant_Order ON OrderItems(TenantId, OrderId);
GO

-- 6. Courier Consignments Table
CREATE TABLE CourierConsignments (
    Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Tenants(Id),
    OrderId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Orders(Id) ON DELETE CASCADE,
    CourierName NVARCHAR(50) NOT NULL,
    ConsignmentId NVARCHAR(100) NOT NULL,
    TrackingCode NVARCHAR(100) NULL,
    WeightKg DECIMAL(8, 3) NOT NULL,
    DeliveryCharge DECIMAL(18, 2) NOT NULL,
    CodToCollect DECIMAL(18, 2) NOT NULL,
    Status NVARCHAR(50) DEFAULT 'BOOKED',
    RemittanceStatus NVARCHAR(50) DEFAULT 'UNPAID',
    RemittedAmount DECIMAL(18, 2) DEFAULT 0,
    CreatedAt DATETIMEOFFSET DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Tenant_ConsignmentId UNIQUE (TenantId, ConsignmentId) -- Prevents DLQ duplicate bookings
);
CREATE INDEX IX_Consignments_Tenant_Courier ON CourierConsignments(TenantId, CourierName, ConsignmentId);
GO

-- 7. MFS Transactions Table
CREATE TABLE MfsTransactions (
    Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Tenants(Id),
    OrderId UNIQUEIDENTIFIER NULL FOREIGN KEY REFERENCES Orders(Id) ON DELETE SET NULL,
    Gateway NVARCHAR(50) NOT NULL,
    TrxId NVARCHAR(100) NOT NULL,
    SenderPhone NVARCHAR(20) NOT NULL,
    Amount DECIMAL(18, 2) NOT NULL CHECK (Amount > 0),
    FeeDeducted DECIMAL(18, 2) DEFAULT 0,
    Status NVARCHAR(50) DEFAULT 'UNMATCHED',   -- States: UNMATCHED -> CONFIRMED | DISPUTED | REFUNDED
    CreatedAt DATETIMEOFFSET DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Tenant_TrxId UNIQUE (TenantId, TrxId)
);
CREATE INDEX IX_MFS_Tenant_Trx ON MfsTransactions(TenantId, TrxId);
GO

-- 8. Users / Merchant Authentication Table
CREATE TABLE Users (
    Id              UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId        UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Tenants(Id) ON DELETE CASCADE,
    Email           NVARCHAR(255) NOT NULL,
    PasswordHash    NVARCHAR(255) NOT NULL,       -- bcrypt (rounds=12)
    FullName        NVARCHAR(150) NOT NULL,
    Role            NVARCHAR(50) DEFAULT 'STAFF', -- OWNER | ADMIN | OPERATIONS | STAFF
    IsActive        BIT DEFAULT 1,
    LastLoginAt     DATETIMEOFFSET NULL,
    CreatedAt       DATETIMEOFFSET DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Tenant_Email UNIQUE (TenantId, Email)
);
CREATE INDEX IX_Users_Tenant ON Users(TenantId);
GO

-- 9. POS Terminal API Keys Table
CREATE TABLE PosApiKeys (
    Id          UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId    UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Tenants(Id) ON DELETE CASCADE,
    KeyHash     NVARCHAR(64) NOT NULL,            -- SHA-256 hex of raw 'pos_live_xxx' key
    Label       NVARCHAR(100) NULL,               -- e.g. 'Main Counter', 'Warehouse Terminal'
    IsActive    BIT DEFAULT 1,
    CreatedAt   DATETIMEOFFSET DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_PosKey_Hash UNIQUE (KeyHash)
);
CREATE INDEX IX_PosApiKeys_Tenant ON PosApiKeys(TenantId);
GO

-- 10. Customer Risk Profiles & Communal Blacklist
CREATE TABLE CustomerRiskProfiles (
    Id                   UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId             UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Tenants(Id) ON DELETE CASCADE,
    Phone                NVARCHAR(20) NOT NULL,          -- E.164 normalized
    TotalOrders          INT DEFAULT 0,
    SuccessfulDeliveries INT DEFAULT 0,
    CancelledOrders      INT DEFAULT 0,
    RtoCount             INT DEFAULT 0,
    LastRiskScore        INT DEFAULT 0 CHECK (LastRiskScore BETWEEN 0 AND 100),
    IsGlobalBlacklisted  BIT DEFAULT 0,
    BlacklistReason      NVARCHAR(255) NULL,
    UpdatedAt            DATETIMEOFFSET DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Tenant_Phone_Risk UNIQUE (TenantId, Phone)
);
CREATE INDEX IX_RiskProfile_Tenant_Phone ON CustomerRiskProfiles(TenantId, Phone);
GO

-- 11. Bangladesh Postal Registry (Seeded — NLP Address Parser source)
CREATE TABLE BdPostalRegistry (
    Id           INT IDENTITY(1,1) PRIMARY KEY,
    District     NVARCHAR(100) NOT NULL,
    Thana        NVARCHAR(100) NOT NULL,
    PostCode     NVARCHAR(10) NOT NULL,
    Division     NVARCHAR(100) NOT NULL,          -- e.g. 'Dhaka', 'Chattogram'
    DeliveryZone NVARCHAR(50) NOT NULL,           -- 'INSIDE_DHAKA' | 'OUTSIDE_DHAKA'
    CONSTRAINT UQ_Thana_District UNIQUE (District, Thana)
);
CREATE INDEX IX_Postal_District ON BdPostalRegistry(District);
-- Seeded via: database/seeds/bd-postal-registry.sql (495 thanas)
GO

-- 12. OTP / IVR Verification Sessions
CREATE TABLE OtpVerifications (
    Id          UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId    UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Tenants(Id) ON DELETE CASCADE,
    OrderId     UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES Orders(Id),
    Phone       NVARCHAR(20) NOT NULL,
    OtpCodeHash NVARCHAR(64) NOT NULL,            -- SHA-256 of OTP (never store plain)
    Method      NVARCHAR(20) NOT NULL,            -- 'IVR' | 'WHATSAPP_OTP' | 'SMS_OTP'
    Status      NVARCHAR(20) DEFAULT 'PENDING',   -- PENDING | VERIFIED | EXPIRED | FAILED
    Attempts    INT DEFAULT 0,
    ExpiresAt   DATETIMEOFFSET NOT NULL,
    CreatedAt   DATETIMEOFFSET DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_OtpVerify_Order ON OtpVerifications(OrderId);
GO

-- 13. Audit Log Table (Immutable Operation Trail)
CREATE TABLE AuditLogs (
    Id          UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId    UNIQUEIDENTIFIER NOT NULL,
    UserId      UNIQUEIDENTIFIER NULL,
    Action      NVARCHAR(100) NOT NULL,           -- 'ORDER_STATUS_CHANGED', 'BLACKLIST_ADDED'
    EntityType  NVARCHAR(50) NOT NULL,            -- 'Order', 'Customer', 'Payment'
    EntityId    UNIQUEIDENTIFIER NULL,
    OldValue    NVARCHAR(MAX) NULL,               -- JSON snapshot before change
    NewValue    NVARCHAR(MAX) NULL,               -- JSON snapshot after change
    IpAddress   NVARCHAR(50) NULL,
    CorrelationId NVARCHAR(100) NULL,
    CreatedAt   DATETIMEOFFSET DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_AuditLogs_Tenant_Entity ON AuditLogs(TenantId, EntityType, EntityId);
GO

-- =====================================================================================
-- RLS PREDICATES & SECURITY POLICIES
-- =====================================================================================

CREATE FUNCTION Security.fn_TenantFilter(@TenantId UNIQUEIDENTIFIER)
RETURNS TABLE
WITH SCHEMABINDING
AS
RETURN (
    SELECT 1 AS FilterResult
    WHERE @TenantId = CAST(SESSION_CONTEXT(N'TenantId') AS UNIQUEIDENTIFIER)
);
GO

CREATE SECURITY POLICY Security.TenantIsolationPolicy
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Products,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Products AFTER INSERT,
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ProductVariants,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.ProductVariants AFTER INSERT,
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Orders,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Orders AFTER INSERT,
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.OrderItems,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.OrderItems AFTER INSERT,
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.CourierConsignments,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.CourierConsignments AFTER INSERT,
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.MfsTransactions,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.MfsTransactions AFTER INSERT,
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Users,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Users AFTER INSERT,
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.PosApiKeys,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.PosApiKeys AFTER INSERT,
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.CustomerRiskProfiles,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.CustomerRiskProfiles AFTER INSERT,
    ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.OtpVerifications,
    ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.OtpVerifications AFTER INSERT
    WITH (STATE = ON);
-- Note: BdPostalRegistry and AuditLogs are GLOBAL tables (no tenant RLS filter)
GO
```

---

## 8. Multi-Tier Caching Strategy

The system deploys a two-tier caching topology to protect the relational database from redundant read spikes:

```
+----------------------------------------------------------------------------------------------------+
|                                      TWO-TIER CACHING TOPOLOGY                                     |
+---------------------+-------------------------------+----------------------------------------------+
| Cache Tier          | Technology & Location         | Cached Data Types & TTL Strategy             |
+---------------------+-------------------------------+----------------------------------------------+
| **L1 In-Memory**    | Node.js Process Memory        | • Static Bangladesh Registry (64 Districts,  |
|                     | (`lru-cache`)                 |   495 Thanas, Postal Codes). TTL: 24 hours.  |
|                     |                               | • Courier Delivery Zone Matrices.            |
+---------------------+-------------------------------+----------------------------------------------+
| **L2 Distributed**  | Redis 7.x Cluster             | • Active Messenger Cart States (TTL: 24h).   |
|                     |                               | • Idempotency Keys (TTL: 10 mins).           |
|                     |                               | • Rate Limit Token Buckets.                  |
|                     |                               | • Product Catalog Cache (Invalidate on stock)|
+---------------------+-------------------------------+----------------------------------------------+
```

### 8.1 Cache Invalidation Protocol (Cache-Aside Pattern)
1. **Product Catalog Invalidation:** When a product variant is updated or stock is decremented via order placement or POS scan, the service layer emits `stock.adjusted`, triggering immediate key eviction in Redis: `DEL cache:catalog:{tenant_id}:{product_id}`.
2. **Cart Auto-Expiry:** Cart keys (`cart:{tenant_id}:{psid}`) operate on Redis sliding-window TTLs; every incoming message resets the 24-hour expiration window.
3. **Thundering Herd Protection:** For hot product queries during flash sales, the cache-aside wrapper uses a distributed Redis Mutex lock (`SET key lock NX EX 5`) so only 1 worker queries SQL Server while other concurrent requests wait 50ms and read from cache.

---

## 9. Logging, Telemetry & Observability Strategy

### 9.1 Structured JSON Logging Schema (Winston)
Every log line emitted to `stdout` is formatted as structured JSON:
```json
{
  "timestamp": "2026-11-10T22:05:12.184Z",
  "level": "info",
  "message": "Order successfully booked with Steadfast",
  "service": "fcommerce-backend",
  "correlationId": "corr_8f7b120c-99a1",
  "tenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
  "userId": "usr_998877",
  "context": {
    "orderId": "ord_1002",
    "consignmentId": "STEAD-77123",
    "courier": "STEADFAST",
    "durationMs": 342
  }
}
```

### 9.2 Sensitive Data Redaction Policy
* Customer phone numbers are masked in all standard logs: `+88017****1234`.
* Passwords, bearer tokens, MFS TrxIDs, and Meta App Secrets are automatically scrubbed via a Winston log sanitization filter before serialization.

### 9.3 Health & APM Metrics (Prometheus + Grafana)
* **`http_request_duration_seconds`**: Histogram tracking p50, p95, and p99 response times.
* **`bullmq_queue_waiting_jobs`**: Gauge monitoring queue backlog; triggers alert if $>500$ jobs wait for $>2\text{ minutes}$.
* **`mssql_active_pool_connections`**: Gauge tracking database connection utilization.

---

## 10. Deployment Architecture & Scalability Plan

```
                                  +-----------------------+
                                  |   Cloudflare / Nginx  |
                                  |    (Edge & SSL & WAF) |
                                  +-----------+-----------+
                                              |
                                              v
                                  +-----------------------+
                                  | Cloud Load Balancer   |
                                  +-----------+-----------+
                                              |
                     +------------------------+------------------------+
                     |                                                 |
                     v                                                 v
        +--------------------------+                      +--------------------------+
        |  WEB POD 1 (Express API) |                      |  WEB POD 2 (Express API) |
        |   `npm run start:web`    |                      |   `npm run start:web`    |
        +------------+-------------+                      +------------+-------------+
                     |                                                 |
                     +------------------------+------------------------+
                                              |
                                              v
                                  +-----------------------+
                                  |   Redis 7.x Cluster   |
                                  | (BullMQ & Cache Hub)  |
                                  +-----------+-----------+
                                              |
                     +------------------------+------------------------+
                     |                                                 |
                     v                                                 v
        +--------------------------+                      +--------------------------+
        | WORKER POD 1 (BullMQ)    |                      | WORKER POD 2 (BullMQ)    |
        |  `npm run start:worker`  |                      |  `npm run start:worker`  |
        +------------+-------------+                      +------------+-------------+
                     |                                                 |
                     +------------------------+------------------------+
                                              |
                                              v
                                  +-----------------------+
                                  |  Microsoft SQL Server |
                                  | (Managed Primary Node)|
                                  +-----------------------+
```

> [!NOTE]
> **Deployment Diagram Note:** The ASCII topology above shows the primary web/worker/DB routing path. Additionally, **Qdrant Vector DB** (Port 6333) and **BdPostalRegistry** data reside in the **Private Secure Data Subnet** alongside MSSQL (Port 1433) and Redis (Port 6379). AI RAG queries from Worker Pods connect to Qdrant over the private subnet — never exposed publicly.

### 10.1 Scalability Plan & Load Handling
1. **Stateless Web Tier Auto-Scaling:**
   * Express web pods are 100% stateless.
   * Auto-scaling rule: Scale horizontally from 2 to 10 pods when CPU utilization exceeds 70% or incoming HTTP requests exceed 1,500 req/sec per pod.
2. **Worker Pool Concurrency Tuning:**
   * Background workers run separate event loops.
   * Courier DLQ Worker concurrency is pinned to 5 concurrent jobs to avoid triggering carrier rate limits (HTTP 429).
   * Webhook processing workers run at 50 concurrent jobs to drain flash-sale spikes rapidly.
3. **Database Connection Pool Sizing:**
   * Formula:
     $$N_{\text{max}} = (\text{CPU Cores} \times 2) + \text{Disk Spindle Effective}$$
   * Each Express container configures `pool.max = 20`. Across 4 running containers, total active connections cap at 80, comfortably below SQL Server's recommended limits.
4. **Deadlock Recovery Mechanism:**
   * Database repository wrapper catches SQL Server Error `1205` (*Transaction was deadlocked*) and automatically retries the transaction up to 3 times with randomized exponential jitter (50–200ms).


---

## 11. Environment Variables Reference

All required environment variables — validated at startup via `Zod` in `src/config/env.ts`:

```
+-----------------------------------------------------------------------------------------------------+
|                                   ENVIRONMENT VARIABLE CATALOG                                      |
+------------------------+----------------------------+-----------------------------------------------+
| Variable Name          | Example Value              | Description                                   |
+------------------------+----------------------------+-----------------------------------------------+
| NODE_ENV               | production                 | Runtime environment flag                      |
| PORT                   | 5000                       | Express server port                           |
| FRONTEND_URL           | https://dashboard.app.com  | CORS allowed origin                           |
| DATABASE_URL           | Server=...;Database=...    | MSSQL connection string (mssql package)       |
| REDIS_URL              | redis://redis-cluster:6379 | Redis connection URI                          |
| QDRANT_URL             | http://qdrant:6333         | Qdrant vector store endpoint                  |
| JWT_ACCESS_SECRET      | 64-char hex                | JWT access token signing secret               |
| JWT_REFRESH_SECRET     | 64-char hex                | JWT refresh token signing secret              |
| META_APP_SECRET        | Meta App Dashboard         | HMAC-SHA256 webhook verification secret       |
| META_PAGE_ACCESS_TOKEN | Meta App Dashboard         | Graph API page-level access token             |
| MFS_HMAC_SECRET        | 32-char hex                | Shared secret with MFS Android app            |
| SMS_GATEWAY_API_KEY    | SSL Wireless / Greenweb    | Fallback SMS provider API key                 |
| STEADFAST_API_KEY      | Steadfast dashboard        | Steadfast courier REST API key                |
| PATHAO_CLIENT_ID       | Pathao dashboard           | Pathao courier OAuth client ID                |
| PATHAO_CLIENT_SECRET   | Pathao dashboard           | Pathao courier OAuth client secret            |
| REDX_API_TOKEN         | RedX dashboard             | RedX courier bearer token                     |
| BCRYPT_ROUNDS          | 12                         | bcrypt password hashing rounds                |
+------------------------+----------------------------+-----------------------------------------------+
```