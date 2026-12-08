# API Specification Document (RESTful Interface & Protocol Standard)

**Document Version:** 1.1.0 (Production-Grade Contract — Audited & Patched)
**System Architecture:** Modular Layered Monolith (Next.js 15 + Express.js + Microsoft SQL Server 2022)
**Base URL:** `https://api.nabafashion.com/api/v1` *(Replace with actual domain in production deployment)*
**Referenced Specifications:** [PRD.md](file:///d:/AI%20Software/PRD.md) | [Architecture.md](file:///d:/AI%20Software/Architecture.md) | [database.md](file:///d:/AI%20Software/database.md) | [Database schema.md](file:///d:/AI%20Software/Database%20schema.md)
**Target Market:** Bangladesh Social Commerce (F-Commerce) & Omnichannel Retail
**Classification:** Core Application Programming Interface (API) Standard & Contract

---

## Changelog

| Version | Date       | Author   | Summary of Changes                                                                                                   |
|---------|------------|----------|----------------------------------------------------------------------------------------------------------------------|
| 1.0.0   | 2026-11-10 | System   | Initial production specification — all endpoints, auth tiers, versioning & error handling.                          |
| 1.1.0   | 2026-11-11 | Audit    | Fixed 16 issues: RBAC on POST orders; added missing specs (logout, /auth/me, orders/:id/status, verify-call, /pos/keys, /geo/lookup, /logistics/manifest); fixed x-device-id format; clarified courier webhook auth per provider; fixed withDeadlockRetry throw; pagination marked optional; E8 code corrected; x-idempotency-key added to POS sync. |

---

## 1. Global API Standards & Architecture Conventions

### 1.1 Transport Protocol & Content Types
* All endpoints MUST be accessed via **HTTPS (TLS 1.3)** on port 443.
* Request & Response payloads are encoded in **UTF-8 JSON** (`application/json`), unless explicitly specified (e.g. `application/pdf` for 4x6 thermal shipping labels).
* Datetime values adhere strictly to **ISO 8601 UTC** with offset (`YYYY-MM-DDTHH:mm:ss.sssZ` or `+06:00`).
* Financial values are transmitted as formatted numeric decimals with 2 decimal places in **BDT (Bangladeshi Taka)**.
* Phone numbers MUST comply with **E.164 standard** (`+8801[3-9]\d{8}`).

### 1.2 Authentication & Authorization Mechanisms

```
+---------------------------------------------------------------------------------------------------------+
|                                    AUTHENTICATION TIERS & HEADERS                                       |
+----+----------------------+-----------------------------+-----------------------------------------------+
| #  | Auth Type            | Header / Mechanism          | Applicable Domains / Modules                  |
+----+----------------------+-----------------------------+-----------------------------------------------+
| A1 | Public               | None                        | Health Check, Login, Forgot Password          |
| A2 | Merchant JWT Access  | `Authorization: Bearer <JWT>`| Merchant Dashboard Admin, Inventory, Orders  |
| A3 | Refresh Token Cookie | `Cookie: refreshToken=<JWT>`| Token rotation endpoint (`/auth/refresh`)     |
| A4 | Meta HMAC-SHA256     | `x-hub-signature-256: sha256=`| Meta Messenger & WhatsApp Webhook Ingestion  |
| A5 | POS Scoped API Key   | `x-tenant-pos-key: pos_live_`| Physical Counter Terminal Sync (`/pos/sync`) |
| A6 | MFS Android HMAC     | `x-mfs-signature`           | Android SMS Listener App (`/webhooks/mfs/sms`)|
|    |                      | `x-device-id: dev_{device_name}` | Format: `dev_` prefix + device identifier  |
| A7 | Courier Webhook Auth | Provider-specific (see §3.2.4)| Carrier status callbacks (Steadfast, Pathao) |
+----+----------------------+-----------------------------+-----------------------------------------------+
```

> **A6 Device ID Format:** The `x-device-id` header value MUST follow the pattern `dev_{device_name}` (e.g. `dev_samsung_a14_outlet1`). The corresponding MFS HMAC secret is provisioned per tenant and stored server-side keyed by device ID.

> **A7 Per-Provider Courier Auth:** Each logistics partner uses a different security mechanism:
> - **Steadfast:** `x-courier-token: <bearer_token>` (static secret from Steadfast dashboard)
> - **Pathao:** `x-pathao-signature: <HMAC-SHA256>` (signature over payload using Pathao OAuth client secret)
> - **RedX:** `x-redx-token: <bearer_token>` (static API secret from RedX portal)

* **Role-Based Access Control (RBAC):**
  * `OWNER`: Full tenant administrative, billing, staff, and API key management permissions.
  * `ADMIN`: Catalog, inventory overrides, order modifications, courier booking, financial logs.
  * `OPERATIONS`: Order verification, manual calling, packaging, thermal label printing, dispatch.
  * `STAFF`: **Read-only** access to products and orders; order status updates limited to CSR tagging. STAFF **cannot create orders**.

* **Tenant Isolation Protocol:**
  * For all authenticated routes (`A2` and `A5`), the server injects the tenant ID into SQL Server context via:
    ```sql
    EXEC sp_set_session_context @key = N'TenantId', @value = @CurrentTenantId, @read_only = 1;
    ```
  * Cross-tenant data leakage is physically blocked at the database engine level via SQL Server RLS security predicates.

### 1.3 Standard Response & Error Envelopes

Every JSON API response follows a deterministic contract containing `success`, `data` or `error`, and `meta`:

#### Success Envelope — Single Resource (HTTP 200, 201)
```json
{
  "success": true,
  "data": {},
  "meta": {
    "correlationId": "corr_c8f2a1b9-3e5d-4f11-9a72",
    "timestamp": "2026-11-11T08:45:00.000Z"
  }
}
```

#### Success Envelope — Paginated Collection (HTTP 200)
> `pagination` block is **only present** for list endpoints returning arrays. It is **omitted** for single-resource `GET`, `POST`, `PATCH`, `PUT`, and `DELETE` endpoints.
```json
{
  "success": true,
  "data": [],
  "meta": {
    "correlationId": "corr_c8f2a1b9-3e5d-4f11-9a72",
    "timestamp": "2026-11-11T08:45:00.000Z",
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalRecords": 142,
      "totalPages": 8
    }
  }
}
```

#### Error Envelope (HTTP 4xx, 5xx)
```json
{
  "success": false,
  "error": {
    "code": "CONCURRENCY_STOCK_DEPLETED",
    "message": "Stock quantity for variant 'JAM-PANJ-NVY-42' has been depleted by a concurrent checkout.",
    "details": [
      {
        "field": "items[0].variantId",
        "issue": "Requested quantity (2) exceeds available inventory (0)"
      }
    ]
  },
  "meta": {
    "correlationId": "corr_c8f2a1b9-3e5d-4f11-9a72",
    "timestamp": "2026-11-11T08:45:00.000Z"
  }
}
```

---

## 2. API Endpoint Directory (At A Glance)

```
+----------------------------------------------------------------------------------------------------+
| Verb   | Path                                    | Auth Level              | Rate Limit | Module    |
+--------+-----------------------------------------+-------------------------+------------+-----------+
| POST   | /api/v1/auth/login                      | Public                  | 5 req/min  | Auth      |
| POST   | /api/v1/auth/refresh                    | Cookie (HttpOnly)        | 10 req/min | Auth      |
| POST   | /api/v1/auth/logout                     | Bearer JWT              | 20 req/min | Auth      |
| GET    | /api/v1/auth/me                         | Bearer JWT              | 60 req/min | Auth      |
+--------+-----------------------------------------+-------------------------+------------+-----------+
| POST   | /api/v1/webhooks/meta                   | Meta HMAC-SHA256        | 2,000 req/s| Ingestion |
| GET    | /api/v1/webhooks/meta                   | Public (Challenge)      | 100 req/min| Ingestion |
| POST   | /api/v1/webhooks/mfs/sms                | MFS Device HMAC         | 60 req/min | Ingestion |
| POST   | /api/v1/webhooks/courier/:provider      | Per-Provider Auth       | 500 req/min| Ingestion |
+--------+-----------------------------------------+-------------------------+------------+-----------+
| POST   | /api/v1/pos/sync                        | Scoped POS Key          | 120 req/min| POS Sync  |
| GET    | /api/v1/pos/keys                        | Bearer JWT (OWNER)      | 30 req/min | POS Admin |
| POST   | /api/v1/pos/keys                        | Bearer JWT (OWNER)      | 10 req/min | POS Admin |
| DELETE | /api/v1/pos/keys/:id                    | Bearer JWT (OWNER)      | 10 req/min | POS Admin |
+--------+-----------------------------------------+-------------------------+------------+-----------+
| GET    | /api/v1/products                        | Bearer JWT (all roles)  | 120 req/min| Catalog   |
| POST   | /api/v1/products                        | Bearer JWT (ADMIN+)     | 30 req/min | Catalog   |
| GET    | /api/v1/products/:id                    | Bearer JWT (all roles)  | 120 req/min| Catalog   |
| PUT    | /api/v1/products/:id                    | Bearer JWT (ADMIN+)     | 30 req/min | Catalog   |
| POST   | /api/v1/products/:id/variants           | Bearer JWT (ADMIN+)     | 30 req/min | Catalog   |
| PATCH  | /api/v1/products/variants/:id/stock     | Bearer JWT (ADMIN+)     | 60 req/min | Inventory |
+--------+-----------------------------------------+-------------------------+------------+-----------+
| GET    | /api/v1/orders                          | Bearer JWT (all roles)  | 100 req/min| Orders    |
| POST   | /api/v1/orders                          | Bearer JWT (OPS, ADMIN, OWNER) | 50 req/min | Orders |
| GET    | /api/v1/orders/:id                      | Bearer JWT (all roles)  | 100 req/min| Orders    |
| PATCH  | /api/v1/orders/:id/status               | Bearer JWT (OPS, ADMIN, OWNER) | 60 req/min | Orders |
| POST   | /api/v1/orders/:id/verify-call          | Bearer JWT (OPS, ADMIN) | 30 req/min | Fraud/CSR |
| POST   | /api/v1/orders/:id/dispatch-otp         | Bearer JWT (OPS, ADMIN) | 20 req/min | Fraud/OTP |
| POST   | /api/v1/orders/:id/verify-otp           | Bearer JWT (OPS, ADMIN) | 20 req/min | Fraud/OTP |
+--------+-----------------------------------------+-------------------------+------------+-----------+
| POST   | /api/v1/couriers/dispatch               | Bearer JWT (OPS, ADMIN) | 60 req/min | Logistics |
| GET    | /api/v1/couriers/tracking/:consignmentId| Bearer JWT (all roles)  | 60 req/min | Logistics |
| POST   | /api/v1/logistics/labels/bulk           | Bearer JWT (OPS, ADMIN) | 30 req/min | Logistics |
| GET    | /api/v1/logistics/manifest              | Bearer JWT (OPS, ADMIN) | 30 req/min | Logistics |
+--------+-----------------------------------------+-------------------------+------------+-----------+
| GET    | /api/v1/mfs/transactions                | Bearer JWT (OPS, ADMIN) | 60 req/min | Payments  |
| POST   | /api/v1/mfs/match                       | Bearer JWT (OPS, ADMIN) | 30 req/min | Payments  |
+--------+-----------------------------------------+-------------------------+------------+-----------+
| GET    | /api/v1/customers/risk/:phone           | Bearer JWT (all roles)  | 100 req/min| Risk/Fraud|
| POST   | /api/v1/customers/blacklist             | Bearer JWT (ADMIN+)     | 30 req/min | Risk/Fraud|
+--------+-----------------------------------------+-------------------------+------------+-----------+
| GET    | /api/v1/geo/lookup                      | Bearer JWT (all roles)  | 200 req/min|Geo Registry|
| GET    | /api/v1/reports/executive-kpi           | Bearer JWT (ADMIN+)     | 30 req/min | Analytics |
| GET    | /api/v1/reports/remittance-audit        | Bearer JWT (ADMIN+)     | 30 req/min | Analytics |
+----------------------------------------------------------------------------------------------------+
```

---

## 3. Detailed Endpoint Specifications

### 3.1 Authentication & Staff Management (`/auth`)

#### 3.1.1 Merchant Staff Login
* **HTTP Method:** `POST`
* **Path:** `/api/v1/auth/login`
* **Authentication:** Public (`None`)
* **Rate Limit:** 5 requests / minute / IP
* **Description:** Authenticates merchant administrator or staff user using email and password, returning a 15-minute JWT access token and setting a 7-day cryptographically secured HttpOnly refresh token cookie.

**Request Body (`application/json`):**
```json
{
  "email": "operations@nabafashion.com",
  "password": "SecurePassword123!"
}
```

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 900,
    "user": {
      "id": "u1a2b3c4-d5e6-7890-abcd-ef1234567890",
      "tenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
      "email": "operations@nabafashion.com",
      "fullName": "Rahim Ahmed",
      "role": "OPERATIONS",
      "tenantName": "Naba Fashion BD"
    }
  },
  "meta": {
    "correlationId": "corr_auth_01",
    "timestamp": "2026-11-11T08:45:00.000Z"
  }
}
```

**Response Headers Set:**
```http
Set-Cookie: refreshToken=eyJhbGciOiJIUzI1...; Path=/api/v1/auth; HttpOnly; Secure; SameSite=Strict; Max-Age=604800
```

**Error Responses:**

| HTTP | Code                 | Condition                             |
|------|----------------------|---------------------------------------|
| 400  | `VALIDATION_FAILED`  | Missing email or password field       |
| 401  | `INVALID_CREDENTIALS`| Email/password combination incorrect  |
| 429  | `RATE_LIMIT_EXCEEDED`| More than 5 attempts/min from same IP |

---

#### 3.1.2 Refresh JWT Access Token
* **HTTP Method:** `POST`
* **Path:** `/api/v1/auth/refresh`
* **Authentication:** Refresh Token Cookie (`refreshToken=<token>`)
* **Rate Limit:** 10 requests / minute / IP
* **Description:** Uses the HttpOnly refresh token to issue a new 15-minute access token while automatically rotating the refresh token in Redis to prevent replay attacks.

**Request Body:** None (relies on HttpOnly Cookie).

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.new_access_token...",
    "expiresIn": 900
  },
  "meta": {
    "correlationId": "corr_auth_02",
    "timestamp": "2026-11-11T09:00:00.000Z"
  }
}
```

