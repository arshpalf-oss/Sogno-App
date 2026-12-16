# Sogno — Eggless Artisan Tiramisu Ordering Platform (Moradabad, India)

A production-ready, mobile-first Progressive Web App (PWA) built for **Sogno**, an eggless, pure-vegetarian, single-brand Tiramisu business serving **Moradabad, Uttar Pradesh** within a configurable 15 km delivery radius from MDA Moradabad (`28.8640, 78.7580`) plus self-pickup.

> **Architecture & Pre-Implementation Design**: See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the complete file/folder structure, 24-collection ERD, order/payment state-transition tables, full API route catalog (53 handlers), environment-variable checklist, assumptions, milestone build plan, UI page catalog, and test plan.

---

## Core Business & Security Highlights

- **100% Eggless & Pure Vegetarian**: Prominently displayed across storefront headers, product cards, detail modals, cart, checkout, and printable invoices.
- **No Payment Gateway in v1 (Manual Staff Verification)**:
  - Dynamic **NPCI `upi://pay`** deep links & scannable QR codes with exact order amounts (integer paise precision).
  - Static fallback QR upload from `/admin/settings/payments`.
  - Optional bank transfer details (off by default).
  - **Cash on Delivery (COD)** with global kill-switch + order-value, delivery-zone, product, category, pickup, and slot eligibility controls.
  - Strictly server-enforced workflow: `awaiting_payment` / `pending_payment` (30-min deadline + atomic stock & slot reserve) → customer submits UTR/proof (`payment_review` / `proof_submitted`) → staff verifies (`confirmed` / `verified`, commits stock, sends WhatsApp confirmation) or rejects/requests clarification with mandatory reason → automated cron expires unpaid orders and releases stock/slots while protecting proof-submitted orders inside a grace period.
- **Guest Checkout in v1 (No Forced Sign-In)**: Collects name, normalized Indian E.164 phone (`+91XXXXXXXXXX`), address, and **separate** consents for transactional WhatsApp vs marketing. No saved addresses are surfaced pre-OTP.
- **Zero-Trust Server Computation**: Prices, add-ons, packaging fee, delivery fees, free-delivery thresholds, peak surcharges, GST, coupon discounts, 15 km radius/PIN/locality eligibility, IST hours/cutoffs, slot capacity, stock, COD eligibility, and payment statuses are ALWAYS computed and enforced server-side.
- **Private Payment Proofs**: Stored outside `public/` (`.sogno-uploads/proofs/` locally, or Vercel Blob / Cloudinary in production). Magic-byte file validation rejects spoofed MIME types/HTML/SVG/executables. Served only via short-lived HMAC-signed URLs (`300s` TTL) or authenticated `payments:view_proof` RBAC sessions with `Cache-Control: private, no-store`.
- **Official Meta WhatsApp Business Cloud API Adapter**: 13 transactional templates logged in `WhatsAppMessageLog`, E.164 normalization, HMAC-SHA256 webhook verification, idempotent replay deduplication, retry-safe mock fallback in local dev, and strict PII redaction (never sends proofs, full street addresses, bank credentials, or secrets).
- **24 MongoDB Collections (Mongoose 8)** with a dual-mode repository adapter:
  - Uses **MongoDB Atlas** (`findOneAndUpdate` + `$expr` atomic updates) when `MONGODB_URI` is set.
  - Automatically falls back to a synchronous, atomic local JSON store (`.sogno-local-db.json`, or in-memory during Vitest) when `MONGODB_URI` is absent so you can explore the complete storefront and admin console immediately.

---

## Tech Stack

- **Framework**: Next.js 15 App Router, React 19, TypeScript
- **Styling**: Tailwind CSS v4 (warm cream, ivory, espresso, cocoa, gold, sage & rust palette), self-hosted `@fontsource` Cormorant Garamond / Plus Jakarta Sans / JetBrains Mono, accessible custom UI primitives (`src/components/ui/`)
- **Data**: MongoDB Atlas + Mongoose 8 (`src/lib/db/`)
- **Validation**: Zod v3 (`src/lib/validation/schemas.ts`)
- **Charts & QR**: Recharts 3, `qrcode`
- **Icons**: Lucide React
- **Testing**: Vitest 3 (`tests/domain.test.ts`, `tests/flows.test.ts`)
- **Deployment**: Vercel Serverless Functions + Vercel Cron (`vercel.json`)

