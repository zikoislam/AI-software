# Senior Product & Business Analyst Audit Report

**Project Title:** Omnichannel F-Commerce SaaS & Operations Engine  
**Analyzed Documents:** [PRD.md](file:///d:/AI%20Software/PRD.md) & [Idia.md](file:///d:/AI%20Software/Idia.md)  
**Lead Reviewers:** Senior Product Manager (Core Architecture) & Principal Business Analyst (E-Commerce Operations)  
**Date:** November 10, 2026  
**Audit Status:** **v1.2.0 — ALL 8 CRITICAL/HIGH ITEMS RESOLVED (Post-Implementation Review)**
**Last Updated:** November 11, 2026 — Cross-document consistency audit complete

---

## 1. Executive Summary & Audit Verdict

The foundational concept presented in `Idia.md` and developed in `PRD.md` addresses the most acute operational bottlenecks in the Bangladesh conversational commerce (F-commerce) space: asynchronous surge handling, address ambiguity, COD fraud/RTO, and inventory race conditions.

However, from an **Enterprise Product Management** and **Field Operations (BA)** perspective, the current PRD exhibits **5 critical architectural mismatches**, **4 missing local functional requirements**, and **3 severe platform compliance risks** that would cause implementation failure or merchant churn if built without revision.

```
+---------------------------------------------------------------------------------------+
|                                    AUDIT SCORECARD                                    |
+--------------------------+-------------+----------------------------------------------+
| Dimension                | Grade (A-F) | Status                                       |
+--------------------------+-------------+----------------------------------------------+
| 1. High-Level Vision     |      A      | Exceptional alignment with BD regional pains |
| 2. Surge & Ingestion     |      A      | Robust BullMQ / Meta webhook design          |
| 3. Database Schema       |      D      | Missing order_items, variants & courier data |
| 4. Operational Alignment |      C      | Thermal printing & packing phase desynced   |
| 5. Mobile UX Feasibility |      D      | Chat Dynamic QR unviable on single device    |
| 6. Meta Policy / NFRs    |      F      | Zero mention of Meta 24-hr messaging window  |
| 7. Courier Financials    |      C-     | Missing Courier COD Remittance Reconciliation|
+--------------------------+-------------+----------------------------------------------+
```

---

## 2. Critical Mismatches & Logical Discrepancies

### 2.1 Mismatch 1: Database Schema Incompleteness ✅ RESOLVED in PRD v1.1.0

> [!NOTE]
> **Status: FULLY RESOLVED** — PRD v1.1.0 adds order_items, product_variants, courier_consignments, and mfs_transactions. PRD v1.2.0 further adds users, customer_risk_profiles, tenant_page_mappings, otp_verifications. Canonical MSSQL DDL in [Architecture.md §7.1](file:///d:/AI%20Software/Architecture.md).

#### Original Finding (For Record):
* **The Issue:**
  In Section 5.2 of `PRD.md`, the PostgreSQL schema defines `tenants`, `products`, and `orders`. However, there is **NO `order_items` table** and no relational foreign key linking `orders` to `products`.
* **Technical Breakdown:**
  * How can Feature 3.5 execute pessimistic inventory locking (`SELECT stock_quantity FROM products WHERE id IN (...) FOR UPDATE`) if an order record does not know which product IDs or quantities are in the cart?
  * F-commerce products in Bangladesh (apparel, footwear, cosmetics) rely on **SKU variants** (Size: M/L/XL, Color: Black/White). The schema currently treats products as single flat records.
* **Impact:** 
  Developers cannot write transactional checkout queries; orders cannot record multi-item carts.

### 2.2 Mismatch 2: Roadmap Phase Desynchronization ✅ RESOLVED in PRD v1.1.0

> [!NOTE]
> **Status: RESOLVED** — Thermal Barcode Label & Packing Manifest Generation moved to Phase 2 in PRD v1.1.0 §8.

#### Original Finding (For Record):
* **The Issue:**
  In Feature 3.6, *Thermal Label & Manifest Generation* is introduced. But in the Section 8 Roadmap, it is placed in **Phase 4 (Intelligence)**, while Courier Consignment Integration is launched in **Phase 2 (Protection & Logistics)**.
* **Operational Reality:**
  In a physical fulfillment center, a warehouse dispatcher cannot hand parcels to Steadfast, Pathao, or RedX without affixing a barcode sticker or handing over an aggregated handover manifest sheet. Deferring barcode generation to Phase 4 forces warehouse staff to manually write labels by hand for months!
* **Impact:**
  Massive operational bottleneck in Phase 2. Thermal barcode generation must be moved forward to Phase 2.

### 2.3 Mismatch 3: Dynamic QR Code UX Dilemma ✅ RESOLVED in PRD v1.1.0

> [!NOTE]
> **Status: RESOLVED** — PRD v1.1.0 §3.4 adds 1-Tap bKash deep-link intent, copyable wallet number + reference string. Desktop QR retained for desktop web. Mobile path now friction-free.

#### Original Finding (For Record):
* **The Issue:**
  Feature 3.4 promises real-time *Dynamic MFS QR Codes* inside Messenger/WhatsApp chat windows.
* **Behavioral Reality in Bangladesh:**
  * Over 96% of social media shoppers in Bangladesh browse Facebook and WhatsApp on **smartphones**.
  * When a customer receives a QR code image inside their Messenger app, **they cannot scan the screen of the same device they are holding!**
  * Asking a consumer to take a screenshot, open bKash, and upload the image from their photo gallery increases friction and ruins conversion rates.
* **Impact:**
  Severe drop-off at checkout. Needs deep-link app intents (`bKash://` payment intent) or 1-tap copyable merchant wallet numbers + reference strings alongside the QR code.

### 2.4 Mismatch 4: Medium-Risk Verification Desynchronization ✅ RESOLVED in PRD v1.1.0

> [!NOTE]
> **Status: RESOLVED** — PRD v1.1.0 §3.3 defines explicit Manual CSR Call Verification flag for Phase 2. Automated IVR/OTP remains Phase 3. OtpVerifications table added in v1.2.0.

#### Original Finding (For Record):
* **The Issue:**
  Feature 3.3 states that *Medium-Risk orders ($30\% - 65\%$)* trigger dynamic OTP or automated IVR voice calls. However, IVR/OTP verification is scheduled for **Phase 3**, while Risk Scoring is deployed in **Phase 2**.
* **Impact:**
  In Phase 2, medium-risk orders will be stranded in an undefined state with no automated resolution mechanism unless a manual fallback workflow is explicitly defined.

---

## 3. Missing Functional Requirements (Operational & Business Blindspots)

### 3.1 Gap 1: Courier COD Remittance & Financial Payout Reconciliation ✅ RESOLVED in PRD v1.1.0

> [!NOTE]
> **Status: RESOLVED** — PRD v1.1.0 §3.6 adds Courier COD Remittance & Financial Reconciliation feature. Courier disbursement CSV/API ingestion, fee auditing, and discrepancy detection are now Phase 2 deliverables.

#### Original Finding (For Record):
* **The Problem:**
  F-commerce merchants collect cash via courier COD. Couriers (Steadfast, Pathao, RedX) disburse funds 2–7 days later into the merchant's bank account, subtracting:
  1. Forward delivery fee
  2. Return/RTO penalty fee
  3. 1% COD handling commission
  4. Weight adjustment penalties
* **Missing Requirement:**
  The platform must ingest courier disbursement statements (CSV/API remittance webhooks), match collected cash to specific order IDs, detect fee discrepancies, and provide an exact Net Cash Disbursed audit trail. Without this, merchants cannot balance their books.

### 3.2 Gap 2: Smart Rule-Based Courier Routing ✅ RESOLVED in PRD v1.1.0

> [!NOTE]
> **Status: RESOLVED** — PRD v1.1.0 §3.6 adds Smart Rule-Based Courier Routing (Dhaka Metro vs. Outside Dhaka vs. Heavy Weight). Moved to Phase 3 for full automation.

#### Original Finding (For Record):
* **The Problem:**
  Merchants integrate multiple couriers (Steadfast, Pathao, RedX), but no dispatch logic is defined.
* **Missing Requirement:**
  Configurable rule engine for automatic carrier selection:
  * **Inside Dhaka City:** Route to Pathao / Paperfly (fastest SLA, lower rate).
  * **Outside Dhaka / Sub-district (Upazila):** Route to Steadfast (widest rural delivery coverage).
  * **Parcel Weight $> 2\text{ kg}$:** Route to carrier with lowest incremental kg slab.

### 3.3 Gap 3: Exchange & Partial Delivery Lifecycle Management ✅ RESOLVED in PRD v1.1.0

> [!NOTE]
> **Status: RESOLVED** — PRD v1.1.0 §3.6 adds Exchange & Partial Delivery Support. Order state machine supports PARTIAL_DELIVERED and EXCHANGE_REQUESTED. Phase 3 deliverable.

#### Original Finding (For Record):
* **The Problem:**
  In Bangladesh lifestyle F-commerce, **15–25% of orders involve size exchanges or partial deliveries** (e.g., customer ordered 2 kurtis, likes 1, returns the other at the doorstep to the delivery boy).
* **Missing Requirement:**
  The order state machine must support `PARTIAL_DELIVERED` and `EXCHANGE_REQUESTED`, allowing partial cash collection and automatic single-item restock.

### 3.4 Gap 4: Conversational Cart & Variant State Machine ✅ RESOLVED — Canonical TTL = 24 hours

> [!NOTE]
> **Status: RESOLVED** — PRD v1.2.0 clarifies cart TTL as **24-hour sliding window** (Architecture.md §8.1 canonical value). Redis key: cart:{tenant_id}:{psid}, TTL resets on every incoming message. This supersedes the 30-minute value previously suggested in this analysis.

#### Original Finding (For Record):
* **The Problem:**
  Chatbots must handle multi-item purchases (e.g., *"1 Panjabi size 42 and 1 Pajama size 40"*).
* **Missing Requirement:**
  Temporary cart state store in Redis with a 30-minute expiry TTL before converting into an immutable order entity.

---

## 4. Missing Non-Functional Requirements (Platform & Regulatory Risks)

### 4.1 Risk 1: Meta 24-Hour Messaging Policy Violation ✅ RESOLVED in PRD v1.1.0

> [!NOTE]
> **Status: RESOLVED** — PRD v1.1.0 §6 NFR table adds Meta 24-hr Policy compliance row. Phase 3 includes Meta-approved Utility Message Template engine.

#### Original Finding (For Record):
* **Platform Rule:**
  Meta strictly prohibits standard automated chatbot messages to customers 24 hours after their last interaction.
* **The Threat:**
  Deliveries in Bangladesh take 2 to 5 days. If the platform attempts to send an order status update (*"Your parcel has arrived in Rajshahi"*) via standard chat API after 48 hours, Meta will reject the call and flag or ban the merchant's Facebook Page.
* **Mandatory NFR:**
  The platform **must** support Meta-approved **Utility Message Templates** (Human-Agent Tag / Confirmed Event Update / WABA Utility Templates) for all asynchronous shipping and tracking alerts.

### 4.2 Risk 2: Courier API Request Throttling & Burst Control ✅ RESOLVED in PRD v1.1.0

> [!NOTE]
> **Status: RESOLVED** — PRD v1.1.0 §6 NFR table adds Courier Rate Limiting row (<= 30 req/min token-bucket). DLQ worker concurrency pinned to 5 jobs in Architecture.md §10.1.

#### Original Finding (For Record):
* **Platform Rule:**
  Steadfast and RedX public APIs enforce rate limits (typically 30–60 requests per minute per merchant key).
* **The Threat:**
  During Phase 1/2 flash sales, processing 500 orders through BullMQ without per-carrier rate-limiting will trigger HTTP 429 Too Many Requests and cause blacklisting.
* **Mandatory NFR:**
  BullMQ queue workers must enforce deterministic token-bucket rate limits per courier endpoint.

### 4.3 Risk 3: Data Privacy & Compliance (Personal Data Protection) ✅ RESOLVED in PRD v1.2.0

> [!NOTE]
> **Status: RESOLVED** — PRD v1.2.0 §6 updated to reference SQL Server **Transparent Data Encryption (TDE)** / **Always Encrypted** (AES-256) instead of generic PostgreSQL pgcrypto. 90-day data anonymization policy noted in NFR.

#### Original Finding (For Record):
* **Regulatory Context:**
  Customer addresses, phone numbers, and MFS transaction IDs are Personally Identifiable Information (PII). Under Bangladesh cyber security regulations and BTRC guidelines, unencrypted storage of SMS payloads creates merchant liability.
* **Mandatory NFR:**
  Application-level encryption for customer PII columns in PostgreSQL and automated 90-day data anonymization for discarded chat logs.

---

## 5. Resolution Matrix — All Items Completed ✅

| Section in PRD | Identified Deficiency | Proposed Production Fix | Impact on Engineering |
| :--- | :--- | :--- | :--- |
| **5.2 DB Schema** | Missing `order_items`, `variants`, and courier attributes | Add normalized tables: `products`, `product_variants`, `orders`, `order_items`, `courier_consignments`, and `mfs_transactions`. | Critical / Day 1 |
| **3.4 MFS Flow** | Dynamic QR code is un-scannable on mobile | Add **1-tap bKash deep-link intent**, copyable wallet number, and TrxID input prompt alongside desktop QR. | High / UX conversion |
| **3.6 Logistics** | Thermal barcode labels deferred to Phase 4 | Move Thermal Barcode Sticker and Packing Manifest Generation to **Phase 2**. | High / Operations |
| **3.3 Risk Engine** | Medium-risk IVR/OTP missing in Phase 2 | Define explicit **Manual CSR Call Flag** for Phase 2, upgrading to automated IVR/OTP in Phase 3. | Medium / Operational clarity |
| **3.6 Logistics** | No Courier Remittance Reconciliation | Add **Courier Financial Reconciliation & COD Remittance Parser** to Feature 6. | High / Financial accuracy |
| **3.6 Logistics** | Manual carrier selection overhead | Add **Rule-Based Smart Courier Allocation Engine** (Dhaka vs. Out of Dhaka). | Medium / Operational efficiency |
| **6.0 NFRs** | Meta 24-hr messaging ban risk | Enforce **Meta Utility Message Templates** for asynchronous delivery notifications. | Critical / Compliance |
| **6.0 NFRs** | Courier API rate limit crashes | Add **Token-Bucket Courier Rate Limiting** to BullMQ worker configuration. | High / System stability |

---

## 6. Post-Implementation Status & Sign-Off

> [!IMPORTANT]
> All critical and high-priority items from this audit have been resolved across PRD v1.1.0 and PRD v1.2.0. The document is now approved for engineering implementation.

| Audit Item | Resolution | PRD Version |
| :--- | :--- | :--- |
| order_items + variants schema | Added normalized tables | v1.1.0 |
| Thermal labels Phase 2 | Moved from Phase 4 to Phase 2 | v1.1.0 |
| Mobile MFS deep-link (QR fix) | 1-tap bKash intent + copyable payload | v1.1.0 |
| Medium-risk Manual CSR flag | Manual flag Phase 2, IVR Phase 3 | v1.1.0 |
| Courier COD remittance reconciliation | Added to Feature 6 & Phase 2 | v1.1.0 |
| Smart courier routing (Dhaka vs. Outside) | Added to Feature 6 & Phase 3 | v1.1.0 |
| Meta 24-hr utility templates NFR | NFR table row added | v1.1.0 |
| Token-bucket rate limiting NFR | NFR table row added | v1.1.0 |
| PostgreSQL to MSSQL stack alignment | Full stack rewrite | v1.2.0 |
| MongoDB to IndexedDB POS sync | Fixed in §3.8 and Roadmap | v1.2.0 |
| NestJS to Express.js stack | Tech stack table rewritten | v1.2.0 |
| Cart TTL canonical (24-hour) | Resolved — 24h sliding window | v1.2.0 |
| MfsTransactions status default bug | Fixed to UNMATCHED | v1.2.0 |
| Users / Auth table missing from schema | Table added to §5.2 | v1.2.0 |
| CustomerRiskProfiles table missing | Table added to §5.2 | v1.2.0 |
| TenantPageMappings table missing | Table added to §5.2 | v1.2.0 |
| OtpVerifications table missing | Table added to §5.2 | v1.2.0 |
| CourierConsignments UNIQUE constraint | Constraint added | v1.2.0 |

**Engineering Sign-Off:** PRD v1.2.0 is production-ready. Canonical MSSQL DDL schema is defined in [Architecture.md §7.1](file:///d:/AI%20Software/Architecture.md).