**Error Responses:**

| HTTP | Code           | Condition                                        |
|------|----------------|--------------------------------------------------|
| 401  | `UNAUTHORIZED` | Refresh token missing, expired, or already rotated (replay attempt) |

---

#### 3.1.3 Logout & Invalidate Session
* **HTTP Method:** `POST`
* **Path:** `/api/v1/auth/logout`
* **Authentication:** Bearer JWT (`A2`)
* **Rate Limit:** 20 requests / minute
* **Description:** Invalidates the current JWT access token (adds to Redis denylist) and clears the HttpOnly refresh token cookie. After this call, subsequent requests using the same tokens will receive `401 UNAUTHORIZED`.

**Request Body:** None.

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "message": "Successfully logged out. Session invalidated."
  },
  "meta": {
    "correlationId": "corr_auth_logout_01",
    "timestamp": "2026-11-11T09:10:00.000Z"
  }
}
```

**Response Headers Set:**
```http
Set-Cookie: refreshToken=; Path=/api/v1/auth; HttpOnly; Secure; SameSite=Strict; Max-Age=0
```

---

#### 3.1.4 Get Current Authenticated User Profile
* **HTTP Method:** `GET`
* **Path:** `/api/v1/auth/me`
* **Authentication:** Bearer JWT (`A2`) — All roles
* **Rate Limit:** 60 requests / minute
* **Description:** Returns the authenticated staff member's profile, role, and tenant metadata decoded from the JWT. Used by the dashboard to hydrate the session context.

**Request Body:** None.

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "u1a2b3c4-d5e6-7890-abcd-ef1234567890",
    "tenantId": "e1f2a3b4-5678-90ab-cdef-1234567890ab",
    "email": "operations@nabafashion.com",
    "fullName": "Rahim Ahmed",
    "role": "OPERATIONS",
    "tenantName": "Naba Fashion BD",
    "isActive": true,
    "createdAt": "2026-09-01T00:00:00.000Z"
  },
  "meta": {
    "correlationId": "corr_auth_me_01",
    "timestamp": "2026-11-11T09:11:00.000Z"
  }
}
```

