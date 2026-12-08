# Master Frontend Implementation Blueprint & Execution Prompt (`frontend.md`)

**Project Name:** Omnichannel F-Commerce SaaS & Operations Engine — Merchant Web Dashboard  
**Document Version:** 2.0.0 (Audited, Standardized & Phase-Numbered Master Blueprint)  
**Target Environment:** Next.js 15 (App Router) + React 18/19 + TypeScript + Tailwind CSS + TanStack Query v5 + Lucide Icons + Recharts + Axios  
**Primary Reference Documents:**
* [prompt.md](file:///d:/AI%20Software/docs/prompt.md) (v1.1.0 — Backend Master Implementation Blueprint & 14-Phase Engine)
* [Api-spec.md](file:///d:/AI%20Software/docs/Api-spec.md) (v1.1.0 — RESTful Endpoints, Envelopes & Error Protocols)
* [PRD.md](file:///d:/AI%20Software/docs/PRD.md) (v1.2.0 — Product Requirements & User Personas)
* [Architecture.md](file:///d:/AI%20Software/docs/Architecture.md) (v2.2.0 — System Architecture & Multi-Tenancy)
* [Database schema.md](file:///d:/AI%20Software/docs/Database%20schema.md) (v2.0.0 — 14 Tables Schema & Entity Relations)

---

## Changelog

| Version | Date       | Changes |
|---------|------------|---------|
| 1.0.0   | 2026-11-11 | Initial frontend specification written |
| 1.1.0   | 2026-11-11 | Patched API methods (`PATCH /products/variants/:id/stock`), aligned Api-spec section references, and synchronized pagination envelope structure |
| 2.0.0   | 2026-11-11 | Standardized numbering to Phase 1 through Phase 11 (matching `prompt.md` style); converted all 11 Agent Prompts into comprehensive, self-contained, copy-pasteable execution instructions with exact schemas, endpoints, and verification steps |

---

## 1. Executive Frontend Strategy & Philosophy

This document is the **authoritative step-by-step master prompt and implementation manual** for developing the merchant-facing frontend web application in `apps/web`.

The dashboard is the central operations hub for social commerce (F-Commerce) merchants and warehouse operators across Bangladesh. It unifies order processing, fraud risk mitigation, atomic inventory reservations, courier logistics booking with 4×6 inch thermal shipping label printing, and automated bKash/Nagad MFS reconciliation.

Development **MUST** proceed strictly through **11 sequential Phases** (Phase 1 → Phase 11). No phase may begin until all previous prerequisite phases satisfy their acceptance criteria.

---

### Core Frontend Engineering Non-Negotiables

1. **Framework & Architecture:** Next.js 15 with App Router (`src/app/`), React 18/19, TypeScript strict mode (`strict: true`), and Tailwind CSS.
2. **In-Memory Access Token (Anti-XSS):** Short-lived JWT access tokens (15-minute lifespan) MUST be held strictly in runtime memory. Never store access tokens in `localStorage` or `sessionStorage`.
3. **Queue-Based Silent Token Refresh:** On HTTP `401 Unauthorized`, an Axios response interceptor MUST pause queued requests, silently call `POST /auth/refresh` (exchanging the HttpOnly `refreshToken` cookie), update the in-memory access token, and replay all pending requests without user interruption or login redirect loops.
4. **Data Freshness via TanStack Query Polling:** Operational grids (Orders, Couriers, MFS Inbox, Executive KPIs) MUST use background polling (`refetchInterval: 30_000`) rather than brittle WebSockets for MVP stability. The UI MUST display a live "Auto-polling (30s)" clock badge showing the last successful sync timestamp.
5. **Standard 4×6 Inch Thermal Shipping Label Output:** Parcel shipping labels MUST render at exactly **4-inch × 6-inch** (100mm × 150mm / 288pt × 432pt) dimensions using CSS `@page { size: 4in 6in; margin: 0; }` print media queries, triggering native browser print dialogs directly compatible with Xprinter/Zebra thermal hardware.
6. **Strict Response & Error Envelope Handling:** Every API call communicates via the uniform JSON envelope:
   ```json
   {
     "success": true,
     "data": {},
     "meta": {
       "correlationId": "corr_...",
       "timestamp": "...",
       "pagination": { "page": 1, "limit": 20, "totalRecords": 100, "totalPages": 5 }
     }
   }
   ```
   > **Note:** The `pagination` block is nested inside `meta` and is **only present** for list endpoints returning arrays (per Api-spec.md §1.3). Errors MUST extract `error.code`, user-friendly message, and surface `correlationId` in notifications.
7. **Multi-Tenant Context Awareness:** The merchant layout MUST prominently display the active `TenantId`, business name, and staff role (`OWNER`, `ADMIN`, `OPS`, `STAFF`), enforcing client-side RBAC view restrictions.

---

## 2. UI/UX Visual Design Specification & Aesthetic Architecture (Reference Image Analysis)

The frontend visual identity is modeled after the reference multi-device SaaS presentation (**"Automate Your Business — Smart Websites & Apps"**). It delivers an airy, modern, soft-card interface engineered for high operational clarity, reduced cognitive fatigue, and responsive fluidity across desktop, tablet, and mobile.

### 2.1 Design Language & Aesthetic Tokens

```
+---------------------------------------------------------------------------------------------------------+
|                                    VISUAL DESIGN TOKEN HIERARCHY                                        |
+----------------------+---------------------------+------------------------------------------------------+
| Element              | Token / Tailwind Class    | Visual Role & Behavior                               |
+----------------------+---------------------------+------------------------------------------------------+
| Canvas Background    | `bg-slate-50` (`#f8fafc`)  | Soft neutral background minimizing eye strain        |
| Card Surface         | `bg-white` (`#ffffff`)    | Elevated soft cards with `rounded-2xl` / `rounded-3xl`|
| Card Borders         | `border border-slate-100` | Micro-borders providing crisp structural definition   |
| Card Shadows         | `shadow-sm hover:shadow-md`| Soft diffuse drop-shadows with smooth hover transitions|
| Primary Brand Color  | `bg-blue-600` (`#2563eb`) | Electric Cobalt Blue for CTAs, active tabs & pills   |
| Primary Hover        | `bg-blue-700` (`#1d4ed8`) | High-contrast interactive hover state                |
| Sub-page Accent      | `bg-indigo-600` (`#4f46e5`)| Indigo accent for sub-page actions & gradients       |
| Hero Wave Gradient   | Multi-stop Spline Area    | Indigo (`#6366f1`) → Pink (`#ec4899`) curved wave    |
| Alert Dot Pill       | `bg-orange-500` (`#f97316`)| Unread MFS SMS & pending verification indicator      |
| Success Pill         | `bg-emerald-500` (`#10b981`)| Confirmed orders, healthy stock & reconciled payout   |
| Danger / RTO Pill    | `bg-rose-500` (`#f43f5e`)  | RTO returns, blacklisted fraud, depleted inventory   |
| Monospace Typography | `font-mono`               | Order numbers, TrxIDs, SKUs, and Postal Codes        |
+----------------------+---------------------------+------------------------------------------------------+
```

### 2.2 Three-Tier Multi-Device Layout Architecture

#### 1. Desktop 3-Column Ergonomic Operations View (Laptop Screen in Artwork)
- **Left Navigation Rail (Width: 260px):**
  - Dark sleek sidebar (`bg-slate-900`) with soft rounded pill navigation items (`rounded-xl px-3.5 py-2.5`).
  - Header brand pill with merchant store avatar and active SaaS badge.
  - Lower user drawer showing authenticated name, email, and uppercase RBAC badge (`OWNER`, `ADMIN`).
- **Top Pill Action Header:**
  - Floating pill-shaped search input (`rounded-full bg-slate-100/80 px-4 py-2 border-0 text-xs`).
  - Active tenant context shield pill (`TenantId`).
  - Glowing notification bell with unread orange dot alert (`w-2 h-2 bg-orange-500 rounded-full animate-pulse`).
  - Primary blue pill action CTA (e.g. `+ Dispatch Orders`, `+ Adjust Stock`).
  - 30-second live polling indicator pill with animated pulse icon.
- **Central Analytics & Operations View:**
  - **Hero Curved Wave Chart:** A prominent upper card rendering a dual-gradient spline AreaChart visualizing real-time order volume and revenue progression with floating interactive tooltips.
  - **Dual-Metric Stat Pillows:** Compact dual-tone cards with icon chips, bold numerical totals, and mini comparison trend badges.
  - **Primary Data Grids:** High-density, zebra-hover tables for Orders, Catalog, Couriers, and MFS.
- **Right Activity Feed & Real-Time Logistics Panel (Width: 280px):**
  - A dedicated 3rd column displaying live operational events:
    - Real-time bKash/Nagad SMS webhook receipts.
    - Courier parcel delivery callbacks (Steadfast, Pathao, RedX).
    - Quick operational checklist with color-coded bullet indicators.

#### 2. Tablet Adaptive View (iPad/Tablet Screen in Artwork)
- Collapses the 3-column desktop layout into a 2-column view with slide-over drawer for activity feeds.
- Features a **Gradient Hero Card** rendered in deep cobalt blue gradient (`bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white rounded-2xl p-5 shadow-lg`) displaying live daily gross revenue and quick action shortcuts.
- Renders vertical comparative bar charts (`recharts`) tracking order distribution across Messenger, WhatsApp, POS, and Web.

#### 3. Mobile Adaptive View (Smartphone Screen in Artwork)
- Single-column responsive card stream optimized for thumb ergonomics.
- **Floating Bottom Pill Navigation Bar:** Fixed bottom floating bar with rounded icons and active pill glow for Orders, Stock, Couriers, and MFS.
- Swipeable card components for order risk inspection and one-click OTP dispatch.

---

## 3. Master Directory Structure (`apps/web`)

```text
apps/web/
├── src/
│   ├── app/                                  # Next.js 15 App Router (8 Application Routes)
│   │   ├── page.tsx                          # Route 1: Root redirector (/login vs /dashboard)
│   │   ├── login/
│   │   │   └── page.tsx                      # Route 2: Public merchant login screen
│   │   ├── dashboard/
│   │   │   ├── layout.tsx                    # Protected dashboard shell & 3-column navigation rail
│   │   │   ├── page.tsx                      # Route 3: Executive Overview & KPI scorecard
│   │   │   ├── orders/
│   │   │   │   └── page.tsx                  # Route 4: Order DataGrid, Risk Badges & OTP Actions
│   │   │   ├── inventory/
│   │   │   │   └── page.tsx                  # Route 5: SKU catalog, low-stock warnings & Restock modal
│   │   │   ├── couriers/
│   │   │   │   └── page.tsx                  # Route 6: Bulk dispatch, 4x6 thermal print & manifest
│   │   │   ├── mfs/
│   │   │   │   └── page.tsx                  # Route 7: bKash & Nagad reconciliation inbox & matcher
│   │   │   └── analytics/
│   │   │       └── page.tsx                  # Route 8: Revenue area chart & remittance discrepancy audit
│   │   ├── globals.css                       # Tailwind directives, .print-only & 4x6 print media styles
│   │   └── layout.tsx                        # Root layout wrapping QueryProvider & AuthProvider
│   │
│   └── lib/                                  # Utilities & Core Providers
│       ├── api.ts                            # Axios instance with queue-based silent 401 refresh
│       ├── auth-context.tsx                  # In-memory access token & session state provider
│       └── query-provider.tsx                # TanStack Query client configuration
│
├── public/                                   # Static assets, logos, barcode fonts
├── next.config.js                            # Next.js configuration & API rewrites
├── tailwind.config.js                        # Theme colors, brand palette & typography
├── postcss.config.mjs                        # PostCSS autoprefixer setup
├── tsconfig.json                             # Path aliases (@/* -> ./src/*)
├── Dockerfile                                # Multi-stage production container build
└── package.json                              # Workspace dependencies
```

---

## 4. Master Phased Implementation Roadmap

```mermaid
flowchart TD
    P1["Phase 1: Tooling, Tailwind & Design System Foundation"] --> P2["Phase 2: API Client, In-Memory Store & Silent Token Refresh"]
    P2 --> P3["Phase 3: Merchant Authentication, Route Guards & Root Redirect"]
    P3 --> P4["Phase 4: Master 3-Tier Application Shell & Navigation Rail"]
    P4 --> P5["Phase 5: Executive Overview, Hero Wave Chart & Command Center"]
    P4 & P5 --> P6["Phase 6: Multi-Channel Order Grid & Risk Verification Actions"]
    P4 --> P7["Phase 7: Catalog Management & Atomic Stock Adjustment Modal"]
    P6 --> P8["Phase 8: Courier Dispatch Operations & 4x6 Thermal Label Print Engine"]
    P6 --> P9["Phase 9: MFS Payment Reconciliation Inbox & Manual Matcher"]
    P5 & P8 --> P10["Phase 10: Deep Financial Analytics & Remittance Discrepancy Audit"]
    P2 & P6 & P8 & P10 --> P11["Phase 11: Production Optimization, Dockerization & E2E Validation"]
```

---

### Phase 1: Tooling, Tailwind & Design System Foundation

#### 🎯 Goal
Scaffold `apps/web` within the monorepo, configure Tailwind CSS with custom merchant color tokens, establish path aliases (`@/*`), and set up global typography and CSS print media specifications for 4×6 inch thermal shipping labels.

#### 📋 Tasks
1. Initialize `apps/web/package.json` with Next.js 15, React 18/19, `@tanstack/react-query` v5, `axios`, `lucide-react`, `recharts`, `clsx`, `tailwind-merge`, and Tailwind CSS.
2. Configure `tsconfig.json` with `"strict": true`, `"moduleResolution": "bundler"`, and path alias `"@/*": ["./src/*"]`.
3. Configure `tailwind.config.js` defining custom merchant brand colors (`brand-50` through `brand-900`), status alert palettes (emerald, amber, rose, blue), and font families.
4. Set up `src/app/globals.css` with Tailwind base layers and authoritative print media queries:
   ```css
   .print-only {
     display: none;
   }

   @media print {
     @page {
       size: 4in 6in;
       margin: 0;
     }
     body {
       background: #ffffff !important;
       margin: 0 !important;
       padding: 0 !important;
     }
     .no-print {
       display: none !important;
     }
     .print-only {
       display: block !important;
     }
     .thermal-card-page {
       page-break-after: always;
       break-after: page;
       width: 4in !important;
       height: 6in !important;
       margin: 0 !important;
       box-sizing: border-box !important;
     }
   }
   ```
5. Set up `next.config.js` with development API proxy rewrites (`/api/v1/:path*` → `http://127.0.0.1:5000/api/v1/:path*`).

#### 🤖 Agent Prompt (Phase 1)
```text
Execute Phase 1: Setup frontend workspace, configuration, and design system.
1. Initialize apps/web with Next.js 15, Tailwind CSS, TanStack Query v5, Lucide React, and Axios.
2. Configure tsconfig.json with @/* path mappings and strict TypeScript validation.
3. Configure tailwind.config.js with merchant operations color scales and status variants.
4. Implement src/app/globals.css containing Tailwind directives and @media print rules for 4x6 inch (100mm x 150mm / 288pt x 432pt) thermal label outputs. Ensure .print-only is hidden on screen and rendered as page breaks on print.
5. Create next.config.js configuring development proxy rewrites to http://127.0.0.1:5000.
6. Verify npm --prefix apps/web run build compiles without configuration warnings.
```

#### ✅ Acceptance Criteria
- `npm run build --workspace=apps/web` or `next build` initializes without configuration errors.
- Tailwind utility classes compile correctly in both dev and production builds.
- `@media print` rules are loaded in the global stylesheet without parse warnings.

---

### Phase 2: Robust API Client, Silent Token Rotation & Auth State

#### 🎯 Goal
Build a rock-solid Axios client that automatically attaches Bearer tokens from an in-memory store (Anti-XSS) and implements a queue-based 401 response interceptor for transparent silent JWT refresh, alongside a global `AuthProvider` and `QueryProvider`.

#### 📋 Tasks
1. Implement `src/lib/api.ts`:
   - Axios instance configured with `baseURL` (`process.env.NEXT_PUBLIC_API_URL` or `/api/v1`) and `withCredentials: true` for HttpOnly cookie propagation.
   - Maintain module-level `let inMemoryToken: string | null = null` with `setAccessToken` and `getAccessToken`.
   - Request interceptor: Attach `Authorization: Bearer ${inMemoryToken}` if present.
   - Response interceptor:
     - On HTTP `401 Unauthorized`, skip refresh if the request was `/auth/login` or `/auth/refresh`.
     - Implement request queue (`failedQueue[]`) and mutex flag (`isRefreshing`).
     - Invoke `POST /auth/refresh` to rotate tokens with HttpOnly cookie.
     - On refresh success: update `inMemoryToken`, resolve all queued requests with the new token, and replay original request.
     - On refresh failure: flush queue with error, clear state, and redirect to `/login`.
     - Log API errors with `correlationId` and error taxonomy from the standard envelope.
2. Implement `src/lib/auth-context.tsx`:
   - Define `User` interface (`userId`, `email`, `fullName`, `role`, `tenantId`).
   - On initial mount, attempt background session hydration via `POST /auth/refresh` followed by `GET /auth/me`.
   - Expose `user`, `isLoading`, `login(email, password)`, and `logout()`.
3. Implement `src/lib/query-provider.tsx`:
   - Initialize `QueryClient` with standard caching defaults (`staleTime: 10_000`, `refetchOnWindowFocus: false`, `retry: 1`).
4. Wire both providers in `src/app/layout.tsx`.

#### 🤖 Agent Prompt (Phase 2)
```text
Execute Phase 2: Implement API client with silent token refresh and authentication state.
1. Reference Api-spec.md §1.2 and prompt.md Phase 2 for token rotation contracts.
2. Build src/lib/api.ts with Axios, in-memory accessToken store (strictly Anti-XSS, no localStorage), and queue-based 401 retry interceptor calling POST /auth/refresh.
3. Build src/lib/auth-context.tsx exposing user profile, login, logout, and automatic session hydration via POST /auth/refresh and GET /auth/me.
4. Configure TanStack QueryProvider and wrap root layout in src/app/layout.tsx.
5. Verify that 401 Unauthorized pauses parallel requests and replays seamlessly on refresh.
```

#### ✅ Acceptance Criteria
- Direct requests automatically send `Authorization: Bearer <token>`.
- Zero occurrences of `localStorage` or `sessionStorage` in `apps/web/src` (verified Anti-XSS).
- Simulating access token expiry results in a transparent call to `POST /auth/refresh` and automatic replay of original requests without login redirect loops.
- Session re-hydrates seamlessly on browser refresh if a valid `refreshToken` HttpOnly cookie exists.

---

### Phase 3: Merchant Authentication, Route Guards & Root Redirect

#### 🎯 Goal
Create an elegant, distraction-free merchant login screen with credential validation, tenant status awareness, error alerts, demo mode shortcuts, and a root redirector.

#### 📋 Tasks
1. Implement `src/app/login/page.tsx`:
   - Centered card layout with F-Commerce branding, lock icon, and security trust badges (256-bit Encrypted, MSSQL RLS Tenant Shield).
   - Email and password input fields with inline icons (Mail, Lock) and focus-ring states.
   - Form submission handling with loading spinner state calling `authContext.login()`.
   - Error banner rendering server error messages (`error.message`) or fallback credentials alert.
   - Demo credentials pre-fill helper buttons (`owner@demo.fcommerce.local` / `Password123!`).
2. Implement `src/app/page.tsx`:
   - Root index redirector that checks `useAuth()`.
   - If user is authenticated, redirect to `/dashboard`.
   - If unauthenticated, redirect to `/login`.

#### 🤖 Agent Prompt (Phase 3)
```text
Execute Phase 3: Build merchant login interface and session entry point.
1. Reference Api-spec.md §3.1 for POST /auth/login contract:
   - Request: { email: string, password: string }
   - Response: { success: true, data: { user: { id, email, fullName, role, tenantId }, accessToken }, meta }
2. Build src/app/login/page.tsx with responsive card layout, input validation, and loading indicators.
3. Connect login form to AuthContext.login() with graceful error display and demo credentials helper.
4. Build src/app/page.tsx to automatically route authenticated users to /dashboard and guests to /login.
```

#### ✅ Acceptance Criteria
- Submitting valid credentials redirects immediately to `/dashboard`.
- Submitting invalid credentials shows clear error messages without crashing.
- Direct navigation to `/login` when already authenticated redirects immediately to `/dashboard`.

---

### Phase 4: Master 3-Tier Application Shell & Navigation Layout

#### 🎯 Goal
Build the persistent authenticated application shell in `apps/web/src/app/dashboard/layout.tsx` featuring the 3-tier layout from the reference design artwork: a minimalist vertical navigation rail, a top pill action and search header, client-side RBAC view guards, and a floating mobile bottom navigation pill bar.

#### 📋 Tasks
1. Implement `src/app/dashboard/layout.tsx`:
   - Route protection: if `isLoading === false` and `user === null`, immediately redirect to `/login`.
   - Loading screen: render clean spinner during session hydration.
   - **Left Minimalist Navigation Rail (Width: 260px, `bg-slate-900` sleek theme):**
     - Store branding pill ("Demo Fashion House" with merchant store badge).
     - Navigation items with Lucide icons and soft pill hover/active states (`rounded-xl px-3.5 py-2.5 font-semibold transition`):
       - **Overview:** `/dashboard` (`LayoutDashboard`) — Roles: `ALL`
       - **Orders & Risk:** `/dashboard/orders` (`ShoppingCart`) — Roles: `ALL`
       - **Catalog & Stock:** `/dashboard/inventory` (`Boxes`) — Roles: `ALL`
       - **Couriers & Labels:** `/dashboard/couriers` (`Truck`) — Roles: `OWNER`, `ADMIN`, `OPS`
       - **MFS Payments:** `/dashboard/mfs` (`CreditCard`) — Roles: `OWNER`, `ADMIN`, `OPS`
       - **Analytics & Audit:** `/dashboard/analytics` (`BarChart3`) — Roles: `OWNER`, `ADMIN`
     - Active route highlighting using `usePathname()`.
     - User footer card showing `fullName`, `email`, uppercase role pill (`OWNER`, `ADMIN`, `OPS`, `STAFF`), and a "Sign Out" button.
   - **Top Pill Action Header (`h-16`, white background with subtle border):**
     - Rounded pill search input (`rounded-full bg-slate-100/80 pl-9 pr-4 py-2 border-0 text-xs text-slate-700 focus:ring-2 focus:ring-blue-500`).
     - Tenant Context Shield pill (`Tenant: <uuid>`).
     - Glowing notification bell with unread orange dot alert (`w-2 h-2 bg-orange-500 rounded-full animate-pulse`).
     - Primary Blue Pill CTA Button (`px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold shadow-md shadow-blue-500/20`).
     - Live auto-polling status badge: `Auto-polling (30s) • HH:MM:SS AM/PM` with emerald clock icon.
   - **Tier 3 Mobile Floating Bottom Pill Navigation Bar:**
     - Fixed bottom floating bar (`md:hidden fixed bottom-4 left-4 right-4 z-40 bg-slate-900/95 backdrop-blur-md rounded-full shadow-2xl`) with rounded icons and active pill glow.
   - Apply `.no-print` utility class to sidebar, header, and drawers so they are omitted during thermal label printing.

#### 🤖 Agent Prompt (Phase 4)
```text
Execute Phase 4: Build master authenticated application shell and navigation layout.
1. Reference docs/frontend.md §2 for Three-Tier Layout Architecture tokens:
   - Desktop (Tier 1): Left 260px sleek rail (bg-slate-900), top pill header, central viewport.
   - Tablet (Tier 2): Adaptive 2-column layout.
   - Mobile (Tier 3): Floating bottom pill nav bar (rounded-full bg-slate-900/95).
2. Implement src/app/dashboard/layout.tsx with client-side RBAC guards filtering nav links by user.role (STAFF, OPS, ADMIN, OWNER).
3. Implement live auto-polling clock badge updating every 30s ("Auto-polling (30s) • HH:MM:SS AM/PM").
4. Display active TenantId context badge and notification bell with pulsing orange alert dot.
5. Ensure all navigation elements, headers, and drawers have .no-print classes to prevent print bleed.
```

#### ✅ Acceptance Criteria
- Unauthenticated requests to `/dashboard` immediately redirect to `/login`.
- Sidebar dynamically filters accessible links based on `user.role`.
- Top header features pill search bar, notification bell with orange dot, tenant badge, and live 30s auto-polling clock.
- Mobile viewport displays floating bottom pill navigation bar.

---

### Phase 5: Executive Overview, Hero Wave Chart & Real-Time Command Center

#### 🎯 Goal
Deliver the executive landing page (`/dashboard`) featuring the prominent Curved Wave Chart, Dual-Metric Stat Pillows, Courier Remittance shortfall alert banner, and the Right Real-Time Operations Activity Feed matching the reference design artwork.

#### 📋 Tasks
1. Implement `src/app/dashboard/page.tsx`:
   - Query `GET /reports/executive-kpi?dateFrom={30dAgo}&dateTo={now}` using TanStack Query (`refetchInterval: 30_000`).
   - Query `GET /reports/remittance-audit` using TanStack Query (`refetchInterval: 30_000`).
   - **Hero Curved Wave Chart (Spline AreaChart):**
     - Large top card rendering an organic wave curve (`recharts` AreaChart with `type="monotone"`).
     - Multi-stop gradient fill transitioning from indigo (`#6366f1`) to pink (`#ec4899`), matching the Hero Wave Gradient design token in Section 2.1.
     - Floating interactive tooltips displaying daily revenue and parcel volume.
   - **Dual-Metric Stat Pillows (Reference Artwork Layout):**
     - Compact dual-tone cards with icon chips:
       1. **Gross Sales Revenue:** `৳{grossRevenue}` with advance collected subtext.
       2. **Total Orders Processed:** `{totalOrders}` with delivered count subtext.
       3. **Delivery Success Rate:** `{deliverySuccessRatePercent}%` with fulfillment ratio chip.
       4. **RTO Return Rate:** `{rtoRatePercent}%` with return count (red pill if > 10%).
   - **Right Activity Feed Drawer (3rd Column Layout):**
     - Displays live operational events:
       - Incoming bKash/Nagad SMS webhooks with gateway badges.
       - Courier parcel status callbacks (Steadfast, Pathao).
       - Operations checklist items with color-coded bullet indicators.
   - **Courier Remittance Warning Banner:**
     - Conditionally renders when `unreconciledCount > 0`.
     - Highlights shortfall amount `৳{totalDiscrepancyAmount}` and links to `/dashboard/analytics`.
   - **Fast Action Navigation Grid:**
     - Quick-action shortcuts pointing to Order Fulfillment, Courier Dispatch, and bKash/Nagad Reconciliation.

#### 🤖 Agent Prompt (Phase 5)
```text
Execute Phase 5: Build Executive Overview, Curved Wave Chart, and KPI scorecard view.
1. Reference Api-spec.md §3.10.1 and §3.10.2 for KPI metrics and remittance audit contracts.
2. Build src/app/dashboard/page.tsx matching the 3-column reference design layout.
3. Implement the Hero Curved Wave AreaChart using Recharts:
   - AreaChart with monotone spline curve.
   - Linear gradient ID #analyticsWave (#6366f1 Indigo -> #ec4899 Pink).
   - Custom rounded-2xl tooltip formatted in BDT (৳).
4. Render 4 Dual-Metric Stat Pillows (Gross Revenue, Total Orders, Delivery Success %, RTO Rate %) and the Right Real-Time Operations Activity Feed.
5. Render courier remittance discrepancy alert banner when unreconciled carrier shortfalls exist.
```

#### ✅ Acceptance Criteria
- Cards display formatted BDT currency (`৳`) and exact percentages calculated by backend T-SQL.
- Data auto-refreshes every 30 seconds without screen flicker.
- Remittance alert banner displays accurately when courier payout shortfalls exist.

---

### Phase 6: Multi-Channel Order Grid, Fraud Risk Inspection & OTP Verification Actions

#### 🎯 Goal
Build the central order operations table (`/dashboard/orders`) supporting live status filtering, multi-field search, fraud risk score visualization (0–100), one-click OTP dispatch, CSR manual call verification logging, 6-digit OTP verification, and inline order lifecycle status transitions.

#### 📋 Tasks
1. Implement `src/app/dashboard/orders/page.tsx`:
   - Data fetching via `useQuery` (`GET /orders?status={status}&search={search}&limit=50`, `refetchInterval: 30_000`).
   - Header with live "Last updated" clock timestamp and manual "Refresh" button with spin animation.
   - Filter bar:
     - Search input filtering by Order #, Customer Phone, or Name.
     - Status dropdown filter (`ALL`, `PENDING`, `CONFIRMED`, `DISPATCHED`, `DELIVERED`, `RTO_RETURNED`, `CANCELLED`).
   - Order DataGrid Table:
     - **Order #:** Monospace font (e.g. `ORD-2026-10492`).
     - **Customer:** Full name + E.164 phone number.
     - **Channel:** Origin badge (`MESSENGER`, `WHATSAPP`, `POS`, `WEB`).
     - **Total:** Subtotal + Delivery fee formatted in BDT, with COD amount subtext.
     - **Status:** Interactive dropdown allowing operators to transition order status (`PATCH /orders/:id/status`).
     - **Risk Tier Badge:** Dynamic badge colored by score:
       - Low Risk (0–30): Emerald (`bg-emerald-50 text-emerald-700`).
       - Medium Risk (31–60): Amber (`bg-amber-50 text-amber-700`).
       - High Risk (61–100): Rose (`bg-red-50 text-red-700` with alert icon).
     - **Clickable Risk Badge:** Opens the Customer Fraud Risk Scorecard Modal:
       - Displays risk meter (0–100), carrier verification, delivery ratio %, communal blacklist status.
       - "Add to Communal Blacklist" button calling `POST /customers/blacklist` with `{ customerPhone, reason }`.
     - **Operational Actions (for PENDING orders):**
       - **Send OTP Button (`Send` icon):** Calls `POST /orders/:id/dispatch-otp` with body `{ "method": "WHATSAPP_TEXT" }` (enum: `WHATSAPP_TEXT`, `IVR_CALL`) via mutation, showing success toast.
       - **CSR Manual Call Logging Modal (`PhoneCall` icon):** Modal with `tel:` direct dial link, outcome dropdown (`CONFIRMED_BY_CUSTOMER`, `CUSTOMER_UNREACHABLE`, `CUSTOMER_CANCELLED`, `NUMBER_INVALID`), call duration, and notes calling `POST /orders/:id/verify-call`.
       - **Verify OTP Modal (`CheckCircle` icon):** For orders with OTP dispatched, renders 6-digit OTP input boxes calling `POST /orders/:id/verify-otp` with `{ "otpCode": "123456" }`. On success, order auto-promotes to `CONFIRMED`.
   - Real-time invalidation: mutations automatically invalidate `['orders']` query.

#### 🤖 Agent Prompt (Phase 6)
```text
Execute Phase 6: Build multi-channel order management and fraud risk verification grid.
1. Reference Api-spec.md §3.5 (§3.5.1–§3.5.7) and prompt.md Phase 7 for contracts:
   - List: GET /orders?status={status}&search={search}&limit=50
   - Update Status: PATCH /orders/:id/status with { status: OrderStatus }
   - Dispatch OTP: POST /orders/:id/dispatch-otp with { method: "WHATSAPP_TEXT" | "IVR_CALL" }
   - Verify OTP: POST /orders/:id/verify-otp with { otpCode: string }
   - Log CSR Call: POST /orders/:id/verify-call with { outcome: "CONFIRMED_BY_CUSTOMER" | "CUSTOMER_UNREACHABLE" | "CUSTOMER_CANCELLED" | "NUMBER_INVALID", notes: string }
   - Blacklist: POST /customers/blacklist with { customerPhone: string, reason: string }
2. Implement src/app/dashboard/orders/page.tsx with 30s background polling, search, and status filtering.
3. Build order action triggers: Send OTP modal (WhatsApp/IVR), 6-digit OTP verification modal, CSR call logger modal, and status dropdown.
4. Render fraud risk score tiers with dynamic color badges and clickable risk scorecard modal.
5. Invalidate queryKey ['orders'] upon successful mutations.
```

#### ✅ Acceptance Criteria
- Order table displays multi-channel orders with accurate status and risk score badges.
- Triggering OTP dispatch dispatches mutation and surfaces feedback banner.
- Entering 6-digit OTP promotes order status immediately to `CONFIRMED`.
- Logging CSR call verifies order outcome and logs audit notes.

---

### Phase 7: Catalog Management, SKU Low-Stock Alerts & Atomic Stock Adjustment Modal

#### 🎯 Goal
Build the product and variant inventory overview (`/dashboard/inventory`) featuring SKU stock indicators, low-stock warnings (< 5 units), out-of-stock badges, and an audit-tracked atomic stock adjustment modal calling `PATCH /products/variants/:id/stock`.

#### 📋 Tasks
1. Implement `src/app/dashboard/inventory/page.tsx`:
   - Query `GET /products?limit=100` via TanStack Query (`refetchInterval: 30_000`).
   - Flatten products into variant rows with columns: Product Title, SKU, Category, Price (BDT), Available Stock, Status, and Actions.
   - Status indicators:
     - `OUT OF STOCK`: Stock <= 0 (Red badge).
     - `LOW STOCK`: Stock between 1 and 4 units (Amber badge with alert icon).
     - `HEALTHY`: Stock >= 5 units (Emerald badge).
   - Stat Pillows: Active SKUs, Healthy Items, Low Stock (< 5), Depleted (0).
   - "Adjust Stock" modal:
     - Displays selected SKU, Title, and current stock count.
     - Dropdown for adjustment type (aligned with `StockAdjustmentSchema`):
       - `RESTOCK` (+ Regular warehouse stock addition)
       - `RETURN_RESTOCK` (+ Restock from returned RTO package)
       - `DAMAGE_WRITEOFF` (- Defective or transit damage write-off)
       - `OVERRIDE` (Hard-set physical inventory count alignment)
       - `DEDUCT` (- Manual deduction)
     - Input for adjustment quantity (positive or negative number).
     - Live projected stock calculator (`Current Stock -> Projected Stock`).
     - Input for mandatory audit notes.
     - Submit handler calling `PATCH /products/variants/:id/stock` mutation with `{ quantity, adjustmentType, reason }` (per Api-spec.md §3.4.2).
     - Invalidates `['products']` query upon success.

#### 🤖 Agent Prompt (Phase 7)
```text
Execute Phase 7: Build inventory catalog and atomic stock adjustment modal.
1. Reference Api-spec.md §3.4 (§3.4.1–§3.4.2) and prompt.md Phase 3 for contracts:
   - List Products: GET /products?limit=100
   - Adjust Stock: PATCH /products/variants/:id/stock with body:
     {
       quantity: number,
       adjustmentType: "RESTOCK" | "RETURN_RESTOCK" | "DAMAGE_WRITEOFF" | "OVERRIDE" | "DEDUCT",
       reason: string
     }
2. Implement src/app/dashboard/inventory/page.tsx listing SKU variants with low-stock badges (< 5 units) and search filter.
3. Build modal supporting RESTOCK, RETURN_RESTOCK, DAMAGE_WRITEOFF, and OVERRIDE with live projected stock preview.
4. Invalidate queryKey ['products'] upon mutation success and reflect updated stock immediately.
```

#### ✅ Acceptance Criteria
- SKUs with stock < 5 display prominent `LOW STOCK` warnings.
- Adjusting stock dispatches atomic inventory update and reflects immediately in the grid.
- Modal handles negative and positive adjustments with mandatory audit trail notes.

---

### Phase 8: Courier Dispatch Operations, Daily Handover Manifest & 4×6 Thermal Label Print Engine

#### 🎯 Goal
Build the courier logistics center (`/dashboard/couriers`) enabling carrier selection (Steadfast, Pathao, RedX), bulk order dispatch booking, daily handover manifest download, and full 4×6 inch thermal shipping label print engine (both client-side CSS print via `window.print()` and server-side direct PDF stream via `POST /logistics/labels/bulk`).

#### 📋 Tasks
1. Implement `src/app/dashboard/couriers/page.tsx`:
   - Carrier selector buttons/dropdown: `STEADFAST`, `PATHAO`, `REDX` with brand color states.
   - Parcel weight selector (0.5kg, 1.0kg, 2.0kg).
   - Query `CONFIRMED` orders awaiting dispatch via `useQuery` (`GET /orders?status=CONFIRMED&limit=50`).
   - Multi-select checkbox column allowing individual and "Select All" bulk selection.
   - "Book Dispatch ({count})" button calling `POST /couriers/dispatch` for each selected order with payload `{ orderId, courierName: selectedCourier, weightKg }` (per Api-spec.md §3.6.1 & logistics.schema.ts).
   - Manifest Section:
     - Displays total parcels dispatched today and total expected COD.
     - Courier breakdown pills (Steadfast, Pathao, RedX).
     - "Download JSON" button opening `GET /logistics/manifest?date={today}&format=JSON`.
     - Manifest inspection modal to view today's dispatched consignments.
   - 4×6 Inch Thermal Shipping Label Print Engine:
     - Dual-mode label generation:
       1. **Client-Side HTML/CSS Print Preview:** "Thermal Preview" button opening modal rendering 4×6 cards with barcode, recipient address, and COD amount; "Print Thermal Labels" button triggers native browser `window.print()` (styled via `@media print` in `globals.css`).
       2. **Server-Side Direct Thermal PDF Stream:** "Download 4x6 PDF" action invoking `POST /logistics/labels/bulk` with `{ orderIds: [...] }` with `{ responseType: 'blob' }` (per Api-spec.md §3.6.2) for direct raw PDF printing to Zebra/Xprinter hardware.
     - Label Card Layout:
       - Strict dimensions: `width: 4in; height: 6in;` (288pt × 432pt).
       - Merchant header: Business Name ("Demo Fashion House"), Address, Contact Phone, Channel tag.
       - Recipient section: Customer Name, Phone, Full Address, Thana, District.
       - Barcode section: High-contrast simulated Code-128 barcode font with asterisk-wrapped Tracking/Order # (`*TRK-STE-10492*`).
       - COD cash collection box: Bold Cash-on-Delivery amount in BDT (`৳2,500 BDT`).
     - In `globals.css`, print media query ensures only the 4×6 cards print, without headers or sidebars.

#### 🤖 Agent Prompt (Phase 8)
```text
Execute Phase 8: Build courier dispatch gateway and 4x6 thermal shipping label print engine.
1. Reference Api-spec.md §3.6 and prompt.md Phase 8 for logistics and label specifications:
   - Dispatch: POST /couriers/dispatch with { orderId: string, courierName: "STEADFAST" | "PATHAO" | "REDX", weightKg: number }
   - Bulk Thermal PDF: POST /logistics/labels/bulk with { orderIds: string[] } returning application/pdf stream
   - Manifest: GET /logistics/manifest?date=YYYY-MM-DD&format=JSON
2. Implement src/app/dashboard/couriers/page.tsx supporting Steadfast, Pathao, and RedX dispatch.
3. Build bulk order dispatch booking with consignment tracking generation and progress feedback.
4. Implement 4x6 inch (100mm x 150mm) thermal label print preview:
   - Client-side CSS print via window.print() hiding .no-print elements and paging .thermal-card-page.
   - Server-side PDF streaming via POST /logistics/labels/bulk triggering binary blob download.
5. Invalidate queryKey ['orders'] and ['manifest'] upon successful bookings.
```

#### ✅ Acceptance Criteria
- Selecting orders and clicking dispatch books courier consignment and advances status to `DISPATCHED`.
- Thermal label preview renders at exact 4×6 inch dimensions containing barcode, recipient address, and COD amount.
- Browser print dialog renders clean 4×6 labels without sidebar, header, or extraneous page margins.
- Server-side "Download 4x6 PDF" generates valid binary PDF for direct thermal hardware printing.

---

### Phase 9: MFS Payment Reconciliation Inbox & Smart Manual Order Matcher

#### 🎯 Goal
Build the financial reconciliation inbox (`/dashboard/mfs`) displaying ingested bKash and Nagad SMS notifications, supporting gateway and status filtering, 30s auto-polling, and providing a smart manual modal with phone-based pending order auto-suggestions to bind unmatched TrxIDs directly to orders.

#### 📋 Tasks
1. Implement `src/app/dashboard/mfs/page.tsx`:
   - Query `GET /mfs/transactions` using TanStack Query (`refetchInterval: 30_000`).
   - Filters:
     - Status: `UNMATCHED` (Default), `MATCHED`, `ALL`.
     - Gateway: `ALL`, `BKASH`, `NAGAD`.
     - Search input for TrxID, sender phone, or order number.
   - Stat Pillows: Total Inbound Flow (৳), Unmatched Count, Reconciled Matches, Gateway Breakdown (bKash vs Nagad count).
   - Transactions Table:
     - Gateway pill (Pink for bKash, Orange for Nagad).
     - TrxID (monospace font with 1-click clipboard copy).
     - Sender Phone number.
     - Amount received in BDT (`৳`).
     - Cash-out fee deducted.
     - Status badge (`UNMATCHED` vs `MATCHED`).
     - Linked Order info with copy button.
     - Action: "Link to Order" button for `UNMATCHED` rows.
   - Manual Order Matching Modal:
     - Displays transaction details (Gateway, TrxID, Amount, Sender Phone).
     - Smart Order Auto-Suggestions: queries `GET /orders?search=${tx.senderPhone}` and lists pending candidate orders for 1-click selection.
     - Target Order UUID input field for manual pasting.
     - "Confirm Match" button calling `POST /mfs/match` with `{ transactionId, orderId }`.
     - Upon success, invalidates `['mfs-transactions']` and `['orders']` queries.

#### 🤖 Agent Prompt (Phase 9)
```text
Execute Phase 9: Build MFS payment reconciliation inbox and smart transaction matcher.
1. Reference Api-spec.md §3.7 and prompt.md Phase 9 for MFS reconciliation contracts:
   - List Transactions: GET /mfs/transactions?status={status}&gateway={gateway}&limit=50
   - Manual Match: POST /mfs/match with { transactionId: string, orderId: string }
   - Search Pending Orders: GET /orders?search={senderPhone}&limit=10
2. Implement src/app/dashboard/mfs/page.tsx with bKash and Nagad gateway filtering and 30s polling.
3. Build modal allowing operators to manually bind unmatched TrxIDs to pending orders, featuring phone-based smart order auto-suggestions.
4. Invalidate queryKey ['mfs-transactions'] and ['orders'] upon match to immediately update order status to CONFIRMED.
```

#### ✅ Acceptance Criteria
- Incoming bKash and Nagad transactions display with accurate gateway branding and fee breakdowns.
- Manual match binds transaction to target order, advances transaction to `MATCHED`, and promotes order status to `CONFIRMED`.
- 30-second polling updates the inbox automatically as new SMS webhooks arrive.

---

### Phase 10: Deep Financial Analytics, Revenue Progression & Courier Remittance Audit

#### 🎯 Goal
Build the financial analytics and auditing command center (`/dashboard/analytics`) featuring date range pickers, an interactive revenue progression AreaChart using Recharts, executive metrics, and an itemized courier remittance discrepancy & shortfall audit table with CSV export.

#### 📋 Tasks
1. Implement `src/app/dashboard/analytics/page.tsx`:
   - Date range selector with `dateFrom` and `dateTo` inputs, alongside quick presets: "7 Days", "30 Days", "This Month".
   - Query `GET /reports/executive-kpi?dateFrom={dateFrom}&dateTo={dateTo}` with selected dates (`refetchInterval: 30_000`).
   - Query `GET /reports/remittance-audit?dateFrom={dateFrom}&dateTo={dateTo}` with selected dates (`refetchInterval: 30_000`).
   - KPI Cards: Gross Sales Revenue, Advance MFS Collected, Delivery Success Rate %, RTO Return Leakage Rate %.
   - Revenue Progression Trend Chart (Recharts):
     - `ResponsiveContainer` with `AreaChart`.
     - Linear gradient fill (`#2563eb` Blue → `#ec4899` Pink).
     - Displays weekly/daily revenue volume progression over the date range.
     - Custom styled tooltips showing date and revenue values formatted in BDT (`৳`).
   - Courier Remittance Discrepancy & Overcharge Audit Table:
     - Surfaces all parcels where `RemittedAmount != (CodToCollect - DeliveryCharge)`.
     - Columns: Courier, Consignment ID, COD to Collect, Delivery Fee, Expected Payout, Actual Remitted, Discrepancy (negative in bold red), and Audit Reason.
     - Reason categories:
       - Remittance pending or unpaid disbursement from carrier.
       - Unexpected weight slab surcharge applied by carrier.
       - Carrier overpayment or adjustment credit.
     - Displays total shortfall sum in BDT (`৳`) and unreconciled count.
     - Shows green success state when 0 discrepancies exist.
   - "Export CSV" button generating client-side CSV download of all discrepancy records.

#### 🤖 Agent Prompt (Phase 10)
```text
Execute Phase 10: Build financial analytics and courier remittance discrepancy audit view.
1. Reference Api-spec.md §3.10 and prompt.md Phase 11 for reporting contracts:
   - Executive KPI: GET /reports/executive-kpi?dateFrom={ISO}&dateTo={ISO}
   - Remittance Audit: GET /reports/remittance-audit?dateFrom={ISO}&dateTo={ISO}
2. Implement src/app/dashboard/analytics/page.tsx with date range filtering and quick presets (7D, 30D, Month).
3. Build responsive revenue progression AreaChart using Recharts with multi-stop linear gradient (#2563eb to #ec4899).
4. Build itemized courier remittance audit table highlighting carrier overcharges and payout shortfalls.
5. Provide client-side Export CSV functionality for discrepancy records.
```

#### ✅ Acceptance Criteria
- AreaChart renders revenue progression smoothly across date ranges.
- Remittance audit table accurately surfaces parcels with courier payout shortfalls.
- Date range changes trigger immediate data refresh with new aggregated figures.
- CSV export generates valid spreadsheet file with all discrepancy audit rows.

---

### Phase 11: Production Optimization, Dockerization & E2E Validation

#### 🎯 Goal
Create multi-stage production Docker containerization for `apps/web`, configure Next.js bundle optimizations, ensure cross-browser thermal print fidelity, and validate complete end-to-end user workflows with zero compilation or lint errors across all 8 routes.

#### 📋 Tasks
1. Build `apps/web/Dockerfile`:
   - Multi-stage build (Builder stage: `npm run build`; Runner stage: Alpine Node.js 20 production runner).
   - Non-root user execution (`nextjs:nodejs` UID/GID 1001) and minimal production image footprint (`npm ci --only=production`).
   - Exposes port `3000`.
2. Add `web` service definition into `docker-compose.prod.yml`:
   - Configured with `NODE_ENV=production`, `NEXT_PUBLIC_API_URL=http://api:5000/api/v1`.
   - CPU limit `1.0`, Memory limit `1GB`.
   - Health check: `curl -f http://localhost:3000`.
3. Validate complete production build:
   - Run `npm --prefix apps/web run build` and ensure all 8 application routes (`/`, `/login`, `/dashboard`, `/dashboard/orders`, `/dashboard/inventory`, `/dashboard/couriers`, `/dashboard/mfs`, `/dashboard/analytics`) compile cleanly with zero errors.
4. Conduct cross-browser thermal print verification:
   - Confirm `@media print` rules render exact 4×6 inch output in Chromium (Chrome/Edge) without extraneous margins.

#### 🤖 Agent Prompt (Phase 11)
```text
Execute Phase 11: Production hardening, Dockerization, and frontend validation.
1. Build multi-stage apps/web/Dockerfile optimizing for minimal Alpine footprint and non-root execution (nextjs:nodejs UID 1001).
2. Update docker-compose.prod.yml with web service container and resource limits.
3. Execute npm run build in apps/web and confirm zero compilation or lint errors across all 8 routes.
4. Verify 4x6 print media query renders accurately without UI bleed.
```

#### ✅ Acceptance Criteria
- `npm run build` completes with 100% success across all static and dynamic routes.
- Docker multi-stage container builds cleanly with non-root security.
- Full merchant workflow (Login → Overview → Orders & OTP → Inventory Restock → Courier Dispatch & 4x6 Thermal Label Print → MFS Reconciliation → Analytics & Audit) functions seamlessly.

---

## 5. Master Frontend Verification Checklist

- [ ] **Phase 1 (Tooling & Design System):** Tailwind CSS, Lucide Icons, and `@media print` 4×6 inch rules compile without warnings.
- [ ] **Phase 2 (Auth State & Silent Refresh):** In-memory access token (anti-XSS); 401 interceptor silently refreshes token via cookie without page refresh.
- [ ] **Phase 3 (Login & Entry Point):** Merchant login authenticates credentials; root `/` redirects authenticated users to `/dashboard`.
- [ ] **Phase 4 (Application Shell):** 3-tier layout with sleek sidebar rail, top pill header, tenant shield, live 30s auto-polling clock, and mobile bottom pill nav bar.
- [ ] **Phase 5 (Executive Overview):** Recharts Hero Curved Wave AreaChart, 4 Dual-Metric Stat Pillows, right real-time activity feed, and remittance shortfall alert.
- [ ] **Phase 6 (Order Operations & Risk):** Multi-channel DataGrid, fraud risk score visualization (0-100), OTP dispatch modal, CSR call logging modal, and 6-digit OTP verification.
- [ ] **Phase 7 (Catalog & Stock Control):** SKU variant table, low-stock alerts (< 5 units), and atomic stock adjustment modal calling `PATCH /products/variants/:id/stock`.
- [ ] **Phase 8 (Courier Gateway & Thermal Labels):** Carrier selector (Steadfast, Pathao, RedX), bulk dispatch booking, daily handover manifest download, and dual-mode 4×6 thermal shipping label print engine.
- [ ] **Phase 9 (MFS Payment Reconciliation):** Inbound bKash and Nagad SMS notifications, 30s polling, fee deductions, and smart manual matcher modal with phone-based order suggestions.
- [ ] **Phase 10 (Analytics & Remittance Audit):** Recharts area chart visualizes revenue trend; courier remittance audit table surfaces carrier overcharges and shortfalls with CSV export.
- [ ] **Phase 11 (Production Readiness):** Multi-stage Docker container configured and `npm --prefix apps/web run build` passes with zero compilation errors across all routes.
