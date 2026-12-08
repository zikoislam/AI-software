# Product Requirements Document (PRD)

## Omnichannel F-Commerce SaaS & Operations Engine

**Document Version:** 1.2.0 (Post-Architecture Audit: Stack Aligned to MSSQL + Express.js + Next.js)  
**Status:** Approved for Implementation (Post Senior BA & Product Audit)  
**Target Market:** Bangladesh E-Commerce & F-Commerce Ecosystem  
**Audit Report:** [prd analysis.md](file:///d:/AI%20Software/prd%20analysis.md)  
**Reference Architecture:** [Idia.md](file:///d:/AI%20Software/Idia.md)  

---

## 1. Project Overview

### 1.1 Executive Summary
The **Omnichannel F-Commerce SaaS & Operations Engine** is a high-performance, fault-tolerant, multi-tenant B2B SaaS platform engineered specifically for social commerce (Facebook-first and WhatsApp-first) businesses and hybrid retail merchants in Bangladesh. 

Social commerce in Bangladesh accounts for a substantial volume of consumer commerce, yet merchant workflows remain overwhelmingly manual, fragmented, and vulnerable to systemic failures. Businesses face massive webhook drops during marketing spikes, unstandardized conversational customer inputs (addresses and phone numbers in English, Bangla, and Banglish), severe Cash-on-Delivery (COD) fraud resulting in high Return-to-Origin (RTO) rates, third-party courier API downtimes, and stock desynchronization between physical retail POS systems and online chat channels.

This platform bridges conversational engagement with enterprise-grade operational reliability through an **event-driven orchestration engine**, **deterministic data sanitization**, **AI guardrails**, **automated Mobile Financial Services (MFS) reconciliation**, and **atomic inventory locking** under strict multi-tenant data isolation.

### 1.2 Product Vision & Mission
* **Vision:** To become the operating system for conversational and omnichannel commerce in South Asia, turning chaotic chat inquiries into deterministic, fraud-resistant, automatically dispatched revenue.
* **Mission:** Eliminate manual order entry, reduce COD Return-to-Origin (RTO) rates by over 50%, prevent inventory overselling, and insulate merchants from external API downtimes (Meta and local courier networks).

### 1.3 Key Problem Statements
1. **Meta Webhook Drops & Surges:** Flash sales and marketing live streams cause sudden spikes in inbound messages. Synchronous API processing causes webhook timeout drops by Meta (>2000ms latency), leading to lost customer leads and duplicate notifications.
2. **Unstructured Regional Data:** Bangladeshi customers communicate via informal Bangla, English, and phonetic Banglish. Addresses lack postal codes, and phone numbers are submitted in non-standardized formats (`017...`, `+88017...`, `৮৮০১৭...`).
3. **High COD Fraud & RTO Loss:** 80%+ of transactions rely on Cash-on-Delivery. Merchants bear non-refundable courier shipping fees (BDT 60–150 per failed parcel) when fake, impulse, or duplicate orders are returned.
4. **Third-Party Courier Outages:** Local couriers (Steadfast, Pathao, RedX) experience frequent API throttling, timeouts, and network drops, resulting in lost order updates and untracked parcels.
5. **Inventory Desynchronization:** Retailers operating physical stores alongside Facebook pages sell the same physical inventory through legacy POS and online chat, causing stockouts, cancellations, and customer dissatisfaction.
6. **Uncontrolled AI Risks:** Generic LLM implementations risk hallucinating unauthorized discounts, incorrect inventory quantities, or making invalid database updates.

### 1.4 Master Solution Strategy
* **Decoupled Asynchronous Ingestion:** Meta webhooks respond with HTTP 200 OK under 200ms into a message queue (BullMQ/Redis or RabbitMQ) for reliable background execution.
* **Deterministic Sanitation Pipeline:** Regex normalization converts regional phone variants to E.164 standard; rule-based NLP extracts District, Thana, Zone, and Landmarks.
* **Risk & Fraud Scoring Engine:** Dynamic calculation ($0–100\%$) based on delivery history, past cancellation rate, and community blacklists, enforcing advance shipping fees for high-risk profiles.
* **MFS Auto-Reconciliation:** Autonomous SMS/TrxID verification matching bKash and Nagad payments to pending orders.
* **Atomic Multi-Tenant Architecture:** Microsoft SQL Server Row-Level Security (RLS) via `SESSION_CONTEXT` ensuring strict tenant isolation, combined with pessimistic row-level locks (`WITH (UPDLOCK, ROWLOCK)`) preventing stock discrepancies.
* **DLQ with Exponential Backoff:** Resilient courier integration ensuring zero lost booking actions during courier platform downtimes.
* **Read-Only RAG AI Architecture:** Context retrieval without write permissions to prevent hallucinated pricing or unauthorized database mutations.

---

## 2. Target Users & Customer Personas

```
+---------------------------------------------------------------------------------------+
|                                TARGET USER PERSONAS                                   |
+--------------------------+-----------------------------+------------------------------+
| 1. F-Commerce Merchant   | 2. Operations / Dispatcher  | 3. Hybrid Retailer (POS)     |
| (Founder / Page Admin)   | (Fulfillment & CS Team)     | (Store + Online Merchant)    |
| - High order volume      - COD verification & packing  - Physical shop + Social page  |
| - Drowning in chat DMs   - Fraud filtering & dispatch  - Double-selling & stock desync|
| - High RTO margin loss   - Courier tracking & claims   - Split inventory headaches    |
+--------------------------+-----------------------------+------------------------------+
|                        4. End-Consumer (Chat Shopper)                                 |
|                        - Buys via Messenger / WhatsApp                                |
|                        - Speaks Bangla / Banglish; Pays COD or bKash / Nagad          |
+---------------------------------------------------------------------------------------+
```

### 2.1 Persona 1: F-Commerce Page Owner / Entrepreneur ("The Scaling Seller")
* **Profile:** Operates a fashion, electronics, or beauty brand with 50–500 orders/day primarily through Facebook Page and Instagram.
* **Pain Points:**
  * Spends 6+ hours daily manually reading chat messages, collecting addresses, and typing order details into spreadsheets.
  * Loses 15–30% of gross margin on returned parcels due to fake or unverified COD orders.
  * Misses high-intent buyers during live streams or Facebook ad spikes due to message overload.
* **Goals:**
  * Automate checkout from conversation to dispatch.
  * Eliminate fake orders and reduce RTO costs.
  * Connect directly to couriers and track deliveries in one single dashboard.

### 2.2 Persona 2: Operations & Logistics Manager ("The Dispatcher")
* **Profile:** Responsible for order verification, packaging, MFS payment matching, and courier manifests in small-to-medium fulfillment teams.
* **Pain Points:**
  * Manual verification of bKash/Nagad Transaction IDs (TrxID) via personal phone SMS logs.
  * Inconsistent address data causing delivery boys to call repeatedly or fail deliveries.
  * Repetitive manual copy-pasting of orders into courier merchant portals (Steadfast, Pathao, RedX).
* **Goals:**
  * Automatic matching of TrxIDs to pending orders.
  * Single-click or automated courier parcel creation with verified district and thana tagging.
  * Automated tracking updates pushed directly to the customer in Messenger/WhatsApp.

### 2.3 Persona 3: Hybrid Storefront & POS Manager ("The Retailer")
* **Profile:** Operates 1–3 physical retail shops (using legacy SQL or MongoDB POS systems) while aggressively expanding an online social commerce storefront.
* **Pain Points:**
  * An item sold at the physical counter is simultaneously purchased by a Facebook Messenger buyer, causing embarrassing stockouts and refund overhead.
  * Manually adjusting inventory across POS and Facebook spreadsheets daily.
* **Goals:**
  * Real-time bidirectional inventory synchronization between physical store POS and social media channels.
  * Atomic stock reservation the moment an online or offline cart checkout initiates.

### 2.4 Persona 4: Online Consumer in Bangladesh ("The Chat Shopper")
* **Profile:** Everyday consumer buying lifestyle items through Facebook Messenger or WhatsApp.
* **Behaviors & Expectations:**
  * Provides conversational, unstructured delivery instructions: *"Dhanmondi road 27 er mathay, yellow showroom er opposite e pathan, phone: 0171XXXXXXX"*.
  * Expects immediate response 24/7; switches to a competitor if unanswered within 5 minutes.
  * Prefers COD or paying the courier fee upfront via bKash/Nagad.
* **Goals:**
  * Quick, frictionless order placement directly inside the chat window without forcing external web app redirects.

---

## 3. Core Features & Functional Requirements (Updated)

### 3.1 Feature 1: Inbound Surge Control & Webhook Ingestion Engine
* **Objective:** Ingest 100% of Meta webhooks without dropping requests or triggering Meta retry storms during promotional spikes.
* **Key Capabilities:**
  * **Immediate Acknowledgement:** API Gateway intercepts incoming webhooks from **Facebook Messenger** (Phase 1) and **WhatsApp Business Cloud API** (Phase 3), pushing raw payloads directly into an in-memory queue (BullMQ/Redis) and replying with an HTTP 200 OK within 200ms.
  * **Asynchronous De-duplication:** Deduplicates incoming event IDs using Redis sliding-window TTL caching (prevents duplicate processing from Meta retry bursts).
  * **Tenant Identification:** Maps incoming Page IDs and WhatsApp Phone Number IDs to their corresponding `tenant_id` before downstream dispatching.

### 3.2 Feature 2: Data Normalization & Regional Sanitization Pipeline
* **Objective:** Convert noisy conversational customer inputs into standardized, dispatch-ready database records.
* **Key Capabilities:**
  * **Phone Number Normalizer:** Detects and extracts numbers in English or Bangla numerals (`০, ১, ২...`) and formats them to E.164 standard (`+88017XXXXXXXX`).
  * **NLP Address Parser:** Deconstructs free-text into District, Thana / Upazila, Zone / Post Code, and Street / Landmark against the Bangladesh Postal Registry.

```
Unstructured Input:
"amar shari ta pathan, road 4, house 12, dhanmondi, dhaka. phone ০১৭xxxxxxxx"
                                 │
                                 ▼ [Sanitization Pipeline]
Standardized Order Record:
{
  "customer_phone": "+88017XXXXXXXX",
  "district": "Dhaka",
  "thana": "Dhanmondi",
  "customer_address": "House 12, Road 4, Dhanmondi, Dhaka",
  "valid_contact": true
}
```

### 3.3 Feature 3: Fraud Prevention & COD Risk Scoring Engine (Enhanced)
* **Objective:** Minimize Return-to-Origin (RTO) rates by quantifying delivery risk and enforcing verification protocols.
* **Key Capabilities:**
  * **Dynamic Risk Index ($0-100\%$):** Evaluates historical delivery success rate across courier networks, past cancellation history, communal blacklists, and location reliability.
  * **Dynamic Risk Tier Actions:**
    * **Low Risk ($< 30\%$):** Direct automated order confirmation and instant courier dispatch.
    * **Medium Risk ($30\% - 65\%$):** Triggers dynamic verification: In Phase 2, flags for **One-Click Manual CSR Call Verification**; in Phase 3, automates via **Dynamic WhatsApp OTP** or **Automated IVR Voice Verification Call** (*"Press 1 to confirm your order"*).
    * **High Risk ($> 65\%$):** Halts automatic courier booking and requires advance delivery fee payment (BDT 100–150 via bKash/Nagad) before consignment creation.
  * **Return Reason Categorization:** Categorizes RTO instances (e.g., Customer Unreachable, Refused at Doorstep, Fake Order, Delivery Delayed) to auto-adjust customer risk profiles for future interactions.

### 3.4 Feature 4: MFS Payment Auto-Reconciliation & Mobile-First Flow (Enhanced)
* **Objective:** Automate bKash/Nagad payment matching and eliminate checkout drop-offs on mobile chat sessions.
* **Key Capabilities:**
  * **Mobile-First Conversational Payment Flow:**
    * **1-Tap App Deep-Link:** Generates direct intent URLs (`bKash://` / payment gateway token) allowing mobile shoppers to complete payment within their installed MFS app with a single tap.
    * **1-Tap Copyable Payload:** Provides one-click copyable Merchant Account Number, Payable Amount, and Reference String directly in chat.
    * **Desktop Dynamic QR:** Generates order-specific dynamic QR codes for customers browsing on desktop web.
  * **Deterministic TrxID Matching:** Ingests SMS notifications (via merchant Android listener) or official MFS webhooks to match `amount`, `sender_phone`, and `trx_id` against pending orders, auto-transitioning status from `PENDING_PAYMENT` to `PAID`.
  * **Fee Split & Cash-Out Calculation:** Automatically calculates MFS cash-out charges (1.45% - 1.85%) or advance delivery fee splits for clean financial ledgers.

### 3.5 Feature 5: Multi-Tenant Data Isolation & Atomic Inventory Engine
* **Objective:** Enforce multi-tenant data privacy and eliminate overselling across physical and digital storefronts.
* **Key Capabilities:**
  * **Microsoft SQL Server Row-Level Security (RLS):** Data segregation enforced at database layer via `sp_set_session_context` / `SESSION_CONTEXT(N'TenantId')` across all tenant-scoped tables.
  * **Pessimistic Stock Locking:** Utilizes `SELECT StockQuantity FROM ProductVariants WITH (UPDLOCK, ROWLOCK) WHERE Id = @VariantId` during order creation concurrency to guarantee zero negative stock incidents across online and POS checkouts.
  * **Variant Architecture:** Fully supports multi-attribute SKUs (Size, Color, Material) linked to parent product records.

### 3.6 Feature 6: Resilient Courier Integration, Routing & Remittance (Enhanced)
* **Objective:** Guarantee reliable consignment booking, eliminate weight penalties, automate warehouse packing, and reconcile courier cash remittances.
* **Key Capabilities:**
  * **Unified Courier API Adapter:** Integrates with Steadfast, Pathao, and RedX through a single internal standard.
  * **Smart Rule-Based Courier Routing:** Automatically routes consignments based on destination and package profile:
    * *Dhaka Metro:* Routes to Pathao / Paperfly for fastest intraday SLA.
    * *Outside Dhaka / Sub-district (Upazila):* Routes to Steadfast for maximum rural coverage.
    * *Heavy Weight ($>2\text{ kg}$):* Routes to carrier with lowest incremental kg slab.
  * **DLQ with Exponential Backoff:** Retries failed courier requests ($1\text{ min} \rightarrow 5\text{ mins} \rightarrow 15\text{ mins} \rightarrow 1\text{ hour}$) during third-party API downtimes with token-bucket rate limiting.
  * **Thermal Label & Packing Manifest Generation (Phase 2):** Auto-generates standard 4x6" courier-compliant thermal barcode stickers and aggregated carrier handover manifests for warehouse packing.
  * **Weight & Dimension Guard:** Transmits pre-validated product dimensions and dead weight during API booking, preventing couriers from charging arbitrary weight penalty fees.
  * **Courier COD Remittance & Financial Reconciliation:** Ingests courier disbursement statements (CSV/API remittance webhooks), reconciling collected COD cash against bank payouts while auditing delivery fees, 1% COD charges, and weight adjustments.
  * **Exchange & Partial Delivery Support:** Supports consignment lifecycles for doorstep exchanges and partial acceptance (customer accepts 1 of 2 items).

### 3.7 Feature 7: AI Guardrail Engine (Read-Only RAG Chatbot)
* **Objective:** Deliver 24/7 automated sales conversion without risking pricing or database integrity.
* **Key Capabilities:**
  * **Contextual Vector Retrieval:** Couples Qdrant/ChromaDB embeddings with GPT-4o / Claude 3.5 Sonnet for product catalog inquiries and sizing checks.
  * **Strict Read-Only Guardrails:** Prevents unauthorized price edits, unapproved discount issuance, or direct SQL mutations.

### 3.8 Feature 8: Offline-First Hybrid POS & Omnichannel Synchronization (Enhanced)
* **Objective:** Synchronize retail store stock with social sales channels in real-time with offline tolerance.
* **Key Capabilities:**
  * **Offline-First POS Sync:** Maintains local sales logs in **IndexedDB** (browser/native client) during internet outages and auto-flushes buffered transactions to **Microsoft SQL Server** immediately upon reconnection.
  * **Bi-directional Inventory Worker:** Instantly updates stock levels across all digital channels when an item is scanned and sold at a physical counter.

---

## 4. User Journeys & End-to-End Workflows

### 4.1 Automated Chat-to-Order Flow
```
User In Messenger/WhatsApp             Platform Orchestrator                     PostgreSQL & Courier
           │                                      │                                       │
           ├── Send product inquiry ─────────────►│                                       │
           │                                      ├── [RAG Agent identifies SKU & price]  │
           │◄── Product details & price ──────────┤                                       │
           │                                      │                                       │
           ├── "I want to buy, address..." ──────►│                                       │
           │                                      ├── [Regex & NLP Parser extracts info]  │
           │                                      ├── [Fraud Risk Scoring Check]          │
           │                                      ├── [Pessimistic Inventory Lock] ──────►│ (WITH UPDLOCK, ROWLOCK)
           │                                      │                                       │ Stock decremented
           │◄── Order Confirmed Summary ──────────┤                                       │
           │                                      ├── [Dispatch to Courier via DLQ] ─────►│ Consignment Created
           │◄── Tracking link dispatched ─────────┤                                       │
```

### 4.2 High-Risk COD Prevention Flow
1. Customer requests order placement via Cash on Delivery.
2. System evaluates phone number against RTO historical database; risk score evaluates to $78\%$ (High Risk).
3. System halts automatic courier booking and sends automated payment request in chat:
   > *"Thank you for your order! Due to delivery verification, please pay the delivery fee of BDT 120 via bKash/Nagad to confirm your booking."*
4. Customer submits bKash TrxID; MFS Auto-Reconciliation verifies payment.
5. Order transitions to `CONFIRMED` and dispatches to courier pipeline.

---

## 5. Technical Architecture & Database Blueprint

### 5.1 Architecture Diagram (Confirmed Stack)

> [!IMPORTANT]
> Canonical production topology. Full diagram in [Architecture.md Section 1](file:///d:/AI%20Software/Architecture.md).

`
+----------------------------------------------------------------------+
|                        EDGE LAYER                                    |
|       Cloudflare CDN + WAF (DDoS Shield, SSL 1.3, Rate Limiting)    |
+----------------------------------------------------------------------+
                               |
+----------------------------------------------------------------------+
|            Cloud Load Balancer (AWS ALB / Azure AGW)                |
|   /api/*  -->  Express.js Backend      /*  -->  Next.js 15 App      |
+----------------------------------------------------------------------+
         |                                                |
+---------------------+                       +---------------------+
| BACKEND: WEB ROLE   |                       | FRONTEND: Next.js15 |
| Express.js (TS)     |                       | Merchant Dashboard  |
| - Webhook Receiver  |                       | 4x6 Label Printer   |
| - REST API (JWT)    |                       | Analytics & KPIs    |
| - DTO Validation    |                       +---------------------+
+---------------------+
         |
         Enqueues async workloads via Redis BullMQ
         |
+---------------------+
| BACKEND: WORKER ROLE|
| BullMQ Workers (TS) |
| - NLP / Sanitization|
| - Fraud Scoring     |
| - Courier DLQ Retry |
| - MFS SMS Matcher   |
| - AI Vector Sync    |
+---------------------+
         |
+--------+---------+-----------+----------+
|        |         |           |          |
MSSQL  Redis 7.x  Qdrant   IndexedDB   SMS GW
2022   (BullMQ)  (Vector   (Browser    (SSL
(RLS)  (Cache)   DB / RAG)  POS Buf)   Wireless)
`

### 5.2 Multi-Tenant Database Schema (PostgreSQL with Row-Level Security)
```sql
-- Enable Row Level Security (RLS) Comprehensive Production Blueprint

-- 1. Tenants Table
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    domain VARCHAR(255) UNIQUE,
    subscription_tier VARCHAR(50) DEFAULT 'STANDARD',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Master Product Catalog
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Product Variants & Atomic Stock (SKUs)
CREATE TABLE product_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL, -- e.g. "Size XL - Black"
    size VARCHAR(50),
    color VARCHAR(50),
    price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    stock_quantity INT NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    weight_kg NUMERIC(6, 3) DEFAULT 0.500,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_variant_sku UNIQUE (tenant_id, sku)
);

-- 4. Orders Master Table
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    order_number VARCHAR(50) NOT NULL,
    customer_name VARCHAR(150),
    customer_phone VARCHAR(20) NOT NULL,
    customer_address TEXT NOT NULL,
    district VARCHAR(100) NOT NULL,
    thana VARCHAR(100) NOT NULL,
    subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
    delivery_fee NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
    advance_paid NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (advance_paid >= 0),
    cod_amount NUMERIC(12, 2) NOT NULL CHECK (cod_amount >= 0),
    status VARCHAR(50) DEFAULT 'PENDING',
    risk_score INT DEFAULT 0 CHECK (risk_score BETWEEN 0 AND 100),
    verification_type VARCHAR(50) DEFAULT 'NONE', -- 'NONE', 'MANUAL_CALL', 'OTP', 'IVR'
    rto_reason VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_order_number UNIQUE (tenant_id, order_number)
);

-- 5. Order Line Items (Relational Linking for Atomic Deductions)
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Courier Consignments & Remittance Tracking
CREATE TABLE courier_consignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    courier_name VARCHAR(50) NOT NULL, -- 'STEADFAST', 'PATHAO', 'REDX'
    consignment_id VARCHAR(100) NOT NULL,
    tracking_code VARCHAR(100),
    weight_kg NUMERIC(6, 3) NOT NULL,
    delivery_charge NUMERIC(12, 2) NOT NULL,
    cod_to_collect NUMERIC(12, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'BOOKED',
    remittance_status VARCHAR(50) DEFAULT 'UNPAID', -- 'UNPAID', 'RECONCILED', 'DISCREPANCY'
    remitted_amount NUMERIC(12, 2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_consignment UNIQUE (tenant_id, consignment_id) -- Prevents DLQ duplicate bookings
);

-- 7. Mobile Financial Services (MFS) Transactions
CREATE TABLE mfs_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
    gateway VARCHAR(50) NOT NULL, -- 'BKASH', 'NAGAD'
    trx_id VARCHAR(100) NOT NULL,
    sender_phone VARCHAR(20) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    fee_deducted NUMERIC(12, 2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'UNMATCHED', -- States: UNMATCHED -> CONFIRMED | DISPUTED | REFUNDED
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_trx UNIQUE (tenant_id, trx_id)
);

-- 8. Meta Page / WhatsApp Number to Tenant Mapping
CREATE TABLE tenant_page_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    platform VARCHAR(20) NOT NULL,           -- 'FACEBOOK' | 'WHATSAPP'
    platform_page_id VARCHAR(255) NOT NULL,  -- FB Page ID or WA Phone Number ID
    page_access_token TEXT NOT NULL,         -- Encrypted page-level token
    is_active BIT DEFAULT 1,                 -- Note: BIT syntax for conceptual ref
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_platform_page UNIQUE (platform, platform_page_id)
);

-- 9. Users / Merchant Authentication
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,     -- bcrypt (rounds=12)
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(50) DEFAULT 'STAFF',        -- 'OWNER' | 'ADMIN' | 'OPERATIONS' | 'STAFF'
    is_active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_email UNIQUE (tenant_id, email)
);

-- 10. Customer Risk Profiles & Communal Blacklist
CREATE TABLE customer_risk_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    phone VARCHAR(20) NOT NULL,              -- E.164 normalized (+88017XXXXXXXX)
    total_orders INT DEFAULT 0,
    successful_deliveries INT DEFAULT 0,
    cancelled_orders INT DEFAULT 0,
    rto_count INT DEFAULT 0,
    last_risk_score INT DEFAULT 0 CHECK (last_risk_score BETWEEN 0 AND 100),
    is_global_blacklisted BOOLEAN DEFAULT FALSE,
    blacklist_reason VARCHAR(255),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_phone_risk UNIQUE (tenant_id, phone)
);

-- 11. OTP / IVR Verification Sessions
CREATE TABLE otp_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES orders(id),
    phone VARCHAR(20) NOT NULL,
    otp_code_hash VARCHAR(64) NOT NULL,      -- SHA-256 of OTP (never store plain)
    method VARCHAR(20) NOT NULL,             -- 'IVR' | 'WHATSAPP_OTP' | 'SMS_OTP'
    status VARCHAR(20) DEFAULT 'PENDING',    -- PENDING | VERIFIED | EXPIRED | FAILED
    attempts INT DEFAULT 0,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable Row Level Security (RLS) on all tables
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE courier_consignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE mfs_transactions ENABLE ROW LEVEL SECURITY;

-- Dynamic Tenant Isolation Policies
CREATE POLICY product_isolation ON products FOR ALL 
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY variant_isolation ON product_variants FOR ALL 
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY order_isolation ON orders FOR ALL 
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY order_item_isolation ON order_items FOR ALL 
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY courier_isolation ON courier_consignments FOR ALL 
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY mfs_isolation ON mfs_transactions FOR ALL 
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY page_mapping_isolation ON tenant_page_mappings FOR ALL
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY user_isolation ON users FOR ALL
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY risk_profile_isolation ON customer_risk_profiles FOR ALL
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY otp_isolation ON otp_verifications FOR ALL
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- Note: bd_postal_registry and audit_logs are GLOBAL tables (no RLS filter)
```

### 5.3 Technology Stack Summary (Confirmed)

> [!IMPORTANT]
> The confirmed production technology stack is defined below. The canonical DDL schema lives in [Architecture.md §7.1](file:///d:/AI%20Software/Architecture.md). The schema in §5.2 above serves as a conceptual reference — refer to Architecture.md for the production-grade MSSQL DDL.

| Layer | Technology | Notes |
| :--- | :--- | :--- |
| **Edge / CDN** | Cloudflare CDN + WAF | DDoS shield, SSL termination, rate limiting |
| **Load Balancer** | Cloud LB (AWS ALB / Azure AGW) | Path-based routing: /api/* → Backend, /* → Frontend |
| **Frontend** | Next.js 15 (App Router, RSC) | Merchant Admin Dashboard + 4x6 Thermal Label Printer |
| **Backend API** | Express.js (Node.js, TypeScript) | Modular Layered Monolith — stateless web role |
| **Message Queue** | Redis 7.x + BullMQ | Webhook ingestion, DLQ retry, cart TTL |
| **Primary DB** | Microsoft SQL Server 2022 | Row-Level Security via SESSION_CONTEXT, UPDLOCK/ROWLOCK |
| **Vector Store** | Qdrant | Product catalog embeddings for RAG AI Agent |
| **Offline Buffer** | IndexedDB (Browser/PWA) | POS offline sales buffer during internet outages |
| **AI Models** | OpenAI GPT-4o / Claude 3.5 Sonnet | Read-only RAG product consultation |
| **Containerization** | Docker + Docker Compose (dev) / Kubernetes (prod) | Separate Web Role + Worker Role containers |
| **Observability** | Winston (structured JSON logs) + Prometheus + Grafana | Centralized telemetry and APM metrics |

---

## 6. Non-Functional Requirements (NFRs)

| Metric / Dimension | Target Specification | Validation Strategy |
| :--- | :--- | :--- |
| **Webhook Latency** | $< 200\text{ ms}$ response time to Meta webhooks | Load test with k6 simulating 2,000 req/sec |
| **API Throughput** | Capable of processing 10,000 concurrent message events | Horizontal auto-scaling of worker nodes |
| **Tenant Isolation** | Zero cross-tenant data leakage ($100\%$ isolation) | Automated unit & regression tests validating SQL RLS |
| **Inventory Concurrency** | Zero overselling / negative stock under race conditions | Concurrency test with 50 simultaneous checkouts on 1 item |
| **Queue Resilience** | Zero lost order events during courier API downtime | Chaos engineering / mock courier failure simulations |
| **Courier Rate Limiting** | Token-Bucket rate limiting ($\le 30\text{ req/min}$ per carrier API key) | Rate-limiter unit tests simulating batch dispatches |
| **Meta 24-Hr Policy** | 100% compliance using Meta Utility Message Templates for post-24h tracking alerts | Graph API mock tests verifying message template tags |
| **High Availability** | 99.95% system uptime | Redundant multi-AZ deployment with automatic failover |
| **Data Privacy & PII** | Customer phone numbers, addresses, and TrxIDs encrypted at rest via SQL Server **Transparent Data Encryption (TDE)** / **Always Encrypted** (AES-256) | Automated SAST vulnerability scan & DB audit |

---

## 7. Key Performance Indicators (KPIs) & Success Metrics

* **RTO (Return to Origin) Rate:** Reduction of returned COD orders from $>20\%$ down to $<8\%$.
* **Order Processing Time:** Reduction from an average of 15 minutes (manual chat entry) to $<30\text{ seconds}$ (automated ingestion to dispatch).
* **Webhook Drop Rate:** $0.00\%$ dropped webhooks during high-traffic campaign spikes.
* **MFS Reconciliation Match Rate:** $>95\%$ automated TrxID matching without manual human verification.
* **Courier Remittance Discrepancy Detection:** 100% automated detection of courier delivery fee overcharges and weight penalty disputes.
* **Inventory Discrepancy Rate:** $0\%$ overselling incidents between online chat channels and connected physical POS counters.

---

## 8. Phased Implementation Roadmap (Audited & Production-Synchronized)

```
+-----------------------------------------------------------------------------------------------+
|                               PHASED ROLLOUT ROADMAP (v1.1.0)                                 |
+--------------------+-----------------------------+---------------------+----------------------+
| Phase 1: MVP       | Phase 2: Protection & Ops   | Phase 3: Expansion  | Phase 4: Intelligence|
| - Meta Ingestion   | - Phone E.164 & Address NLP | - WhatsApp Cloud API| - Read-Only RAG AI   |
| - BullMQ / Redis   | - Risk Engine (Manual Flag) | - Offline POS Sync  | - Vector Search DB   |
| - Postgres RLS Core| - Mobile MFS Deep Links     | - IVR / OTP Verify  | - Next.js Storefront |
| - Basic OMS Portal | - Courier Integration + DLQ | - Smart Routing     | - Executive Analytics|
|                    | - Thermal Labels & Manifest | - Partial Delivery  | - Courier Audit Tool |
|                    | - Courier Remittance Parser | - Weight Guard      |                      |
+--------------------+-----------------------------+---------------------+----------------------+
```

### Phase 1: Core Engine & Multi-Tenant Ingestion (MVP)
* **Meta Webhook Ingestion Engine** with $<200\text{ ms}$ response acknowledgment.
* **Redis + BullMQ** asynchronous message distribution bus with **24-hour cart session TTL** (sliding window per customer chat PSID).
* **Microsoft SQL Server 2022** with Row-Level Security (RLS) via SESSION_CONTEXT across all tenant-scoped tables.
* **Centralized Merchant Order Management Dashboard**.

### Phase 2: Protection, Operations & Courier Logistics (Fulfillment Ready)
* **Phone E.164 Normalizer** and Bangladesh regional address parsing pipeline (District, Thana, Zone).
* **Fraud Risk Scoring Engine ($0-100\%$)** with dynamic advance fee triggers and **Manual CSR Call Flagging** for medium-risk orders.
* **Mobile-First MFS Payments:** 1-Tap bKash/Nagad deep-link intents, copyable payload strings, desktop Dynamic QR, and automated TrxID SMS/webhook matching.
* **Unified Courier Integration** (Steadfast, Pathao, RedX) with Dead Letter Queue (DLQ) retry backoff and token-bucket rate limiting.
* **Thermal Barcode Label (4x6") & Warehouse Packing Manifest Generation** (Prioritized to unblock physical warehouse packing).
* **Courier COD Remittance & Financial Payout Reconciliation** (Ingests courier disbursement sheets and matches bank deposits).

### Phase 3: Omnichannel Expansion, Automation & Hardware Integrations
* **WhatsApp Cloud API** integration and Meta-approved Utility Message Template engine (24-hour rule compliance).
* **Offline-First POS Integration** using IndexedDB offline buffer and atomic stock sync with Microsoft SQL Server upon reconnection.
* **Dynamic IVR Voice Call / WhatsApp OTP** customer verification for medium-risk automated clearance.
* **Smart Rule-Based Courier Routing** (Dhaka Metro vs. Upazila geographic allocation).
* **Courier Weight & Dimension Guard** integration to dispute and prevent unexpected delivery surcharge penalties.
* **Exchange & Partial Delivery Lifecycle Engine** for doorstep return/replacement handling.

### Phase 4: Business Intelligence, AI & Dynamic Storefront
* **Read-Only RAG AI Chatbot** using Qdrant/ChromaDB vector embeddings and LangChain for 24/7 product consultation.
* **Next.js Dynamic Customer Web Storefront** synced with multi-tenant inventory.
* **Executive Analytics & Audit Dashboard** featuring RTO savings, customer lifetime value (LTV), repeat fraud tracking, and courier fee leakage detection.

---

## 9. Appendix: Assumptions & Out-of-Scope (Non-Goals)

### 9.1 Assumptions
* Merchants possess an active Facebook Page and Meta Developer App with approved permissions (`pages_messaging`, `pages_manage_metadata`).
* Couriers provide valid API credentials (API Key and Secret) for automated consignment generation.
* Merchants have registered accounts with bKash and Nagad for API or SMS-based transaction verification.

### 9.2 Non-Goals (Out of Scope for Initial Releases)
* **Custom Payment Gateway Issuing:** The platform does not operate as an authorized MFS payment gateway; it validates and reconciles transactions through existing merchant APIs and SMS triggers.
* **Physical Fleet Management:** The system integrates with third-party logistics providers (Steadfast, Pathao, RedX) rather than managing independent physical courier fleets and routing trucks.
* **Autonomous AI Pricing Negotations:** The AI agent is explicitly prevented from dynamically discounting products without deterministic pre-configured promotional coupons.



---

## 10. Document Changelog

| Version | Date | Author | Changes |
| :--- | :--- | :--- | :--- |
| **v1.0.0** | Nov 09, 2026 | Product Team | Initial PRD draft based on Idia.md blueprint |
| **v1.1.0** | Nov 10, 2026 | Senior BA Audit | Added order_items, product_variants, courier_consignments, mfs_transactions schema; Mobile MFS deep-link flow; Thermal labels moved to Phase 2; Manual CSR flag for Phase 2 medium-risk; Meta 24-hr NFR; Token-bucket rate limit NFR; Exchange & partial delivery support |
| **v1.2.0** | Nov 11, 2026 | Architecture Sync | Aligned technology stack to confirmed MSSQL + Express.js + Next.js; Removed MongoDB/NestJS/PostgreSQL references; Added Users, CustomerRiskProfiles, TenantPageMappings, OtpVerifications tables; Fixed MfsTransactions status default to UNMATCHED; Added UNIQUE constraint on CourierConsignments; Fixed pessimistic locking syntax to UPDLOCK/ROWLOCK; Fixed POS Sync to IndexedDB (not MongoDB Change Streams); Clarified WhatsApp as Phase 3; Added changelog |