---

### 3.2 External Ingestion Webhooks (`/webhooks`)

#### 3.2.1 Meta Messenger / WhatsApp Inbound Webhook
* **HTTP Method:** `POST`
* **Path:** `/api/v1/webhooks/meta`
* **Authentication:** `x-hub-signature-256` HMAC-SHA256 signature calculated with `META_APP_SECRET`.
* **Rate Limit:** 2,000 req/sec (High-throughput burst gateway).
* **Guaranteed SLA:** Responses sent under **200ms** to avoid Meta webhook dropouts.
* **Description:** Ingests raw chat messages, quick-replies, postbacks, and status receipts directly into BullMQ Redis Queue (`bull:queue:webhook-ingestion`) and returns an immediate HTTP 200 OK.

**Request Headers:**
```http
x-hub-signature-256: sha256=d572d396fae9206628714fb2ce00f72e94f2258f...
Content-Type: application/json
```

**Request Body (`application/json`):**
```json
{
  "object": "page",
  "entry": [
    {
      "id": "104928374829102",
      "time": 1731314700000,
      "messaging": [
        {
          "sender": { "id": "9928374650192834" },
          "recipient": { "id": "104928374829102" },
          "timestamp": 1731314699800,
          "message": {
            "mid": "mid.1731314699800:8f2a9b3c4d",
            "text": "bhai navy blue panjabi 42 size hobe? Dhaka Dhanmondi te pathan. phone 01719876543"
          }
        }
      ]
    }
  ]
}
```

**Response (HTTP 200 OK — Instant Acknowledgment):**
```json
{
  "status": "EVENT_RECEIVED",
  "queued": true
}
```

> **Note:** This endpoint returns a **non-standard envelope** (without `success`/`meta`) intentionally, as Meta's webhook system only expects `HTTP 200` with any body. The standard envelope would add unnecessary latency.

---

#### 3.2.2 Meta Webhook Verification (Handshake Challenge)
* **HTTP Method:** `GET`
* **Path:** `/api/v1/webhooks/meta`
* **Authentication:** Public / Query Challenge Tokens
* **Query Parameters:**
  * `hub.mode`: MUST be `'subscribe'`
  * `hub.challenge`: Random numeric challenge sent by Meta
  * `hub.verify_token`: Shared token configured in Meta App Developer portal
* **Response (HTTP 200 Plaintext):** Returns the raw string value of `hub.challenge`.

---

#### 3.2.3 Merchant Android MFS SMS Listener Ingestion
* **HTTP Method:** `POST`
* **Path:** `/api/v1/webhooks/mfs/sms`
* **Authentication:** `x-mfs-signature` HMAC-SHA256 (payload signed with tenant's MFS shared secret) + `x-device-id: dev_{device_name}`
* **Rate Limit:** 60 req/min / Device
* **Description:** Receives incoming notification broadcasts from the merchant's dedicated Android SIM device listener app containing bKash/Nagad cash-in or merchant-payment SMS payloads.

**Request Headers:**
```http
x-mfs-signature: sha256=a1b2c3d4e5f6...
x-device-id: dev_samsung_a14_outlet1
Content-Type: application/json
```

**Request Body (`application/json`):**
```json
{
  "deviceId": "dev_samsung_a14_outlet1",
  "gateway": "BKASH",
  "rawSender": "bKash",
  "smsBody": "You have received Tk 150.00 from 01719876543. Ref: ORD-10492. Fee Tk 0.00. Balance Tk 45,210.50. TrxID BLA99228811 at 10/11/2026 18:15",
  "receivedAt": "2026-11-10T18:15:02.000+06:00"
}
```

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "trxId": "BLA99228811",
    "amount": 150.00,
    "status": "INGESTED_PENDING_MATCH"
  },
  "meta": {
    "correlationId": "corr_sms_991",
    "timestamp": "2026-11-10T12:15:05.000Z"
  }
}
```

---

#### 3.2.4 Courier Status Update Webhook
* **HTTP Method:** `POST`
* **Path:** `/api/v1/webhooks/courier/:provider`
* **Path Parameter:** `provider` = `'steadfast'`, `'pathao'`, or `'redx'`
* **Authentication:** Per-provider header (see table below)
* **Rate Limit:** 500 req/min
* **Description:** Ingests parcel tracking status changes (e.g. `picked_up`, `delivered`, `returned`, `cancelled`) directly from logistics provider APIs, automatically updating `CourierConsignments` and `Orders` states.

**Per-Provider Authentication Headers:**

| Provider   | Auth Header                     | Mechanism                          |
|------------|---------------------------------|------------------------------------|
| Steadfast  | `x-courier-token: <token>`      | Static bearer token from Steadfast |
| Pathao     | `x-pathao-signature: <HMAC>`    | HMAC-SHA256 over payload body      |
| RedX       | `x-redx-token: <token>`         | Static bearer token from RedX      |

**Request Body (`application/json`):**
```json
{
  "consignment_id": "ST-99881234",
  "tracking_code": "TRK-STEAD-4455",
  "status": "delivered",
  "cod_collected": 2770.00,
  "delivered_at": "2026-11-11T14:30:00+06:00"
}
```

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "consignmentId": "ST-99881234",
    "orderUpdated": true,
    "newStatus": "DELIVERED"
  }
}
```

---

### 3.3 POS Terminal Synchronization (`/pos`)

#### 3.3.1 Retail Counter Transaction Sync
* **HTTP Method:** `POST`
* **Path:** `/api/v1/pos/sync`
* **Authentication:** Scoped API Key Header (`x-tenant-pos-key: pos_live_...`)
* **Rate Limit:** 120 req/min / Terminal
* **Idempotency:** POS terminals MUST include `x-idempotency-key: {terminalId}-{receiptId}` to prevent duplicate orders on network retries.
* **Description:** Receives physical sales transactions from retail outlet counter terminals (online or buffered via IndexedDB). Atomically deducts inventory locks in SQL Server, logs customer profile, and registers payment.

**Request Headers:**
```http
x-tenant-pos-key: pos_live_8f3a9e2c1d4b6a80e7d5c3b1a9f0e8d7
x-idempotency-key: TERM-DHN-01-POS-DHN-2026-00412
x-client-version: 1.4.2
x-client-platform: POS_DESKTOP_ELECTRON
Content-Type: application/json
```

