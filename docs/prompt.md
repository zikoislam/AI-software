# Master Implementation Blueprint & Execution Prompt (`prompt.md`)

**Project Name:** Omnichannel F-Commerce SaaS & Operations Engine
**Document Version:** 1.1.0 (Audited & Corrected — 12 Issues Fixed)
**Target Environment:** Node.js (TypeScript) + Next.js 15 + Express.js + Microsoft SQL Server 2022 + Redis 7 + Qdrant
**Primary Reference Documents:**
* [PRD.md](file:///d:/AI%20Software/PRD.md) (v1.2.0 — Product Requirements)
* [Architecture.md](file:///d:/AI%20Software/Architecture.md) (v2.2.0 — System Architecture & DDL)
* [database.md](file:///d:/AI%20Software/database.md) (v3.0.0 — Database Specification & Drizzle ORM)
* [Database schema.md](file:///d:/AI%20Software/Database%20schema.md) (v2.0.0 — 14 Tables Schema & Indexes)
* [Api-spec.md](file:///d:/AI%20Software/Api-spec.md) (v1.1.0 — RESTful Endpoints & Error Protocols)

---

## Changelog

| Version | Date       | Changes |
|---------|------------|---------|
| 1.0.0   | 2026-11-11 | Initial master blueprint written |
| 1.1.0   | 2026-11-11 | Fixed 12 issues: corrected table names (BdPostalRegistry, TenantPageMappings, AuditLogs); removed wrong `drizzle-orm/node-postgres` reference; added missing `mfs.worker.ts` to workers directory; fixed section cross-references; added risk score formula caveat; clarified real-time polling strategy; fixed geo seeder counts; added missing checklist items |

---

## 1. Executive Implementation Strategy

This document is the **authoritative step-by-step master prompt and implementation manual** for developing the Omnichannel F-Commerce SaaS platform.

Development **MUST** proceed strictly through **14 sequential Phases** (Phase 0 → Phase 13). No phase may be started until the previous phase's acceptance criteria tests have passed.

### Core Engineering Non-Negotiables

1. **Relational Database Engine:** Microsoft SQL Server 2022 only. No MongoDB, PostgreSQL, or MySQL code is permitted anywhere in the codebase.
2. **Tenant Isolation:** Enforced on every transactional connection via:
   ```sql
   EXEC sp_set_session_context @key = N'TenantId', @value = @CurrentTenantId, @read_only = 1;
   ```
   Combined with SQL Server Row-Level Security (RLS) FILTER + BLOCK predicates on all 11 tenant-scoped tables.
3. **Pessimistic Inventory Locking:** Stock deductions during order checkout and POS sync MUST use `WITH (UPDLOCK, ROWLOCK)` within an explicit `BEGIN TRANSACTION` block.
4. **Resilient Deadlock Handling:** All transactional repository operations MUST be wrapped in `withDeadlockRetry<T>()` with randomized exponential jitter (see Api-spec.md §6.3).
5. **High-Throughput Webhook SLA:** Meta webhooks MUST acknowledge HTTP 200 OK within **200ms**, immediately deferring all processing to BullMQ Redis queues.
6. **Uniform API Response Envelope:** `{ success, data/error, meta: { correlationId, timestamp } }` on every endpoint. The `pagination` block is included only in collection list responses.
7. **ORM / Driver:** Drizzle ORM with the **`mssql` (Tedious)** adapter. The `drizzle-orm/node-postgres` adapter is **NOT** to be used — this project targets MSSQL only.

---

## 2. Master System Scaffolding & Directory Structure

```
d:/AI Software/
├── apps/
│   ├── api/                              # Backend Monolith (Express.js + TypeScript)
│   │   ├── src/
│   │   │   ├── core/                     # Cross-cutting concerns
│   │   │   │   ├── config/               # Zod-validated environment parsing (env.ts)
│   │   │   │   ├── errors/               # AppError taxonomy (app.error.ts + subclasses)
│   │   │   │   ├── middlewares/          # Auth, TenantContext, CorrelationId, Error handler
│   │   │   │   └── utils/                # Winston logger, crypto helpers, withDeadlockRetry
│   │   │   ├── database/                 # Data access layer
│   │   │   │   ├── migrations/           # SQL migration files (.sql)
│   │   │   │   ├── schema/               # 14 Drizzle ORM table schema files
│   │   │   │   ├── connection.ts         # Tedious connection pool + withTenantContext wrapper
│   │   │   │   └── seeders/              # bd-postal-registry.sql, tenant.seeder.ts
│   │   │   ├── modules/                  # Domain feature modules (Controller → Service → Repository)
│   │   │   │   ├── auth/                 # JWT login, refresh rotation, logout, /me
│   │   │   │   ├── catalog/              # Products CRUD, SKU variants
│   │   │   │   ├── inventory/            # Atomic stock adjustment (UPDLOCK)
│   │   │   │   ├── webhooks/             # Meta, MFS SMS, courier webhook handlers + normalizers
│   │   │   │   ├── orders/               # Order state machine, checkout, CSR call log
│   │   │   │   ├── logistics/            # Steadfast/Pathao/RedX adapters, thermal labels, manifest
│   │   │   │   ├── payments/             # bKash/Nagad SMS parsers, TrxID auto-matcher
│   │   │   │   ├── risk/                 # Fraud risk scoring, blacklist, OTP dispatch & verify
│   │   │   │   ├── pos/                  # Counter terminal sync & POS API key management
│   │   │   │   ├── geo/                  # BdPostalRegistry lookup + delivery zone mapper
│   │   │   │   └── reports/              # Executive KPI & courier remittance audit
│   │   │   ├── workers/                  # BullMQ background queue consumers
│   │   │   │   ├── webhook.worker.ts     # Processes bull:queue:webhook-ingestion (NLP + order creation)
│   │   │   │   ├── mfs.worker.ts         # Processes bull:queue:mfs-reconciliation (TrxID matching)
│   │   │   │   ├── courier.worker.ts     # Processes bull:queue:courier-retry (DLQ exponential backoff)
│   │   │   │   └── qdrant.worker.ts      # Processes bull:queue:qdrant-sync (product vector embeddings)
│   │   │   ├── app.ts                    # Express bootstrap, middleware registration, route mounting
│   │   │   └── server.ts                 # HTTP listener & graceful shutdown handler
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   └── web/                              # Frontend Dashboard (Next.js 15 App Router)
│       ├── src/
│       │   ├── app/                      # Next.js App Router pages
│       │   │   ├── (auth)/login/         # Staff login screen
│       │   │   └── (dashboard)/          # Authenticated layout wrapper
│       │   │       ├── orders/           # Order DataGrid, status workflow, CSR calls, OTP
│       │   │       ├── inventory/        # SKU catalog & stock override modal
│       │   │       ├── couriers/         # Dispatch, 4x6 thermal print preview, manifest
│       │   │       ├── mfs/              # bKash/Nagad reconciliation grid & manual match
│       │   │       └── analytics/        # Executive KPI overview & remittance audit table
│       │   ├── components/               # Shared UI components (Shadcn/UI + Tailwind CSS)
│       │   ├── hooks/                    # TanStack Query data hooks & session context
│       │   └── lib/                      # API client (axios + interceptors), thermal PDF formatter
│       ├── Dockerfile
│       └── package.json
│
├── docker-compose.yml                    # Local dev: MSSQL 2022, Redis 7, Qdrant
├── docker-compose.prod.yml               # Production stack with health checks & resource limits
└── README.md
```

---

## 3. Step-by-Step Feature Implementation Roadmap

```mermaid
flowchart TD
    P0["Phase 0: Environment & Monorepo Setup"] --> P1["Phase 1: MSSQL DDL, Drizzle Schemas & RLS"]
    P1 --> P2["Phase 2: Core Middlewares, Auth & RBAC"]
    P2 --> P3["Phase 3: Catalog, SKU Variants & Atomic Stock"]
    P2 --> P4["Phase 4: Webhook Ingestion Gateway & BullMQ"]
    P4 --> P5["Phase 5: NLP Phone & Address Normalization"]
    P5 --> P6["Phase 6: Fraud Risk Scoring & OTP Verification"]
    P3 & P6 --> P7["Phase 7: Master Order Engine & Atomic Checkout"]
    P7 --> P8["Phase 8: Courier Gateway, DLQ & Thermal Labels"]
    P7 --> P9["Phase 9: MFS Reconciliation Engine"]
    P7 --> P10["Phase 10: POS Terminal Sync & Offline Buffer"]
    P7 & P8 --> P11["Phase 11: Analytics, KPIs & Remittance Audit"]
    P2 & P7 & P8 & P9 & P10 & P11 --> P12["Phase 12: Next.js 15 Merchant Dashboard"]
    P12 --> P13["Phase 13: E2E Testing & Production Hardening"]
```

---

### Phase 0: Environment Setup, Docker Scaffolding & Shared Infrastructure

#### 🎯 Goal
Stand up local containerized dependencies (MSSQL 2022, Redis 7, Qdrant), configure the TypeScript monorepo workspace, and validate end-to-end service connectivity.

#### 📋 Tasks
1. Create monorepo root with `apps/api` and `apps/web` workspace packages.
2. Create `docker-compose.yml` defining:
   - `mssql`: `mcr.microsoft.com/mssql/server:2022-latest` on port `1433`, env vars `ACCEPT_EULA=Y`, `SA_PASSWORD`.
   - `redis`: `redis:7-alpine` with `appendonly yes` persistence volume on port `6379`.
   - `qdrant`: `qdrant/qdrant:latest` on ports `6333` (REST) and `6334` (gRPC).
3. Configure environment validation in `src/core/config/env.ts` using **Zod** to parse and enforce all required secrets:
   - `DATABASE_URL`, `DATABASE_NAME`, `DATABASE_SA_PASSWORD`
   - `REDIS_URL`, `QDRANT_URL`
   - `JWT_SECRET`, `JWT_REFRESH_SECRET`
   - `META_APP_SECRET`, `META_VERIFY_TOKEN`
   - `NODE_ENV` (enum: `development` | `production` | `test`)
4. Configure Winston logger (`src/core/utils/logger.ts`) with structured JSON output including `correlationId`, `tenantId`, `service`, `level`, `timestamp`.
5. Configure CORS in `src/app.ts` with `credentials: true` for HttpOnly cookie refresh token support.
6. Configure `express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } })` **BEFORE** all route registration (required for Meta HMAC-SHA256 verification).

#### 🤖 Agent Prompt (Phase 0)
```text
Execute Phase 0: Setup project scaffolding and infrastructure.
1. Create docker-compose.yml for MSSQL 2022, Redis 7, and Qdrant with correct environment variables.
2. Initialize apps/api as a TypeScript project with tsconfig.json and install all dependencies:
   express, mssql, drizzle-orm, drizzle-orm/sql-server-core (Tedious adapter),
   ioredis, bullmq, zod, winston, cors, bcrypt, jsonwebtoken, pdfkit, node-fetch.
3. Install dev dependencies: typescript, ts-node, nodemon, @types/express, @types/node, jest, supertest.
4. Create src/core/config/env.ts validating all required environment variables using Zod.
5. Create src/app.ts with CORS, rawBody capture, and json() middleware in correct order.
6. Run docker compose up -d and confirm all 3 services pass health checks.
```

#### ✅ Acceptance Criteria
- `docker compose up -d` boots MSSQL 2022, Redis 7, and Qdrant — all healthy.
- `npm run dev` in `apps/api` completes env validation, connects to MSSQL on port 1433, and logs `Server listening on :5000` without errors.

---

### Phase 1: Database Foundation — 14 Tables, Drizzle ORM & SQL Server RLS

#### 🎯 Goal
Create the complete MSSQL 2022 schema (14 tables), configure Drizzle ORM with the Tedious adapter, implement the `withTenantContext` connection wrapper, deploy Row-Level Security predicates, and seed Bangladesh postal data.

#### 📋 Tables to Create (exact names per Architecture.md §7.1 & Database schema.md)

| # | Table Name | Type | RLS Applied |
|---|---|---|---|
| 1 | `Tenants` | Tenant registry | ❌ Global |
| 2 | `Users` | Staff authentication | ✅ |
| 3 | `TenantPageMappings` | FB Page / WA number → Tenant map | ✅ |
| 4 | `Products` | Master product catalog | ✅ |
| 5 | `ProductVariants` | SKU variants with atomic stock | ✅ |
| 6 | `Orders` | Sales order master table | ✅ |
| 7 | `OrderItems` | Order line items (FK → Orders, Variants) | ✅ |
| 8 | `CourierConsignments` | Logistics bookings & COD tracking | ✅ |
| 9 | `MfsTransactions` | bKash/Nagad payment events | ✅ |
| 10 | `CustomerRiskProfiles` | Fraud risk + communal blacklist | ✅ |
| 11 | `PosApiKeys` | POS terminal scoped API key registry | ✅ |
| 12 | `OtpVerifications` | IVR/WhatsApp OTP session table | ✅ |
| 13 | `BdPostalRegistry` | Bangladesh Districts, Thanas, PostCodes | ❌ Global |
| 14 | `AuditLogs` | Immutable operation trail | ❌ Global |

#### 📋 Tasks
1. Create Drizzle ORM schema files in `src/database/schema/` — one file per table, using the **`mssql` (Tedious) adapter** (`import { sqliteTable } from 'drizzle-orm/sqlite-core'` is NOT correct — use `import { mssqlTable } from 'drizzle-orm/mssql-core'` or the equivalent Tedious integration from `database.md`).
2. Write SQL migration script `src/database/migrations/001_initial_schema.sql` covering all 14 tables with their exact column names, types, constraints, and indexes as defined in `Database schema.md` §2 and `Architecture.md` §7.1.
3. Implement `src/database/connection.ts`:
   - Tedious connection pool using `mssql` package.
   - Export `withTenantContext<T>(tenantId: string, callback: (request) => Promise<T>)` that injects:
     ```sql
     EXEC sp_set_session_context @key = N'TenantId', @value = @CurrentTenantId, @read_only = 1;
     ```
   - Export `withDeadlockRetry<T>()` from `src/core/utils/deadlock-retry.ts` with exponential backoff + random jitter.
4. Write SQL migration `src/database/migrations/002_rls_policies.sql` applying the security schema and RLS policy exactly as in `Architecture.md` §7.1:
   ```sql
   CREATE SCHEMA Security;
   CREATE FUNCTION Security.fn_TenantFilter(@TenantId UNIQUEIDENTIFIER)
   RETURNS TABLE WITH SCHEMABINDING AS
   RETURN SELECT 1 AS FilterResult
   WHERE @TenantId = CAST(SESSION_CONTEXT(N'TenantId') AS UNIQUEIDENTIFIER);

   CREATE SECURITY POLICY Security.TenantIsolationPolicy
       ADD FILTER PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Products,
       ADD BLOCK PREDICATE Security.fn_TenantFilter(TenantId) ON dbo.Products AFTER INSERT,
       -- ... (all 11 tenant-scoped tables as per Architecture.md §7.1)
       WITH (STATE = ON);
   ```
5. Create seeder `src/database/seeders/bd-postal-registry.sql` populating the `BdPostalRegistry` table with **all 495 Thanas** across 64 Bangladesh Districts with correct `Division` and `DeliveryZone` tags (`INSIDE_DHAKA` / `OUTSIDE_DHAKA`).
6. Create `src/database/seeders/tenant.seeder.ts` for creating a default dev tenant and owner user for local testing.

#### 🤖 Agent Prompt (Phase 1)
```text
Execute Phase 1: Implement the complete database tier.
1. Reference Database schema.md §2 and Architecture.md §7.1 DDL.
   Create Drizzle ORM schema files in src/database/schema/ for all 14 tables
   using the mssql/Tedious adapter. Table names MUST be: Tenants, Users,
   TenantPageMappings, Products, ProductVariants, Orders, OrderItems,
   CourierConsignments, MfsTransactions, CustomerRiskProfiles, PosApiKeys,
   OtpVerifications, BdPostalRegistry, AuditLogs.
2. Write SQL migrations: 001_initial_schema.sql (DDL) and 002_rls_policies.sql (RLS).
3. Implement src/database/connection.ts with Tedious pool, withTenantContext(), and withDeadlockRetry().
4. Run bd-postal-registry.sql seed (495 thanas) and tenant.seeder.ts for dev tenant.
```

#### ✅ Acceptance Criteria
- All 14 tables exist in the MSSQL 2022 database with correct PKs, FKs, and indexes.
- `BdPostalRegistry` contains 495+ Thana records across 64 Districts.
- **RLS isolation test:** Query `Orders` table with `SESSION_CONTEXT TenantId = A` → returns 0 rows when only Tenant B has orders. Zero cross-tenant data leakage confirmed.

---

### Phase 2: Core Middleware Pipeline, Authentication & RBAC

#### 🎯 Goal
Build the Express request lifecycle pipeline, JWT authentication with HttpOnly cookie refresh token rotation, Redis-backed token blacklisting, and role-based access control guards.

#### 📋 Tasks
1. Implement `src/core/middlewares/correlation.middleware.ts`:
   - Reads `x-correlation-id` from request header, or generates `corr_${Date.now()}_${random}`.
   - Attaches to `req.correlationId` and echoes back in every response header.
2. Implement `src/core/errors/app.error.ts` — abstract base class `AppError` with `httpStatusCode`, `code`, `message`, `details[]` and all 9 subclasses:
   - `ValidationError (400)`, `AuthenticationError (401)`, `ForbiddenError (403)`, `NotFoundError (404)`, `ConflictError (409)`, `ConcurrencyStockError (409)`, `RateLimitError (429)`, `UpstreamCourierError (502)`, `InternalServerError (500)`.
3. Implement `src/core/middlewares/error.middleware.ts` — `globalErrorHandler` catching in this order:
   - ZodError → 400 `VALIDATION_FAILED`
   - AppError subclasses (catches `ConcurrencyStockError` BEFORE raw MSSQL check) → `err.httpStatusCode`
   - Raw MSSQL deadlock `err.number === 1205` → 409 `CONCURRENCY_CONFLICT_RETRY`
   - Fallback → 500 `INTERNAL_SERVER_ERROR` (masks stack trace in production)
4. Implement `src/modules/auth/` with the following endpoints:
   - `POST /api/v1/auth/login` — bcrypt verify, issue 15-min JWT, set 7-day HttpOnly `refreshToken` cookie.
   - `POST /api/v1/auth/refresh` — validate refresh token from Redis allowlist, rotate token, issue new JWT.
   - `POST /api/v1/auth/logout` — add JWT to Redis denylist (`auth:denylist:{jti}`), clear cookie.
   - `GET /api/v1/auth/me` — decode JWT, return user profile from `Users` table.
5. Implement RBAC middleware `requireRole(...roles: Role[])` — verifies `req.user.role` is in the allowed list; throws `ForbiddenError` if not.
6. Implement TenantContext middleware — extracts `tenantId` from verified JWT payload, attaches to `req.tenantId`, validates tenant `IsActive = 1`.

#### 🤖 Agent Prompt (Phase 2)
```text
Execute Phase 2: Implement core middleware, AppError taxonomy, and auth system.
1. Reference Api-spec.md §1.2, §3.1, and §6. Build globalErrorHandler middleware with
   correct catch order: ZodError → AppError (all subclasses) → MSSQL 1205 → Generic 500.
2. Implement JWT auth endpoints in src/modules/auth/: login with bcrypt, refresh token
   rotation stored in Redis (allowlist pattern), logout with Redis denylist, /me profile.
3. Implement requireRole() RBAC guard middleware.
4. Implement TenantContext middleware that validates IsActive and injects req.tenantId.
```

#### ✅ Acceptance Criteria
- Login returns 15-min JWT access token + sets HttpOnly cookie.
- Refresh endpoint rotates token and invalidates old refresh token in Redis.
- Expired JWT on protected route → `401 UNAUTHORIZED`.
- Route guarded with `requireRole('ADMIN', 'OWNER')` accessed with `STAFF` JWT → `403 FORBIDDEN_ROLE`.
- Tenant with `IsActive = 0` → `403 TENANT_SUSPENDED`.

---

### Phase 3: Product Catalog & Atomic Inventory Engine

#### 🎯 Goal
Implement tenant catalog management, SKU variant architecture, and pessimistic inventory locking to prevent overselling under concurrent load.

#### 📋 Tasks
1. Implement endpoints in `src/modules/catalog/`:
   - `GET /api/v1/products` — paginated listing with variants and live stock (Redis cache-aside).
   - `POST /api/v1/products` — create master product (`ADMIN+`).
   - `GET /api/v1/products/:id` — single product with all variants.
   - `PUT /api/v1/products/:id` — update metadata (`ADMIN+`).
   - `POST /api/v1/products/:id/variants` — add SKU variant (`ADMIN+`).
2. Implement `PATCH /api/v1/products/variants/:id/stock` in `src/modules/inventory/`:
   - Wraps in `withTenantContext` + `withDeadlockRetry`.
   - Acquires `WITH (UPDLOCK, ROWLOCK)` on the variant row.
   - Supports `adjustmentType`: `RESTOCK` | `OVERRIDE` | `DAMAGE_WRITEOFF`.
   - Writes to `AuditLogs` on every adjustment.
3. Redis cache-aside pattern:
   - On `GET /products`: check `cache:catalog:{tenantId}:{productId}` → serve from Redis or SQL.
   - On stock change: `DEL cache:catalog:{tenantId}:{productId}`.
4. On product create/update: enqueue Qdrant embedding sync job to `bull:queue:qdrant-sync`.

#### 🤖 Agent Prompt (Phase 3)
```text
Execute Phase 3: Build product catalog and atomic inventory module.
1. Reference Api-spec.md §3.4 and Database schema.md §2.4 & §2.5.
2. Implement catalog CRUD in src/modules/catalog/ with Zod validation on all request bodies.
3. Implement PATCH /products/variants/:id/stock in src/modules/inventory/ using
   WITH (UPDLOCK, ROWLOCK) inside a BEGIN TRANSACTION + withTenantContext wrapper.
4. Apply Redis cache-aside invalidation on every stock write.
5. Enqueue qdrant-sync job on product create/update.
```

#### ✅ Acceptance Criteria
- Creating a product and variant reflects immediately in `GET /products` listing.
- **Concurrency test:** 10 simultaneous `PATCH /stock` deduction requests on a variant with `StockQuantity = 1` → exactly 1 succeeds (200 OK), 9 fail with `409 CONCURRENCY_STOCK_DEPLETED`.

---

### Phase 4: High-Throughput Webhook Ingestion Gateway

#### 🎯 Goal
Ingest Meta Messenger and WhatsApp webhooks under 200ms with zero payload drops, using HMAC-SHA256 signature verification and BullMQ Redis queuing.

#### 📋 Tasks
1. Implement Meta Webhook handshake:
   - `GET /api/v1/webhooks/meta` — validates `hub.mode === 'subscribe'`, `hub.verify_token`, returns raw `hub.challenge` as plaintext.
2. Implement Meta Webhook ingestion:
   - `POST /api/v1/webhooks/meta`:
     - Validates `x-hub-signature-256` HMAC using `req.rawBody` and `META_APP_SECRET`.
     - Deduplicates event IDs using Redis SETNX: `meta:event:{mid}` (TTL: 24h).
     - Pushes raw payload to BullMQ queue `bull:queue:webhook-ingestion`.
     - Returns `{ status: "EVENT_RECEIVED", queued: true }` — target **< 50ms**.
3. Implement MFS SMS Android listener webhook:
   - `POST /api/v1/webhooks/mfs/sms`:
     - Validates `x-mfs-signature` HMAC-SHA256.
     - Validates `x-device-id` matches format `dev_{device_name}`.
     - Pushes to `bull:queue:mfs-reconciliation`.
4. Implement Courier status update webhook:
   - `POST /api/v1/webhooks/courier/:provider`:
     - Per-provider auth: Steadfast (`x-courier-token`), Pathao (`x-pathao-signature` HMAC), RedX (`x-redx-token`).
     - Updates `CourierConsignments.Status` and propagates to linked `Orders.Status`.

#### 🤖 Agent Prompt (Phase 4)
```text
Execute Phase 4: Build high-throughput webhook ingestion gateway.
1. Reference Api-spec.md §3.2 and Architecture.md §2.0.
2. Implement HMAC-SHA256 validation middleware using req.rawBody buffer (must be captured
   in app.ts BEFORE express.json() parses it).
3. Build GET and POST /api/v1/webhooks/meta with <50ms response target.
4. Implement Redis deduplication for Meta event IDs (SETNX + 24h TTL).
5. Implement POST /api/v1/webhooks/mfs/sms with device HMAC and x-device-id validation.
6. Implement POST /api/v1/webhooks/courier/:provider with per-provider auth table.
```

#### ✅ Acceptance Criteria
- Meta handshake `GET` returns HTTP 200 with raw `hub.challenge` string.
- Valid inbound Meta webhook responds in **< 50ms** and BullMQ job appears in Redis.
- Invalid HMAC signature returns `401 UNAUTHORIZED` immediately.
- Duplicate Meta event IDs are silently ignored (Redis SETNX returns 0).

---

### Phase 5: Regional NLP Data Normalization & Address Sanitization Pipeline

#### 🎯 Goal
Build the BullMQ worker that processes queued webhook payloads, normalizing Bangla/Banglish/English phone numbers to E.164 and parsing unstructured addresses against the `BdPostalRegistry` table.

#### 📋 Tasks
1. Build `src/workers/webhook.worker.ts` consuming queue `bull:queue:webhook-ingestion`.
2. Implement Phone Normalizer (`src/modules/webhooks/normalizers/phone.normalizer.ts`):
   - Converts Bengali digit characters (`০১২৩৪৫৬৭৮৯`) to ASCII digits (`0-9`).
   - Strips spaces, dashes, parentheses.
   - Normalizes all Bangladeshi mobile variants to E.164: `+8801[3-9]\d{8}`.
   - Throws `ValidationError` with code `INVALID_PHONE_FORMAT` if number is unrecoverable.
3. Implement Address Sanitizer (`src/modules/webhooks/normalizers/address.normalizer.ts`):
   - Loads `BdPostalRegistry` data into **L1 in-process `lru-cache`** (TTL: 24 hours) on first request.
   - Falls back to Redis L2 cache (`geo:registry`) if L1 is cold.
   - Fuzzy-matches District and Thana names from conversational text.
   - Returns: `{ district, thana, deliveryZone: 'INSIDE_DHAKA' | 'OUTSIDE_DHAKA', landmark }`.
4. Implement `GET /api/v1/geo/lookup` endpoint (in `src/modules/geo/`):
   - Query params: `q` (search string), `type` (`district` | `thana` | `all`), `districtId`.
   - Queries `BdPostalRegistry` table (via Redis L2 cache).
   - Used by the frontend address autocomplete field in order creation.

#### 🤖 Agent Prompt (Phase 5)
```text
Execute Phase 5: Build regional data normalization pipeline.
1. Reference PRD.md §3.2 and Architecture.md §8 (Two-Tier Caching).
2. Implement phone normalizer handling Bangla Unicode digits, all Bangladeshi mobile
   format variants, and E.164 normalization in src/modules/webhooks/normalizers/.
3. Implement address parser querying BdPostalRegistry (NOT GeoDistricts/GeoThanas —
   the single combined table is BdPostalRegistry as per Architecture.md §7.1).
4. Use lru-cache for L1 in-process caching and Redis for L2 distributed caching.
5. Build GET /api/v1/geo/lookup with Redis-backed BdPostalRegistry search.
6. Connect normalizers inside the BullMQ webhook.worker.ts consumer.
```

#### ✅ Acceptance Criteria
- Input `"০১৭১৯৮৭৬৫৪৩"` normalizes to `"+8801719876543"`.
- Input `"House 14, Road 7, Sector 3, Uttara, Dhaka"` → `{ district: "Dhaka", thana: "Uttara", deliveryZone: "INSIDE_DHAKA" }`.
- `GET /geo/lookup?q=uttara` returns matching district and thana records from cache.

---

### Phase 6: Customer Fraud Risk Engine & OTP Verification System

#### 🎯 Goal
Calculate dynamic COD fraud risk scores (0–100), enforce communal blacklists, and implement automated OTP / IVR verification for medium and high-risk orders.

#### 📋 Tasks
1. Implement Customer Risk Evaluator (`src/modules/risk/risk-score.service.ts`):
   - Query `CustomerRiskProfiles` for the customer's phone.
   - Calculate risk score using the following **suggested algorithm** (adjust weights based on business data):
     ```
     RiskScore = min(100, max(0,
       (rtoCount × 30) + (cancelledOrders × 15) - (successfulDeliveries × 5)
     ))
     ```
     > ⚠️ **Note:** PRD §3.3 specifies a 0–100 risk index based on historical delivery success, cancellations, and blacklists — but does not specify exact formula weights. The formula above is a recommended starting point; refine multipliers with real merchant data after MVP launch.
   - Check `IsGlobalBlacklisted` flag and `BlacklistReason` in `CustomerRiskProfiles`.
   - Return `riskTier`: `LOW_RISK` (0–30) → `ALLOW_AUTO_DISPATCH`, `MEDIUM_RISK` (31–60) → `REQUIRE_OTP_VERIFICATION`, `HIGH_RISK` (61–100) → `REQUIRE_MANUAL_CALL` or `BLOCK_ORDER`.
2. Implement endpoints:
   - `GET /api/v1/customers/risk/:phone` — instant risk lookup (all roles).
   - `POST /api/v1/customers/blacklist` — set `IsGlobalBlacklisted = 1` on `CustomerRiskProfiles` (`ADMIN+`).
3. Implement OTP Verification subsystem:
   - `POST /api/v1/orders/:id/dispatch-otp`:
     - Generate cryptographically random 6-digit OTP.
     - SHA-256 hash and store in `OtpVerifications` table (SQL Server) with `ExpiresAt = NOW + 5min`.
     - Also cache `otp:order:{orderId}` in Redis (TTL 5 min) for fast lookup.
     - Dispatch OTP via WhatsApp template message or IVR.
   - `POST /api/v1/orders/:id/verify-otp`:
     - SHA-256 hash submitted `otpCode`, compare against `OtpVerifications.OtpCodeHash`.
     - Increment `Attempts` counter; throw `RateLimitError` after 3 failed attempts.
     - On success: set `OtpVerifications.Status = 'VERIFIED'` and advance order to `CONFIRMED`.

#### 🤖 Agent Prompt (Phase 6)
```text
Execute Phase 6: Build customer fraud risk engine and OTP verification system.
1. Reference PRD.md §3.3 and Api-spec.md §3.5.6, §3.5.7, §3.8, §3.9.
2. Implement dynamic risk scoring in src/modules/risk/ querying CustomerRiskProfiles table.
3. Use the suggested scoring formula but make weights configurable via environment variables.
4. Implement OTP generation (crypto.randomInt), SHA-256 hashing, SQL Server OtpVerifications
   table storage, Redis TTL cache, and verification endpoint with attempt counter.
```

#### ✅ Acceptance Criteria
- Customer with `RtoCount = 2` returns `HIGH_RISK` score and `REQUIRE_MANUAL_CALL` action.
- `IsGlobalBlacklisted = 1` returns `BLOCK_ORDER` regardless of score.
- Correct OTP within 5 min → `VERIFIED`, order status → `CONFIRMED`.
- 4th failed attempt → `429 RATE_LIMIT_EXCEEDED`.

---

### Phase 7: Master Order Lifecycle & Transactional Atomic Checkout

#### 🎯 Goal
Implement ACID-compliant order creation with pessimistic stock reservation, delivery fee calculation from geo zone, fraud risk integration, and the complete order state machine.

#### 📋 Tasks
1. Implement Order State Machine in `src/modules/orders/order-state-machine.ts`:
   - Allowed transitions (any other transition throws `409 INVALID_TRANSITION`):
     - `PENDING` → `CONFIRMED` | `CANCELLED`
     - `CONFIRMED` → `DISPATCHED` | `CANCELLED`
     - `DISPATCHED` → `DELIVERED` | `RTO_INITIATED`
     - `RTO_INITIATED` → `RTO_RETURNED`
2. Implement `POST /api/v1/orders` — Atomic Order Creation (`OPERATIONS`, `ADMIN`, `OWNER` only — **STAFF is explicitly forbidden**):
   - Open explicit SQL Server transaction + inject `SESSION_CONTEXT`.
   - For each `items[]`: acquire `WITH (UPDLOCK, ROWLOCK)` on `ProductVariants`.
   - Validate `StockQuantity >= requestedQuantity`; throw `ConcurrencyStockError` if not.
   - Deduct stock from `ProductVariants.StockQuantity`.
   - Determine delivery fee: query `BdPostalRegistry` by `district` for `DeliveryZone`. Apply tenant delivery fee schedule (`INSIDE_DHAKA` = 70 BDT, `OUTSIDE_DHAKA` = 130 BDT by default).
   - Evaluate customer fraud risk score; if `MEDIUM_RISK` or `HIGH_RISK`, set `Orders.VerificationType`.
   - Insert `Orders` record and all `OrderItems` records.
   - Write to `AuditLogs` on creation.
   - Commit transaction; invalidate Redis catalog cache.
3. Implement Order Management Endpoints:
   - `GET /api/v1/orders` — paginated grid with filtering (all roles).
   - `GET /api/v1/orders/:id` — full order with line items, consignment, and MFS records (all roles).
   - `PATCH /api/v1/orders/:id/status` — state machine transition (`OPERATIONS`, `ADMIN`, `OWNER`).
   - `POST /api/v1/orders/:id/verify-call` — log CSR manual call outcome to `AuditLogs` (`OPERATIONS`, `ADMIN`).

#### 🤖 Agent Prompt (Phase 7)
```text
Execute Phase 7: Build master order lifecycle and atomic checkout.
1. Reference Api-spec.md §3.5 and Database schema.md §2.6, §2.7.
2. Implement POST /api/v1/orders with:
   - Explicit SQL Server transaction + sp_set_session_context.
   - WITH (UPDLOCK, ROWLOCK) on ProductVariants for each item.
   - Delivery fee from BdPostalRegistry.DeliveryZone.
   - Fraud risk score check from CustomerRiskProfiles.
   - STAFF role MUST be blocked (403 FORBIDDEN_ROLE).
3. Implement PATCH /orders/:id/status enforcing the state machine.
4. Write to AuditLogs on every order status change and CSR call log.
```

#### ✅ Acceptance Criteria
- Creating an order atomically deducts `StockQuantity` from `ProductVariants`.
- 10 concurrent `POST /orders` for the same 1-unit SKU → exactly 1 succeeds, 9 → `409 CONCURRENCY_STOCK_DEPLETED`.
- `POST /orders` with STAFF JWT → `403 FORBIDDEN_ROLE`.
- `PATCH /orders/:id/status` with `PENDING → DELIVERED` (skipping states) → `409 INVALID_TRANSITION`.

---

### Phase 8: Courier Gateway (Steadfast, Pathao, RedX), DLQ Retry & Thermal Labels

#### 🎯 Goal
Automate consignment booking across local courier partners with a resilient Dead-Letter Queue retry mechanism, generate 4x6 inch thermal shipping labels as PDF streams, and produce daily dispatch manifests.

#### 📋 Tasks
1. Build Unified Courier Adapter interface (`src/modules/logistics/couriers/`):
   - `src/modules/logistics/couriers/steadfast.adapter.ts`
   - `src/modules/logistics/couriers/pathao.adapter.ts`
   - `src/modules/logistics/couriers/redx.adapter.ts`
   - Each adapter implements: `bookConsignment(order, options)`, `getTracking(consignmentId)`.
2. Implement Dispatch Endpoint `POST /api/v1/couriers/dispatch`:
   - Calls selected courier adapter.
   - If courier API times out or returns 5xx: throw `UpstreamCourierError`, push job to `bull:queue:courier-retry` with `attempts: 5`, exponential backoff (`1min → 5min → 15min → 1hr → 2hr`).
   - On success: insert `CourierConsignments` record and advance `Orders.Status` to `DISPATCHED`.
3. Build `src/workers/courier.worker.ts` consuming `bull:queue:courier-retry` with retry logic.
4. Implement Thermal Label Generator `POST /api/v1/logistics/labels/bulk`:
   - Uses `pdfkit` to generate a multi-page PDF with **4-inch × 6-inch** (100mm × 150mm) page size.
   - Each label includes: Code-128 barcode of consignment ID, merchant name & address, recipient name/phone/address, COD amount in BDT.
   - Streams `Content-Type: application/pdf` directly to response.
5. Implement `GET /api/v1/logistics/manifest`:
   - Accepts `date` (required), `courier` (optional), `format` (JSON | PDF).
   - Groups dispatched consignments by courier for end-of-day handover sheet.

#### 🤖 Agent Prompt (Phase 8)
```text
Execute Phase 8: Build logistics courier gateway and thermal label system.
1. Reference Api-spec.md §3.6 and PRD.md §3.6 for courier adapter requirements.
2. Implement courier adapters for Steadfast, Pathao, and RedX in src/modules/logistics/couriers/.
3. Build POST /couriers/dispatch with UpstreamCourierError → BullMQ DLQ retry (5 attempts,
   exponential backoff: 1min → 5min → 15min → 1hr → 2hr).
4. Build src/workers/courier.worker.ts to process the retry queue.
5. Implement 4x6 thermal label PDF generator using pdfkit (100mm × 150mm page size).
6. Implement GET /logistics/manifest returning daily handover summary grouped by courier.
```

#### ✅ Acceptance Criteria
- `POST /couriers/dispatch` with valid order returns consignment ID and tracking URL.
- Simulated courier API timeout: request returns `502 COURIER_GATEWAY_TIMEOUT` and BullMQ job appears in retry queue.
- Bulk label PDF streams correctly with `Content-Type: application/pdf` and renders at 4×6 inch dimensions.

---

### Phase 9: MFS Payment Reconciliation Engine (bKash & Nagad)

#### 🎯 Goal
Automatically parse incoming bKash and Nagad SMS notifications, extract Transaction IDs (TrxID) and amounts, and autonomously match them to pending orders. Provide manual fallback for unmatched transactions.

#### 📋 Tasks
1. Build `src/workers/mfs.worker.ts` consuming `bull:queue:mfs-reconciliation`.
2. Implement Regex SMS Parsers (`src/modules/payments/parsers/`):
   - `bkash.parser.ts`: Extract `trxId`, `amount`, `senderPhone`, `reference`, `timestamp` from bKash SMS format.
   - `nagad.parser.ts`: Same for Nagad SMS format.
   - Both insert parsed record into `MfsTransactions` with `Status = 'UNMATCHED'`.
3. Implement Autonomous TrxID Matcher in `mfs.worker.ts`:
   - Query `Orders` WHERE `CustomerPhone = senderPhone` AND `AdvancePaid = amount` AND `Status = 'PENDING'`.
   - If single match found: update `MfsTransactions.OrderId`, set `Status = 'CONFIRMED'`, advance `Orders.Status = 'CONFIRMED'`.
   - If ambiguous (multiple orders match): leave `Status = 'UNMATCHED'` for manual resolution.
4. Implement Manual Match Endpoints:
   - `GET /api/v1/mfs/transactions` — paginated list with status filters.
   - `POST /api/v1/mfs/match` — manually bind `MfsTransactionId` to `OrderId`.

#### 🤖 Agent Prompt (Phase 9)
```text
Execute Phase 9: Build MFS payment reconciliation engine.
1. Reference PRD.md §3.4 and Api-spec.md §3.7.
2. Implement bKash and Nagad SMS regex parsers in src/modules/payments/parsers/.
3. Build src/workers/mfs.worker.ts consuming bull:queue:mfs-reconciliation.
4. Implement autonomous TrxID matcher querying Orders by phone + amount.
5. Implement GET /mfs/transactions and POST /mfs/match endpoints.
```

#### ✅ Acceptance Criteria
- Raw bKash SMS `"You have received Tk 150.00 from 01719876543 ... TrxID BLA99228811"` → TrxID `BLA99228811`, amount `150.00` correctly extracted.
- Pending order with matching `CustomerPhone` and `AdvancePaid = 150.00` auto-transitions to `CONFIRMED`.
- Ambiguous match (2 orders with same phone+amount) → transaction stays `UNMATCHED` for manual resolution.

---

### Phase 10: Omnichannel POS Terminal Synchronization & Offline Buffer

#### 🎯 Goal
Synchronize physical retail counter sales with MSSQL inventory in real-time, handle offline buffering with idempotency protection, and manage scoped POS API key lifecycle.

#### 📋 Tasks
1. Implement POS API Key Management (`src/modules/pos/`) — `OWNER` only:
   - `GET /api/v1/pos/keys` — list active keys with masked values (`pos_live_...{last8}`).
   - `POST /api/v1/pos/keys` — generate random `pos_live_{32-char-hex}` key, SHA-256 hash → store in `PosApiKeys`. Return **full plaintext key once only**.
   - `DELETE /api/v1/pos/keys/:id` — set `IsActive = 0` for immediate revocation.
2. Implement POS authentication middleware (`src/core/middlewares/pos-auth.middleware.ts`):
   - Validates `x-tenant-pos-key: pos_live_...` by SHA-256 hashing and querying `PosApiKeys`.
   - Validates `x-client-version` against minimum supported version; returns `426 UPGRADE_REQUIRED` if below threshold.
3. Implement POS Sync Endpoint `POST /api/v1/pos/sync`:
   - Check `x-idempotency-key` in Redis (`pos:idempotency:{tenantId}:{key}`, TTL: 10 min). If key exists, return cached response — **do not process again**.
   - Within `withTenantContext` + `withDeadlockRetry`:
     - Acquire `WITH (UPDLOCK, ROWLOCK)` on each `ProductVariants`.
     - Deduct stock and insert `Orders` + `OrderItems` with `Channel = 'POS'`, `Status = 'DELIVERED'`.
   - Cache result in Redis idempotency key.
   - Invalidate product catalog cache.

#### 🤖 Agent Prompt (Phase 10)
```text
Execute Phase 10: Build POS terminal sync, API key management, and offline buffer.
1. Reference Api-spec.md §3.3.
2. Implement POS API key management (GET, POST, DELETE /pos/keys) with SHA-256 hashing.
3. Implement pos-auth.middleware.ts validating x-tenant-pos-key and x-client-version.
4. Build POST /pos/sync with x-idempotency-key Redis deduplication (TTL: 10 min)
   and atomic stock deduction using WITH (UPDLOCK, ROWLOCK).
```

#### ✅ Acceptance Criteria
- POS sync deducts stock and creates order with `Channel = 'POS'` and `Status = 'DELIVERED'`.
- Replaying the **same `x-idempotency-key`** within 10 min returns the original response without double-deducting stock.
- Revoked key returns `401 UNAUTHORIZED` immediately on next request.
- Outdated client version returns `426 UPGRADE_REQUIRED`.

---

### Phase 11: Executive Analytics, Reporting & Courier Remittance Audit

#### 🎯 Goal
Deliver high-performance T-SQL aggregated business metrics (gross revenue, RTO rate, delivery success) and automated detection of courier remittance discrepancies and overcharges.

#### 📋 Tasks
1. Implement `GET /api/v1/reports/executive-kpi`:
   - Accepts `dateFrom` and `dateTo` (required, ISO-8601 timestamps).
   - Runs indexed T-SQL `GROUP BY` aggregation on `Orders` table filtered by `TenantId` (via RLS) + date range.
   - Returns: `totalOrders`, `grossRevenue`, `totalAdvanceCollected`, `deliveredOrders`, `rtoReturnedOrders`, `cancelledOrders`, `rtoRatePercent`, `deliverySuccessRatePercent`.
2. Implement `GET /api/v1/reports/remittance-audit`:
   - Joins `CourierConsignments` and `Orders` for all `DELIVERED` parcels.
   - Flags rows where `RemittedAmount != (CodToCollect - DeliveryCharge)`.
   - Returns `unreconciledCount`, `totalDiscrepancyAmount`, and itemised `discrepancies[]` array.

#### 🤖 Agent Prompt (Phase 11)
```text
Execute Phase 11: Build analytics and remittance audit reporting.
1. Reference Api-spec.md §3.10 and Database schema.md §2.6, §2.8.
2. Implement GET /reports/executive-kpi with optimized T-SQL aggregation using
   date-range filtering on the Orders table (tenant-isolated via RLS).
3. Implement GET /reports/remittance-audit joining CourierConsignments to detect
   RemittedAmount != (CodToCollect - DeliveryCharge) discrepancies.
```

#### ✅ Acceptance Criteria
- KPI query returns correct aggregated figures in **< 100ms** for a 100,000-row `Orders` dataset.
- Remittance audit correctly flags parcels where courier bank payout is less than expected.

---

### Phase 12: Next.js 15 Merchant Admin Dashboard

#### 🎯 Goal
Build a responsive, server-component-first merchant management interface with full order lifecycle controls, inventory management, thermal label printing, and MFS payment reconciliation.

#### 📋 Tasks
1. Initialize `apps/web` with Next.js 15 (App Router), Tailwind CSS, Shadcn/UI, TanStack Query v5, and Lucide Icons.
2. Build API client (`src/lib/api.ts`) with:
   - Axios instance with `baseURL` and `credentials: 'include'` for HttpOnly cookies.
   - Request interceptor: attach `Authorization: Bearer {accessToken}`.
   - Response interceptor: on `401`, silently call `/auth/refresh`, retry original request once.
   - Error interceptor: extract `error.code` and display `correlationId` in toast notifications.
3. Implement Authentication flow:
   - Login page `/login` — form submit → `POST /auth/login` → store `accessToken` in memory.
   - Protected layout `/dashboard` — server-side session validation.
4. Build Dashboard Views:
   - **Orders (`/orders`):** Data table with filters (status, channel, date, phone). Per-row: risk score badge, trigger OTP dispatch, log CSR call, change status via dropdown.
   - **Inventory (`/inventory`):** SKU list with low-stock warning badges. Quick restock modal with adjustment type selector.
   - **Couriers (`/couriers`):** Bulk order selection → one-click dispatch booking → 4x6 thermal label PDF preview (opens browser print dialog at correct dimensions). Daily manifest download.
   - **MFS (`/mfs`):** Unmatched transaction inbox → search & link to order manually.
   - **Analytics (`/analytics`):** Revenue trend chart (Recharts), RTO rate gauge, remittance discrepancy table.
5. Data freshness: use **TanStack Query polling** (`refetchInterval: 30_000`) for order grid and MFS inbox. Full real-time WebSocket is out of scope for MVP; notify user of polling strategy in UI with a "Last updated" timestamp badge.

#### 🤖 Agent Prompt (Phase 12)
```text
Execute Phase 12: Build Next.js 15 Merchant Admin Dashboard.
1. Reference Api-spec.md for all API contracts and PRD.md §2 for user workflow context.
2. Build order management, inventory, courier dispatch with thermal print, and MFS reconciliation views.
3. Implement Axios API client with silent JWT refresh on 401.
4. Use TanStack Query with 30-second polling intervals for live data (not WebSocket — MVP scope).
5. Thermal label print preview must open browser print dialog with 4x6 (100mm x 150mm) CSS print media query.
```

#### ✅ Acceptance Criteria
- Dashboard loads and hydrates session without redirect loop.
- Thermal label print preview triggers browser print dialog at correct 4×6 dimensions.
- Order data refreshes every 30 seconds via TanStack Query polling.
- MFS unmatched inbox shows new transactions within one polling cycle.

---

### Phase 13: End-to-End Integration, Stress Testing & Production Hardening

#### 🎯 Goal
Execute automated E2E integration tests, validate multi-tenant isolation under stress, confirm deadlock recovery, and configure production-grade Docker orchestration.

#### 📋 Tasks
1. Write Integration Test Suite using **Jest + Supertest** (`src/__tests__/`):
   - **Auth flow test:** login → protected route → refresh → logout → reuse invalidated token fails.
   - **Multi-tenant isolation test:** Seed Tenant A and Tenant B orders. Query with Tenant A JWT → 0 Tenant B records returned. Confirm `RLS FILTER PREDICATE` is active.
   - **Concurrency stress test** using `autocannon` or parallel `Promise.all`:
     - 100 simultaneous `POST /orders` for a SKU with `StockQuantity = 10`.
     - Confirm exactly **10 succeed** (HTTP 201) and **90 fail** (`409 CONCURRENCY_STOCK_DEPLETED`).
     - Confirm final `StockQuantity = 0` in SQL Server.
   - **Deadlock retry test:** Force deadlock condition and verify `withDeadlockRetry` retries up to 3 times before throwing `InternalServerError` with code `DEADLOCK_MAX_RETRY_EXCEEDED`.
   - **POS idempotency test:** Replay same `x-idempotency-key` 5 times → 1 order created, same response returned on all 5 calls.
2. Configure Production Security:
   - `helmet()` middleware with strict CSP headers.
   - `express-rate-limit` with Redis store (`rate-limit-redis`) matching Api-spec.md rate limits per endpoint.
   - SQL Server **Transparent Data Encryption (TDE)** enabled on the database (per PRD §6 NFRs).
3. Write `docker-compose.prod.yml`:
   - Resource limits (`cpus`, `memory`) on all containers.
   - Health checks with `interval: 30s`, `timeout: 10s`, `retries: 3`.
   - Log rotation via `logging: { driver: json-file, options: { max-size: 10m, max-file: 5 } }`.
   - Separate `web-role` and `worker-role` containers from the same image with different `CMD` entrypoints.

#### 🤖 Agent Prompt (Phase 13)
```text
Execute Phase 13: End-to-end testing and production hardening.
1. Write Jest + Supertest integration tests for auth flow, multi-tenant RLS isolation,
   concurrency stress (100 simultaneous checkouts for 10-unit SKU), deadlock retry,
   and POS idempotency replay.
2. Add helmet, express-rate-limit with Redis store, and TDE enablement script.
3. Build docker-compose.prod.yml with separate web-role and worker-role containers,
   resource limits, health checks, and log rotation.
```

#### ✅ Acceptance Criteria
- **Zero** cross-tenant data leaks confirmed by RLS isolation test.
- **Zero** overselling: exactly 10 of 100 concurrent checkout requests succeed.
- Deadlock retry exhaustion returns typed `InternalServerError` with `DEADLOCK_MAX_RETRY_EXCEEDED` code.
- Production Docker stack builds with `docker compose -f docker-compose.prod.yml up --build` cleanly.

---

## 4. Master Feature Verification & Quality Checklist

Track every deliverable below. Mark `[x]` when phase acceptance criteria pass.

```
+----+-------------------------------------------------------------------+-----------+
| #  | Deliverable / Feature Checkpoint                                 | Status    |
+----+-------------------------------------------------------------------+-----------+
| 01 | Phase 0: Docker compose (MSSQL 2022, Redis 7, Qdrant) all healthy | [ ] Ready |
| 02 | Phase 0: Zod env validation, Winston logger, CORS + rawBody setup  | [ ] Ready |
| 03 | Phase 1: 14 MSSQL tables (exact names per Database schema.md)      | [ ] Ready |
|    |   Tenants, Users, TenantPageMappings, Products, ProductVariants,   |           |
|    |   Orders, OrderItems, CourierConsignments, MfsTransactions,        |           |
|    |   CustomerRiskProfiles, PosApiKeys, OtpVerifications,             |           |
|    |   BdPostalRegistry, AuditLogs                                     |           |
| 04 | Phase 1: RLS FILTER + BLOCK predicates on 11 tenant tables         | [ ] Ready |
| 05 | Phase 1: BdPostalRegistry seeded (495 Thanas, 64 Districts)        | [ ] Ready |
| 06 | Phase 1: withTenantContext() + withDeadlockRetry() tested          | [ ] Ready |
| 07 | Phase 2: AppError taxonomy (9 subclasses) + globalErrorHandler      | [ ] Ready |
| 08 | Phase 2: Auth login/refresh/logout/me + RBAC guards + TenantCheck  | [ ] Ready |
| 09 | Phase 3: Catalog CRUD + atomic stock PATCH with UPDLOCK            | [ ] Ready |
| 10 | Phase 3: Redis cache-aside invalidation on stock changes            | [ ] Ready |
| 11 | Phase 4: Meta webhook <50ms ACK + BullMQ queuing + deduplication   | [ ] Ready |
| 12 | Phase 4: MFS SMS webhook HMAC + courier webhook per-provider auth   | [ ] Ready |
| 13 | Phase 5: Bangla/E.164 phone normalizer + BdPostalRegistry parser   | [ ] Ready |
| 14 | Phase 5: GET /geo/lookup with L1 lru-cache + L2 Redis caching      | [ ] Ready |
| 15 | Phase 6: Customer fraud risk scoring (0-100) + blacklist lookup     | [ ] Ready |
| 16 | Phase 6: OTP generate → SHA-256 hash → OtpVerifications table      | [ ] Ready |
| 17 | Phase 7: Atomic order checkout (UPDLOCK) + delivery fee from geo    | [ ] Ready |
| 18 | Phase 7: Order state machine transitions + CSR call log → AuditLogs| [ ] Ready |
| 19 | Phase 8: Courier adapters (Steadfast/Pathao/RedX) + DLQ 5-retry    | [ ] Ready |
| 20 | Phase 8: 4x6 thermal label PDF generator + dispatch manifest       | [ ] Ready |
| 21 | Phase 9: bKash/Nagad SMS parsers + auto TrxID order matcher        | [ ] Ready |
| 22 | Phase 10: POS sync x-idempotency-key + stock deduction             | [ ] Ready |
| 23 | Phase 10: POS API key SHA-256 hash store + revocation              | [ ] Ready |
| 24 | Phase 11: Executive KPI T-SQL aggregation + remittance audit        | [ ] Ready |
| 25 | Phase 12: Next.js 15 dashboard (orders/inventory/couriers/mfs/kpi) | [ ] Ready |
| 26 | Phase 12: Axios interceptor silent JWT refresh + toast correlationId| [ ] Ready |
| 27 | Phase 13: RLS isolation test — zero cross-tenant leaks              | [ ] Ready |
| 28 | Phase 13: Concurrency test — 100 checkouts, 10 unit SKU (zero over) | [ ] Ready |
| 29 | Phase 13: Production docker-compose.prod.yml with health + limits   | [ ] Ready |
+----+-------------------------------------------------------------------+-----------+
```

---

## 5. How to Use This Document Step-by-Step

When instructing an AI agent or engineering team to build this project:

1. **State the Phase explicitly** — e.g. *"Please execute Phase 1: Database Foundation."*
2. **Copy the Agent Prompt** from that phase into the AI agent's context window.
3. **Reference the correct spec sections** — every Agent Prompt lists the exact sections from `Architecture.md`, `Database schema.md`, and `Api-spec.md` to read.
4. **Run the Acceptance Criteria** before marking the phase complete in the checklist above.
5. **Never skip phases** — Phase 1 (database + RLS) is a prerequisite for Phase 2 (auth reads `Users` table). Phase 2 (auth middleware) is a prerequisite for all subsequent API phases.
6. **Never introduce PostgreSQL/MongoDB syntax** — if a code snippet uses `current_setting()`, `gen_random_uuid()`, or `BOOLEAN` column type, it is PostgreSQL and must be replaced with the MSSQL equivalent (`SESSION_CONTEXT()`, `NEWID()`, `BIT`).