---

## Quick Start (Local Development)

```bash
npm install
cp .env.example .env.local
# Optional: set MONGODB_URI to connect MongoDB Atlas.
# Without MONGODB_URI, Sogno boots with a local atomic JSON database seeded automatically.
npm run seed          # Seeds MongoDB Atlas (when MONGODB_URI is configured)
npm run dev           # Starts http://localhost:3000
```

### Default Seeded Staff / Admin Accounts (Local Dev Only — Change in Production!)

| Role | Email | Default Password | Permissions |
|---|---|---|---|
| **Owner** | `owner@sogno.in` | `SognoOwner!2026` | Full access (settings, payments, staff, refunds, reports, audit) |
| **Payment Verifier** | `verifier@sogno.in` | `SognoVerify!2026` | View payment queue & proofs, verify/reject/clarify, COD collected |
| **Kitchen Staff** | `kitchen@sogno.in` | `SognoKitchen!2026` | View orders, transition preparing/ready, view inventory |
| **Dispatcher** | `dispatch@sogno.in` | `SognoDispatch!2026` | View orders, assign riders, out-for-delivery/delivered, COD collected |

Override defaults before seeding via `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD`, `SEED_STAFF_PASSWORD`, etc.

---

## Verification Commands

```bash
npx tsc --noEmit      # TypeScript type-check (0 errors)
npx vitest run        # 27 automated unit & transactional flow tests
npm run build         # Production Next.js build (all 76 routes)
```

---

## Key Routes

### Customer Storefront (Mobile-First PWA)
- `/` — Brand hero, eggless/pure-veg promise, interactive Moradabad 15 km serviceability checker, featured & bestsellers, offers banner, ingredients, delivery/pickup info, FAQs, IST hours
- `/menu` — Categories, galleries, variants & add-ons, allergens/ingredients/storage/prep modal, search & filters, strict unavailable-item blocking
- `/cart` — Persistent bag (`sogno_cart_v1`), live server revalidation, delivery/pickup toggle, coupon entry, item/gift notes, full cost breakdown
- `/checkout` — Guest checkout, GPS/manual coordinates or PIN/locality fallback, IST slots, UPI / COD / Bank transfer, separate WhatsApp & marketing consents, terms acceptance, idempotent submission
- `/track` — Rate-limited lookup by Order Number (`SOG-YYYYMMDD-XXXX`) + last 4 digits of mobile
- `/orders/[orderNumber]` — 20s-polled timeline, dynamic NPCI `upi://pay` QR & deep link, countdown timer synced to server clock, UTR & screenshot upload, customer self-cancel (before prep), WhatsApp support
- `/policies/[slug]` — `privacy`, `terms`, `cancellation`, `allergens`, `about`