**Request Body (`application/json`):**
```json
{
  "terminalReceiptNumber": "POS-DHN-2026-00412",
  "offlineSync": false,
  "transactionTimestamp": "2026-11-11T12:05:00.000+06:00",
  "customer": {
    "name": "Kamrul Hassan",
    "phone": "+8801812345678"
  },
  "items": [
    {
      "variantId": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
      "sku": "JAM-PANJ-NVY-42",
      "quantity": 1,
      "unitPrice": 2850.00
    }
  ],
  "payment": {
    "method": "CASH",
    "amountPaid": 2850.00
  }
}
```

**Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "orderId": "d7e8f9a0-b1c2-3456-7890-123456789abc",
    "orderNumber": "ORD-POS-00412",
    "status": "DELIVERED",
    "itemsProcessed": 1,
    "stockDeducted": true
  },
  "meta": {
    "correlationId": "corr_pos_412",
    "timestamp": "2026-11-11T06:05:01.000Z"
  }
}
```

---

#### 3.3.2 List POS API Keys
* **HTTP Method:** `GET`
* **Path:** `/api/v1/pos/keys`
* **Authentication:** Bearer JWT — `OWNER` role only
* **Rate Limit:** 30 req/min
* **Description:** Returns all active POS API keys issued for the authenticated tenant. Key values are **partially masked** (last 8 characters visible) for security.

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "pk_id_a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "label": "Dhanmondi Counter Terminal 1",
      "keyMasked": "pos_live_...e8d7",
      "createdAt": "2026-09-15T00:00:00.000Z",
      "lastUsedAt": "2026-11-11T12:05:01.000Z",
      "isActive": true
    }
  ],
  "meta": {
    "correlationId": "corr_poskey_list_01",
    "timestamp": "2026-11-11T09:00:00.000Z"
  }
}
```

---

#### 3.3.3 Issue New POS API Key
* **HTTP Method:** `POST`
* **Path:** `/api/v1/pos/keys`
* **Authentication:** Bearer JWT — `OWNER` role only
* **Rate Limit:** 10 req/min
* **Description:** Generates and stores a new scoped POS API key for a retail terminal. The full key value is returned **only once** at creation time and cannot be retrieved again.

**Request Body (`application/json`):**
```json
{
  "label": "Gulshan Outlet Terminal 2"
}
```

**Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "pk_id_b2c3d4e5-f6a7-8901-bcde-f12345678901",
    "label": "Gulshan Outlet Terminal 2",
    "key": "pos_live_9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d",
    "createdAt": "2026-11-11T09:15:00.000Z"
  },
  "meta": {
    "correlationId": "corr_poskey_create_01",
    "timestamp": "2026-11-11T09:15:00.000Z"
  }
}
```

> **Security Notice:** The `key` field is shown **only once** in this response. Store it immediately in a secure vault (e.g. environment variable on the terminal). It cannot be retrieved again.

---

#### 3.3.4 Revoke / Delete POS API Key
* **HTTP Method:** `DELETE`
* **Path:** `/api/v1/pos/keys/:id`
* **Authentication:** Bearer JWT — `OWNER` role only
* **Rate Limit:** 10 req/min
* **Description:** Permanently revokes a POS API key. Any terminal using this key will immediately receive `401 UNAUTHORIZED` on subsequent requests.

**Path Parameter:** `id` = POS key record ID (UUID)

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "pk_id_a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "revoked": true,
    "message": "POS key revoked. Terminal access terminated immediately."
  },
  "meta": {
    "correlationId": "corr_poskey_delete_01",
    "timestamp": "2026-11-11T09:20:00.000Z"
  }
}
```

---

### 3.4 Product Catalog & Atomic Inventory (`/products`)

#### 3.4.1 List Tenant Products & Variants
* **HTTP Method:** `GET`
* **Path:** `/api/v1/products`
* **Authentication:** Bearer JWT — All roles (`STAFF`, `OPERATIONS`, `ADMIN`, `OWNER`)
* **Rate Limit:** 120 req/min
* **Query Parameters:**
  * `page` (optional, default: 1)
  * `limit` (optional, default: 20, max: 100)
  * `category` (optional, filter e.g. `'Men Ethnic Wear'`)
  * `search` (optional, full-text keyword query e.g. `'Panjabi'`)
  * `isPublished` (optional, boolean: `true`/`false`)
* **Response (HTTP 200 OK):** Returns paginated product catalog with nested SKU variant arrays and live stock quantities. Response includes `pagination` block in `meta`.

---

#### 3.4.2 Atomic Stock Override / Restock Adjustment
* **HTTP Method:** `PATCH`
* **Path:** `/api/v1/products/variants/:id/stock`
* **Authentication:** Bearer JWT — `ADMIN`, `OWNER`
* **Rate Limit:** 60 req/min
* **Description:** Manually overrides or increments inventory for a specific SKU. Emits Redis cache eviction (`cache:catalog:{tenantId}:{productId}`) and enqueues Qdrant vector-sync worker job.

**Request Body (`application/json`):**
```json
{
  "adjustmentType": "RESTOCK",
  "quantityDelta": 50,
  "reason": "Shipment from Narayanganj weaving factory received"
}
```

> `adjustmentType` enum values: `RESTOCK` (add stock), `OVERRIDE` (set absolute quantity), `DAMAGE_WRITEOFF` (reduce stock).

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "variantId": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
    "sku": "JAM-PANJ-NVY-42",
    "previousStock": 25,
    "currentStock": 75,
    "updatedAt": "2026-11-11T08:50:00.000Z"
  },
  "meta": {
    "correlationId": "corr_stock_01",
    "timestamp": "2026-11-11T08:50:00.000Z"
  }
}
```

---

### 3.5 Master Order Lifecycle & Fraud Control (`/orders`)

#### 3.5.1 Query Orders Data Grid
* **HTTP Method:** `GET`
* **Path:** `/api/v1/orders`
* **Authentication:** Bearer JWT — All roles (`STAFF`, `OPERATIONS`, `ADMIN`, `OWNER`)
* **Rate Limit:** 100 req/min
* **Query Parameters:**
  * `page` (int, default: 1)
  * `limit` (int, default: 20)
  * `status` (string enum: `'PENDING'`, `'CONFIRMED'`, `'DISPATCHED'`, `'RTO_RETURNED'`, `'DELIVERED'`, `'CANCELLED'`)
  * `channel` (string enum: `'MESSENGER'`, `'WHATSAPP'`, `'POS'`, `'WEB'`)
  * `phone` (string, filter by customer E.164 phone)
  * `dateFrom`, `dateTo` (ISO-8601 timestamps)
* **Response (HTTP 200 OK):** Returns paginated array of orders with customer risk scores, courier tracking status, and line items. Response includes `pagination` block in `meta`.

---

#### 3.5.2 Create Sales Order (Manual CSR / Conversational AI Pipeline)
* **HTTP Method:** `POST`
* **Path:** `/api/v1/orders`
* **Authentication:** Bearer JWT — `OPERATIONS`, `ADMIN`, `OWNER` (**STAFF role is NOT authorized — read-only**)
* **Rate Limit:** 50 req/min
* **Description:** Creates a sales order under an atomic SQL Server transaction with pessimistic locking (`UPDLOCK, ROWLOCK`), auto-calculates delivery charge based on district zone (`INSIDE_DHAKA` / `OUTSIDE_DHAKA`), checks fraud risk profile, and reserves stock.

**Request Body (`application/json`):**
```json
{
  "orderNumber": "ORD-2026-10492",
  "customerName": "Tanvir Ahmed",
  "customerPhone": "+8801719876543",
  "customerAddress": "House 14, Road 7, Sector 3, Uttara",
  "district": "Dhaka",
  "thana": "Uttara",
  "advancePaid": 150.00,
  "channel": "MESSENGER",
  "items": [
    {
      "variantId": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
      "quantity": 1,
      "unitPrice": 2850.00
    }
  ]
}
```

**Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "orderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
    "orderNumber": "ORD-2026-10492",
    "subtotal": 2850.00,
    "deliveryFee": 70.00,
    "advancePaid": 150.00,
    "codAmount": 2770.00,
    "status": "CONFIRMED",
    "riskScore": 18,
    "riskTier": "LOW_RISK",
    "verificationType": "NONE",
    "createdAt": "2026-11-11T08:52:00.000Z"
  },
  "meta": {
    "correlationId": "corr_ord_create_01",
    "timestamp": "2026-11-11T08:52:00.000Z"
  }
}
```

**Error Responses:**

| HTTP | Code                        | Condition                                           |
|------|-----------------------------|-----------------------------------------------------|
| 400  | `VALIDATION_FAILED`         | Missing required fields or invalid phone format     |
| 403  | `FORBIDDEN_ROLE`            | STAFF role attempted to create order                |
| 409  | `CONCURRENCY_STOCK_DEPLETED`| Inventory taken by concurrent POS or online checkout|
| 409  | `DUPLICATE_ENTITY`          | `orderNumber` already exists in this tenant         |

---

#### 3.5.3 Get Single Order Details
* **HTTP Method:** `GET`
* **Path:** `/api/v1/orders/:id`
* **Authentication:** Bearer JWT — All roles
* **Rate Limit:** 100 req/min
* **Path Parameter:** `id` = Order UUID

**Response (HTTP 200 OK):** Returns full order object with line items, courier consignment details, MFS payment records, and risk score.

---

#### 3.5.4 Update Order Status
* **HTTP Method:** `PATCH`
* **Path:** `/api/v1/orders/:id/status`
* **Authentication:** Bearer JWT — `OPERATIONS`, `ADMIN`, `OWNER`
* **Rate Limit:** 60 req/min
* **Description:** Transitions an order to a new status following the allowed state machine. STAFF can only add CSR tags but cannot change `status` field.

**Allowed Status Transitions:**

```
PENDING      → CONFIRMED | CANCELLED
CONFIRMED    → DISPATCHED | CANCELLED
DISPATCHED   → DELIVERED | RTO_INITIATED
RTO_INITIATED→ RTO_RETURNED
```

**Request Body (`application/json`):**
```json
{
  "status": "DISPATCHED",
  "note": "Handed over to Steadfast at Dhanmondi hub"
}
```

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "orderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
    "previousStatus": "CONFIRMED",
    "newStatus": "DISPATCHED",
    "updatedAt": "2026-11-11T10:00:00.000Z"
  },
  "meta": {
    "correlationId": "corr_ord_status_01",
    "timestamp": "2026-11-11T10:00:00.000Z"
  }
}
```

**Error Responses:**

| HTTP | Code                 | Condition                                                |
|------|----------------------|----------------------------------------------------------|
| 400  | `VALIDATION_FAILED`  | `status` not a valid enum value                          |
| 409  | `INVALID_TRANSITION` | Attempted status transition not allowed by state machine |
| 403  | `FORBIDDEN_ROLE`     | STAFF attempted to change order status                   |

---

#### 3.5.5 Log Manual CSR Verification Call
* **HTTP Method:** `POST`
* **Path:** `/api/v1/orders/:id/verify-call`
* **Authentication:** Bearer JWT — `OPERATIONS`, `ADMIN`
* **Rate Limit:** 30 req/min
* **Description:** Records that a CSR staff member manually called the customer to verify a medium/high-risk COD order. Logs the call outcome and optionally updates the verification status and order risk override.

**Request Body (`application/json`):**
```json
{
  "outcome": "CUSTOMER_CONFIRMED",
  "note": "Customer confirmed delivery address. Requested delivery by Saturday.",
  "callDurationSeconds": 95
}
```

> `outcome` enum values: `CUSTOMER_CONFIRMED`, `CUSTOMER_CANCELLED`, `NO_ANSWER`, `INVALID_NUMBER`

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "orderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
    "verificationLogId": "vl_a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "outcome": "CUSTOMER_CONFIRMED",
    "orderStatus": "CONFIRMED",
    "loggedAt": "2026-11-11T10:30:00.000Z"
  },
  "meta": {
    "correlationId": "corr_verifycall_01",
    "timestamp": "2026-11-11T10:30:00.000Z"
  }
}
```

---

#### 3.5.6 Dispatch Automated IVR / WhatsApp OTP Verification
* **HTTP Method:** `POST`
* **Path:** `/api/v1/orders/:id/dispatch-otp`
* **Authentication:** Bearer JWT — `OPERATIONS`, `ADMIN`
* **Rate Limit:** 20 req/min
* **Description:** Initiates an automated voice phone call (IVR) or sends a 6-digit WhatsApp OTP to the customer's phone number to verify medium/high-risk COD orders.

**Request Body (`application/json`):**
```json
{
  "method": "WHATSAPP_OTP"
}
```

> `method` enum values: `WHATSAPP_OTP`, `IVR_CALL`

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "orderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
    "recipientPhone": "+8801719876543",
    "method": "WHATSAPP_OTP",
    "expiresAt": "2026-11-11T08:57:00.000Z",
    "status": "PENDING"
  },
  "meta": {
    "correlationId": "corr_otp_dispatch_01",
    "timestamp": "2026-11-11T08:52:00.000Z"
  }
}
```

---

#### 3.5.7 Verify OTP Token
* **HTTP Method:** `POST`
* **Path:** `/api/v1/orders/:id/verify-otp`
* **Authentication:** Bearer JWT — `OPERATIONS`, `ADMIN`
* **Rate Limit:** 20 req/min (Max 3 failed attempts per order before lockout)
* **Description:** Verifies SHA-256 hashed OTP token. Upon success, auto-promotes order status from `PENDING` to `CONFIRMED`.

**Request Body (`application/json`):**
```json
{
  "otpCode": "582914"
}
```

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "orderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
    "verified": true,
    "newOrderStatus": "CONFIRMED"
  },
  "meta": {
    "correlationId": "corr_otp_verify_01",
    "timestamp": "2026-11-11T08:58:00.000Z"
  }
}
```

**Error Responses:**

| HTTP | Code                | Condition                                     |
|------|---------------------|-----------------------------------------------|
| 400  | `VALIDATION_FAILED` | OTP not 6 digits                              |
| 401  | `UNAUTHORIZED`      | OTP expired (>5 min) or invalid               |
| 429  | `RATE_LIMIT_EXCEEDED`| More than 3 failed attempts for this order   |

---

### 3.6 Courier Integration & Logistics (`/couriers` & `/logistics`)

#### 3.6.1 Consignment Dispatch Booking (Steadfast / Pathao / RedX)
* **HTTP Method:** `POST`
* **Path:** `/api/v1/couriers/dispatch`
* **Authentication:** Bearer JWT — `OPERATIONS`, `ADMIN`
* **Rate Limit:** 60 req/min
* **Description:** Books an order with the selected logistics partner API. If courier API fails or times out, BullMQ worker enqueues the request into Dead-Letter Queue (DLQ) with exponential backoff (up to 5 retries).

**Request Body (`application/json`):**
```json
{
  "orderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
  "courier": "STEADFAST",
  "declaredWeightKg": 0.450,
  "itemDescription": "Panjabi (1pc)",
  "specialInstructions": "Call customer before doorstep delivery"
}
```