### Admin & Operations Console (`/admin`)
- `/admin/login` — Secure cookie-based RBAC login (`scrypt` + HMAC session + `sessionVersion` revocation)
- `/admin` — KPI cards, revenue area chart, today's slot utilization, low-stock alerts, recent notifications
- `/admin/payments` — Priority manual UPI payment verification queue with live countdowns, access-controlled proof viewer, mandatory check-bank confirmation modal, rejection/clarification reasons, and COD cash collection
- `/admin/orders` — Search/filter orders by number, customer, phone, locality, status, payment, or fulfillment
- `/admin/orders/[id]` — Full immutable snapshots, permitted status transitions, delivery assignment (internal/3rd-party/unassigned), internal notes, manual refund records, WhatsApp resend, audit history
- `/admin/orders/[id]/print` — Print-optimized packing slip & tax receipt
- `/admin/menu` — Categories & products CRUD, photo uploads, allergen tags, bulk status updates
- `/admin/inventory` — Daily/slot capacity controls (unlimited or numeric), reserved vs committed visibility
- `/admin/coupons` — Fixed/percentage coupon CRUD with caps, usage limits & homepage banner flag
- `/admin/customers` — Guest directory indexed by E.164 phone, consent badges & COD block toggle
- `/admin/reports` — Sales, product, category, Moradabad delivery area, coupon & verification SLA metrics + formula-guarded, audited CSV export
- `/admin/whatsapp` — Outbound/inbound message log & 13 Meta Cloud API template definitions
- `/admin/audit` — Immutable administrative & financial audit log
- `/admin/staff` — Staff/Admin RBAC management with instant session revocation & 2FA-ready fields
- `/admin/settings` — Brand/contact/GST/FSSAI placeholders, MDA Moradabad radius & fee bands, IST hours/cutoffs, PIN/locality zones & slots
- `/admin/settings/payments` — Dedicated manual UPI VPA/payee/dynamic QR/static QR upload, proof rules, COD caps & optional bank transfer settings

---

## Vercel Deployment & Cron Setup

1. Provision a **MongoDB Atlas** cluster and set `MONGODB_URI`.
2. Configure all required secrets from `.env.example` in Vercel Project Settings:
   - `SESSION_SECRET`, `TRACKING_TOKEN_SECRET`, `MEDIA_SIGNING_SECRET`, `CRON_SECRET`
   - Storage: `STORAGE_PROVIDER=vercel-blob` + `BLOB_READ_WRITE_TOKEN` (or `cloudinary` + Cloudinary credentials)
   - WhatsApp (when approved): `WHATSAPP_PROVIDER=meta`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
   - Email alerts (optional): `EMAIL_PROVIDER=resend` + `RESEND_API_KEY` + `ALERT_EMAIL_TO`
3. Deploy to Vercel. `vercel.json` configures a **Vercel Hobby-compatible** daily fallback cron (`0 0 * * *` on `/api/cron/expire-orders`), because Hobby plans reject sub-daily cron expressions.
4. For real-time 5-minute expiry & reminders on Vercel Hobby, choose one of:
   - **GitHub Actions (included)**: Set repository variable `APP_URL` (e.g. `https://your-app.vercel.app`) and secret `CRON_SECRET` (matching Vercel's `CRON_SECRET`) in **Settings → Secrets and variables → Actions**. `.github/workflows/sogno-crons.yml` will call all three secured endpoints (`Authorization: Bearer <CRON_SECRET>`):
     - `/api/cron/expire-orders` (every 5 min) — Expires unpaid orders past deadline & releases reserved stock/slots/coupons.
     - `/api/cron/payment-reminders` (every 5 min) — Sends approaching-deadline WhatsApp reminders (respecting consent).
     - `/api/cron/slot-reminders` (every 15 min) — Sends upcoming slot prep notifications.
   - **External scheduler** (e.g., cron-job.org / Upstash QStash) calling the same endpoints with `Authorization: Bearer <CRON_SECRET>`.
   - **Vercel Pro**: Restore `*/5 * * * *` / `*/15 * * * *` schedules directly in `vercel.json`.
5. Register your Meta WhatsApp Webhook URL as `https://<your-domain>/api/webhooks/whatsapp` with verify token `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, subscribing to `messages`.

---

## Known Notes & Future Roadmap

- **Dependency Audit**: `npm audit` currently reports 8 advisories tied to upstream semver-major upgrades (`mongoose@9`, `next@16`, `zod@4`, `vitest@5`). They were intentionally not force-bumped to keep runtime stability across pinned majors; plan scheduled major upgrades during post-v1 hardening.
- **Modular Phase 2 Hooks**: Payment gateway adapter (`src/lib/payments/provider.ts`), multi-city store scoping, phone/WhatsApp OTP verification for saved addresses, admin TOTP 2FA fields, and third-party/rider portal endpoints are pre-modeled in schemas and interfaces.