> `courier` enum values: `STEADFAST`, `PATHAO`, `REDX`

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "consignmentId": "ST-99881234",
    "trackingCode": "TRK-STEAD-4455",
    "courier": "STEADFAST",
    "deliveryCharge": 70.00,
    "codToCollect": 2770.00,
    "status": "BOOKED",
    "trackingUrl": "https://steadfast.com.bd/t/TRK-STEAD-4455"
  },
  "meta": {
    "correlationId": "corr_courier_book_01",
    "timestamp": "2026-11-11T08:53:00.000Z"
  }
}
```

**Error Responses:**

| HTTP | Code                    | Condition                                                   |
|------|-------------------------|-------------------------------------------------------------|
| 404  | `RESOURCE_NOT_FOUND`    | `orderId` does not exist in this tenant                     |
| 502  | `COURIER_GATEWAY_TIMEOUT`| Courier API unreachable; request enqueued to retry DLQ    |

---

#### 3.6.2 Generate 4x6 Thermal Shipping Labels (PDF Stream)
* **HTTP Method:** `POST`
* **Path:** `/api/v1/logistics/labels/bulk`
* **Authentication:** Bearer JWT — `OPERATIONS`, `ADMIN`
* **Rate Limit:** 30 req/min
* **Description:** Compiles selected orders into a multi-page **4x6 inch (100mm x 150mm)** direct-thermal label PDF containing carrier Code-128 barcodes, merchant address, recipient details, and COD cash amounts.

**Request Body (`application/json`):**
```json
{
  "orderIds": [
    "c3d4e5f6-a7b8-9012-cdef-123456789012",
    "d4e5f6a7-b8c9-0123-def0-234567890123"
  ],
  "format": "4x6_THERMAL"
}
```

**Response Headers & Body:**
```http
HTTP/1.1 200 OK
Content-Type: application/pdf
Content-Disposition: inline; filename="thermal_labels_20261111.pdf"
```
*(Binary PDF stream)*

---

#### 3.6.3 Generate Daily Dispatch Manifest
* **HTTP Method:** `GET`
* **Path:** `/api/v1/logistics/manifest`
* **Authentication:** Bearer JWT — `OPERATIONS`, `ADMIN`
* **Rate Limit:** 30 req/min
* **Description:** Generates a summary manifest of all orders dispatched or ready-to-dispatch for the given date range, grouped by courier. Used for end-of-day handover documentation to logistics partners.

**Query Parameters:**
* `date` (required, ISO-8601 date e.g. `2026-11-11`) — Manifest for a specific date
* `courier` (optional, enum: `STEADFAST`, `PATHAO`, `REDX`) — Filter by courier
* `format` (optional, enum: `JSON`, `PDF` — default: `JSON`)

**Response (HTTP 200 OK — JSON format):**
```json
{
  "success": true,
  "data": {
    "manifestDate": "2026-11-11",
    "totalParcels": 23,
    "couriers": [
      {
        "name": "STEADFAST",
        "parcelCount": 15,
        "totalCodToCollect": 38500.00,
        "consignments": [
          {
            "consignmentId": "ST-99881234",
            "orderNumber": "ORD-2026-10492",
            "recipientName": "Tanvir Ahmed",
            "recipientPhone": "+8801719876543",
            "recipientAddress": "House 14, Road 7, Sector 3, Uttara, Dhaka",
            "codAmount": 2770.00,
            "itemDescription": "Panjabi (1pc)"
          }
        ]
      }
    ]
  },
  "meta": {
    "correlationId": "corr_manifest_01",
    "timestamp": "2026-11-11T18:00:00.000Z"
  }
}
```

---

### 3.7 Mobile Financial Services (MFS) Reconciliation (`/mfs`)

#### 3.7.1 List MFS Transactions & Filter Discrepancies
* **HTTP Method:** `GET`
* **Path:** `/api/v1/mfs/transactions`
* **Authentication:** Bearer JWT — `OPERATIONS`, `ADMIN`
* **Rate Limit:** 60 req/min
* **Query Parameters:**
  * `status`: `'UNMATCHED'`, `'CONFIRMED'`, `'DISPUTED'`, `'REFUNDED'`
  * `gateway`: `'BKASH'`, `'NAGAD'`
  * `trxId`: Specific reference search
  * `page` (int, default: 1), `limit` (int, default: 20)

**Response (HTTP 200 OK):** Paginated list of MFS transaction records with matching order info (or null for unmatched). Includes `pagination` block in `meta`.

---

#### 3.7.2 Manual MFS TrxID Link to Order
* **HTTP Method:** `POST`
* **Path:** `/api/v1/mfs/match`
* **Authentication:** Bearer JWT — `OPERATIONS`, `ADMIN`
* **Description:** Manually links an unmatched bKash/Nagad TrxID to an order when automatic customer phone matching fails.

**Request Body (`application/json`):**
```json
{
  "mfsTransactionId": "f6a7b8c9-d0e1-2345-f012-456789012345",
  "orderId": "c3d4e5f6-a7b8-9012-cdef-123456789012"
}
```

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "matched": true,
    "orderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
    "orderNumber": "ORD-2026-10492",
    "amountCredited": 150.00,
    "orderStatus": "CONFIRMED"
  },
  "meta": {
    "correlationId": "corr_mfs_match_01",
    "timestamp": "2026-11-11T09:30:00.000Z"
  }
}
```

---

### 3.8 Customer Fraud Risk & Blacklist Engine (`/customers`)

#### 3.8.1 Instant Customer Risk Score Lookup
* **HTTP Method:** `GET`
* **Path:** `/api/v1/customers/risk/:phone`
* **Authentication:** Bearer JWT — All roles (`STAFF`, `OPERATIONS`, `ADMIN`, `OWNER`)
* **Rate Limit:** 100 req/min
* **Path Parameter:** `phone` = E.164 normalized phone (`+88017XXXXXXXX`)
* **Description:** Evaluates merchant-level delivery history and cross-merchant communal blacklist status, returning a 0–100 risk score and recommended fulfillment action.

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "phone": "+8801719876543",
    "riskScore": 18,
    "riskTier": "LOW_RISK",
    "recommendedAction": "ALLOW_AUTO_DISPATCH",
    "deliveryHistory": {
      "totalOrders": 4,
      "successfulDeliveries": 4,
      "cancelledOrders": 0,
      "rtoCount": 0,
      "successRatePercent": 100.0
    },
    "isGlobalBlacklisted": false,
    "blacklistReason": null
  },
  "meta": {
    "correlationId": "corr_risk_01",
    "timestamp": "2026-11-11T08:54:00.000Z"
  }
}
```

> `riskTier` enum values: `LOW_RISK` (0–30), `MEDIUM_RISK` (31–60), `HIGH_RISK` (61–100)
> `recommendedAction` enum values: `ALLOW_AUTO_DISPATCH`, `REQUIRE_OTP_VERIFICATION`, `REQUIRE_MANUAL_CALL`, `BLOCK_ORDER`

---

#### 3.8.2 Add Customer to Tenant Blacklist
* **HTTP Method:** `POST`
* **Path:** `/api/v1/customers/blacklist`
* **Authentication:** Bearer JWT — `ADMIN`, `OWNER`
* **Rate Limit:** 30 req/min
* **Description:** Adds a customer phone to the tenant-scoped fraud blacklist. Blacklisted customers are blocked from future order creation and flagged in the risk engine.

**Request Body (`application/json`):**
```json
{
  "phone": "+8801719876543",
  "reason": "Repeated RTO without genuine attempt. 4 consecutive failed COD deliveries."
}
```

**Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "blacklistId": "bl_a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "phone": "+8801719876543",
    "reason": "Repeated RTO without genuine attempt. 4 consecutive failed COD deliveries.",
    "blacklistedAt": "2026-11-11T09:00:00.000Z"
  },
  "meta": {
    "correlationId": "corr_blacklist_01",
    "timestamp": "2026-11-11T09:00:00.000Z"
  }
}
```

---

### 3.9 Geographic Registry Lookup (`/geo`)

#### 3.9.1 District / Thana Lookup for Delivery Zone Mapping
* **HTTP Method:** `GET`
* **Path:** `/api/v1/geo/lookup`
* **Authentication:** Bearer JWT — All roles
* **Rate Limit:** 200 req/min
* **Description:** Queries the Bangladesh administrative geo-registry (Districts → Thanas → Unions) to validate shipping addresses and determine delivery zone classification (`INSIDE_DHAKA` / `OUTSIDE_DHAKA`) for delivery fee calculation. This data is served from Redis cache (TTL: 24 hours) and falls back to the SQL Server `GeoDistricts` / `GeoThanas` tables.

**Query Parameters:**
* `q` (required, min 2 chars) — Search term for district or thana name (e.g. `'uttara'`, `'dhaka'`)
* `type` (optional, enum: `'district'`, `'thana'`, `'all'` — default: `'all'`)
* `districtId` (optional, UUID) — Filter thanas by parent district ID

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "districts": [
      {
        "id": "geo_dist_a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        "name": "Dhaka",
        "deliveryZone": "INSIDE_DHAKA",
        "standardDeliveryFee": 70.00
      }
    ],
    "thanas": [
      {
        "id": "geo_thana_b2c3d4e5-f6a7-8901-bcde-f12345678901",
        "name": "Uttara",
        "districtId": "geo_dist_a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        "districtName": "Dhaka"
      }
    ]
  },
  "meta": {
    "correlationId": "corr_geo_01",
    "timestamp": "2026-11-11T09:05:00.000Z"
  }
}
```

---

### 3.10 Executive Analytics & Remittance Audit (`/reports`)

#### 3.10.1 Merchant Executive Overview & RTO Rate KPI
* **HTTP Method:** `GET`
* **Path:** `/api/v1/reports/executive-kpi`
* **Authentication:** Bearer JWT — `ADMIN`, `OWNER`
* **Rate Limit:** 30 req/min
* **Query Parameters:** `dateFrom`, `dateTo` (ISO-8601 timestamps, required)
* **Description:** Executes T-SQL analytical aggregation in SQL Server returning gross sales, advance collected, delivered volume, and RTO rate percentage.

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "dateRange": {
      "from": "2026-11-01T00:00:00+06:00",
      "to": "2026-11-30T23:59:59+06:00"
    },
    "metrics": {
      "totalOrders": 248,
      "grossRevenue": 482500.00,
      "totalAdvanceCollected": 37200.00,
      "deliveredOrders": 218,
      "rtoReturnedOrders": 12,
      "cancelledOrders": 18,
      "rtoRatePercent": 4.84,
      "deliverySuccessRatePercent": 87.90
    }
  },
  "meta": {
    "correlationId": "corr_kpi_01",
    "timestamp": "2026-11-11T09:06:00.000Z"
  }
}
```

---

#### 3.10.2 Courier Remittance Discrepancy & Overcharge Audit
* **HTTP Method:** `GET`
* **Path:** `/api/v1/reports/remittance-audit`
* **Authentication:** Bearer JWT — `ADMIN`, `OWNER`
* **Rate Limit:** 30 req/min
* **Query Parameters:** `dateFrom`, `dateTo` (ISO-8601 timestamps, optional — defaults to current month)
* **Description:** Identifies delivered parcels where courier bank payout differs from expected COD minus delivery fee.

**Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "unreconciledCount": 1,
    "totalDiscrepancyAmount": -120.00,
    "discrepancies": [
      {
        "consignmentRowId": "e5f6a7b8-c9d0-1234-ef01-345678901234",
        "orderId": "c3d4e5f6-a7b8-9012-cdef-123456789012",
        "courierName": "STEADFAST",
        "consignmentId": "ST-99881234",
        "codToCollect": 2770.00,
        "deliveryCharge": 70.00,
        "expectedPayout": 2700.00,
        "remittedAmount": 2580.00,
        "discrepancy": -120.00,
        "reason": "Unexpected weight slab surcharge applied by carrier"
      }
    ]
  },
  "meta": {
    "correlationId": "corr_remit_01",
    "timestamp": "2026-11-11T09:07:00.000Z"
  }
}
```

---

## 4. Standard HTTP Error Codes & Client Contract

```
+-------+------------------------------+-----------------------------------------------------------+
| HTTP  | Application Error Code       | Meaning & Suggested Client Action                         |
+-------+------------------------------+-----------------------------------------------------------+
| `400` | `VALIDATION_FAILED`          | Input payload failed Zod schema validation (check details)|
| `401` | `UNAUTHORIZED`               | Missing or expired JWT Bearer token / Invalid signature   |
| `401` | `INVALID_CREDENTIALS`        | Email or password incorrect                               |
| `403` | `FORBIDDEN_ROLE`             | Staff account lacks required RBAC permission              |
| `403` | `TENANT_SUSPENDED`           | Merchant billing account is suspended (`IsActive = 0`)    |
| `404` | `RESOURCE_NOT_FOUND`         | Requested entity (Order, SKU, Customer) does not exist    |
| `409` | `DUPLICATE_ENTITY`           | Unique constraint violation (e.g. TrxID, SKU, OrderNumber)|
| `409` | `CONCURRENCY_STOCK_DEPLETED` | Inventory was taken by a concurrent online or POS checkout|
| `409` | `CONCURRENCY_CONFLICT_RETRY` | DB deadlock detected; client should retry after backoff   |
| `409` | `INVALID_TRANSITION`         | Order status transition not permitted by state machine    |
| `426` | `UPGRADE_REQUIRED`           | POS terminal client version too old; upgrade firmware     |
| `429` | `RATE_LIMIT_EXCEEDED`        | Too many requests; retry after specified backoff window    |
| `500` | `INTERNAL_SERVER_ERROR`      | Unhandled server exception (track via correlationId)      |
| `500` | `DEADLOCK_MAX_RETRY_EXCEEDED`| All deadlock retry attempts exhausted; retry manually     |
| `502` | `COURIER_GATEWAY_TIMEOUT`    | Upstream carrier API unreachable; enqueued to retry DLQ   |
+-------+------------------------------+-----------------------------------------------------------+
```

---

## 5. API Versioning Strategy & Deprecation Lifecycle

To guarantee forward and backward compatibility across web dashboards, physical POS terminals, and third-party integrations, the platform implements a strict semantic versioning and lifecycle deprecation governance model.

### 5.1 Versioning Architecture & Rules
1. **URI Path Prefixing (Primary Version Identifier):**
   * All stable production endpoints are pinned with a major version prefix: `/api/v1/...`
   * Breaking changes (e.g., removing a field, altering a type, changing default business logic) are NEVER introduced within the same major version.
   * Breaking changes necessitate the creation of a new URI root: `/api/v2/...`

2. **Backward-Compatible Minor/Patch Evolution:**
   * Adding new optional request fields, new response fields, or new standalone endpoints does NOT increment the URI path version.
   * Clients MUST configure their JSON parsers to ignore unknown properties (`ignoreUnknownKeys = true` or standard JavaScript object destructuring).

3. **POS Terminal Client Version Header:**
   * Physical POS terminals and mobile listener apps transmit their client build version via header:
     ```http
     x-client-version: 1.4.2
     x-client-platform: POS_DESKTOP_ELECTRON
     ```
   * The API gateway validates compatibility. If an unsupported legacy client connects, the gateway returns HTTP 426 (`UPGRADE_REQUIRED`) with error code `UPGRADE_REQUIRED`.

### 5.2 Deprecation Governance & Sunset Workflow
When an API version or specific endpoint is scheduled for retirement, the following lifecycle applies:

```mermaid
flowchart LR
    Active["1. Active (v1)<br/>Production Standard"] --> Deprecated["2. Deprecated<br/>Warning Headers Active<br/>(Min. 6 Months Notice)"]
    Deprecated --> Sunset["3. Sunset Window<br/>Simulated Faults / Chaos<br/>(Final 30 Days)"]
    Sunset --> Retired["4. Retired / Shutdown<br/>Returns HTTP 410 Gone"]
```

1. **Deprecation Response Headers:**
   Every request to a deprecated endpoint includes standard IETF deprecation headers:
   ```http
   Deprecation: @1767225600
   Sunset: Wed, 01 Jul 2027 00:00:00 GMT
   Link: <https://docs.nabafashion.com/migration/v2>; rel="successor-version"
   ```
2. **Merchant Communication & Observability:**
   * The API monitoring layer tracks call volume on deprecated endpoints by `TenantId`.
   * Automated email alerts and in-app dashboard warning badges notify merchants still operating on legacy integrations.
3. **End of Life (HTTP 410 Gone):**
   Once the sunset date passes, the endpoint returns:
   ```json
   {
     "success": false,
     "error": {
       "code": "API_VERSION_RETIRED",
       "message": "API v1 has been permanently retired. Please migrate to v2.",
       "details": [{ "migrationGuideUrl": "https://docs.nabafashion.com/migration/v2" }]
     },
     "meta": {
       "correlationId": "corr_sunset_912",
       "timestamp": "2027-07-01T00:00:01.000Z"
     }
   }
   ```

---

## 6. End-to-End Error Handling Architecture & Pipeline

The error handling architecture ensures that **no unhandled exception ever crashes the Node.js event loop**, **no internal database stack traces or credentials leak to the client**, and **every error is traceable end-to-end via a unique `correlationId`**.

### 6.1 Error Classification & Hierarchy

All domain, validation, and infrastructure errors inherit from an abstract base class `AppError`:

```
+--------------------------------------------------------------------------------------------------------+
|                                    APPLICATION ERROR TAXONOMY                                          |
+----+-----------------------------+------------+---------------------------+----------------------------+
| #  | Error Class                 | HTTP Status| Error Code                | Typical Source             |
+----+-----------------------------+------------+---------------------------+----------------------------+
| E1 | `ValidationError`           | 400        | `VALIDATION_FAILED`       | Zod DTO schema mismatch    |
| E2 | `AuthenticationError`       | 401        | `UNAUTHORIZED`            | Expired JWT / Bad signature|
| E3 | `ForbiddenError`            | 403        | `FORBIDDEN_ROLE`          | RBAC permission insuffic.  |
| E4 | `NotFoundError`             | 404        | `RESOURCE_NOT_FOUND`      | Missing Order/SKU/Customer |
| E5 | `ConflictError`             | 409        | `DUPLICATE_ENTITY`        | Unique constraint violation|
| E6 | `ConcurrencyStockError`     | 409        | `CONCURRENCY_STOCK_DEPLETED`| Pessimistic lock conflict |
| E7 | `RateLimitError`            | 429        | `RATE_LIMIT_EXCEEDED`     | Token bucket exhausted     |
| E8 | `UpstreamCourierError`      | 502        | `COURIER_GATEWAY_TIMEOUT` | Steadfast/Pathao API drop  |
| E9 | `InternalServerError`       | 500        | `INTERNAL_SERVER_ERROR`   | Unexpected runtime except. |
+----+-----------------------------+------------+---------------------------+----------------------------+
```

### 6.2 Global Error Handling Middleware (Express Pipeline)

```typescript
// src/core/middlewares/error.middleware.ts
import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/app.error';
import { logger } from '../utils/logger';

export const globalErrorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const correlationId = (req.headers['x-correlation-id'] as string) || `corr_${Date.now()}`;
  const timestamp = new Date().toISOString();

  // 1. Handle Zod DTO Validation Errors (always first — before AppError check)
  if (err instanceof ZodError) {
    const formattedDetails = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      issue: issue.message,
    }));

    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_FAILED',
        message: 'The submitted request payload failed schema validation.',
        details: formattedDetails,
      },
      meta: { correlationId, timestamp },
    });
  }

  // 2. Handle ALL Known Operational Domain Errors (AppError subclasses — includes ConcurrencyStockError)
  //    ConcurrencyStockError extends AppError, so it is caught here BEFORE the raw MSSQL 1205 check below.
  if (err instanceof AppError) {
    logger.warn({
      message: err.message,
      code: err.code,
      correlationId,
      tenantId: req.tenantId,
      path: req.originalUrl,
      method: req.method,
    });

    return res.status(err.httpStatusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details || [],
      },
      meta: { correlationId, timestamp },
    });
  }

  // 3. Handle Raw SQL Server Deadlock Errors (MSSQL Error Number 1205)
  //    Only reached if the deadlock was NOT wrapped in a ConcurrencyStockError by the repository layer.
  if ((err as any).number === 1205) {
    logger.error({
      message: 'SQL Server Deadlock Encountered during concurrent execution',
      correlationId,
      tenantId: req.tenantId,
    });

    return res.status(409).json({
      success: false,
      error: {
        code: 'CONCURRENCY_CONFLICT_RETRY',
        message: 'A temporary transaction concurrency conflict occurred. Please retry your request.',
        details: [],
      },
      meta: { correlationId, timestamp },
    });
  }

  // 4. Handle Unhandled Internal Exceptions (PII / DB Stack Masking)
  logger.error({
    message: 'Unhandled Exception Detected',
    error: err.message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
    correlationId,
    tenantId: req.tenantId,
    path: req.originalUrl,
  });

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected internal error occurred. Our engineering team has been alerted.',
      details: [],
    },
    meta: { correlationId, timestamp },
  });
};
```

### 6.3 Deadlock Retry & Resilient Execution Pattern
For transactional operations sensitive to high concurrency (such as physical POS counters and flash-sale chat orders competing for the same SKU variant), the data access layer wraps transactions in a retry handler:

```typescript
// src/database/repository.base.ts
import { InternalServerError } from '../errors/app.error';

export async function withDeadlockRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3
): Promise<T> {
  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      return await operation();
    } catch (error: any) {
      attempt++;
      // MSSQL Error 1205: Transaction was deadlocked on lock resources
      if (error?.number === 1205 && attempt < maxRetries) {
        // Exponential backoff with randomized jitter (50ms - 200ms)
        const jitter = Math.floor(Math.random() * 150) + 50;
        const delay = Math.pow(2, attempt) * jitter;
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }
  // Throw a typed AppError so it is caught by the global error handler at step 2
  throw new InternalServerError(
    'All deadlock retry attempts have been exhausted. Please retry your request.',
    'DEADLOCK_MAX_RETRY_EXCEEDED'
  );
}
```

### 6.4 Client-Side Error Handling Best Practices (Summary for Frontend / POS)
1. **Always inspect `error.code` rather than parsing error message strings:** UI logic and translations MUST branch on the deterministic `error.code` (e.g. `'CONCURRENCY_STOCK_DEPLETED'`, `'VALIDATION_FAILED'`).
2. **Display `correlationId` in error toasts:** When displaying a generic failure toast to merchant staff, include the `correlationId` (e.g. *"Error Ref: corr_c8f2a1b9"*). This allows customer support and developers to locate the exact request trace in Winston/Loki logs within seconds.
3. **Idempotent Retry for POS Offline Buffer:** POS terminals replaying offline sales from IndexedDB MUST include `x-idempotency-key: {terminalId}-{receiptId}` to prevent duplicate orders if an HTTP timeout occurs midway.
4. **Handle `CONCURRENCY_STOCK_DEPLETED` gracefully:** The UI MUST NOT auto-retry on `409 CONCURRENCY_STOCK_DEPLETED` — instead, refresh the product stock and prompt the user to adjust quantity or select an alternative SKU.
5. **Handle `UPGRADE_REQUIRED` (426):** POS terminal software MUST check for `426` responses and display a mandatory firmware update prompt, blocking further operation until updated.
