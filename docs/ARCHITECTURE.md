# Sogno — System Architecture & Implementation Blueprint

Single-brand, mobile-first PWA for **Sogno**, an eggless, pure-vegetarian Tiramisu dessert atelier in **Moradabad, Uttar Pradesh, India**.

---

## 1. Architectural Principles

1. **Integer paise money math**: Every monetary value stored in MongoDB, computed by APIs, or snapshotted on orders uses integer paise (`100 paise = ₹1`). Floats are never used for financial state.
2. **Server-authoritative pricing, serviceability, & state transitions**: Clients send intent (product IDs, variant IDs, add-on IDs, quantities, coordinates/PIN, slot, coupon code, payment method). The server recalculates prices, stock, distance, fees, discounts, packaging, tax, and totals from MongoDB records and enforces all order/payment transitions.
3. **Asia/Kolkata (IST) operational clock**: UTC timestamps are stored in MongoDB; all business-hour checks, weekly/holiday closures, same-day cutoffs, delivery slots, order number dates (`SOG-YYYYMMDD-XXXX`), and "Today's orders" aggregations use IST (`Asia/Kolkata`).
4. **Atomic reservation & anti-overselling**: Prepaid (`upi` / `bank_transfer`) orders atomically reserve stock (`reservedCount`) and delivery slot capacity (`bookedCount`) using conditional updates. Expired or cancelled orders idempotently release reservations.
5. **Modular provider abstractions**:
   - Database: Real **MongoDB Atlas + Mongoose** (all 24 collections & indexes in `src/lib/db/models/`), paired with an explicit opt-in schema-validated local demo/test adapter (`SOGNO_ALLOW_DEMO_STORE=true`) strictly gated off in production.
   - Payments: Manual UPI QR/deep link, bank transfer, and COD behind `PaymentProvider` so Razorpay/Cashfree can be added later without altering the `Order` model.
   - WhatsApp: Official Meta Cloud API + BSP-ready `WhatsAppProvider` with 13 approved templates, HMAC webhook verification, idempotency, and safe mock logger fallback.
   - Maps: `MapProvider` supporting Haversine road-factor calculation, OpenStreetMap Nominatim, Google Maps Distance Matrix, and Mapbox Directions.
   - Storage: `StorageProvider` supporting Vercel Blob, Cloudinary, and private local disk behind short-lived HMAC-signed URLs.
   - Alerts/Monitoring: Optional internal email alert hook + structured PII-safe logger + Sentry instrumentation hook.

---

## 2. File / Folder Structure

See `src/app/` (App Router storefront, `/admin` portal, `/api/*` route handlers), `src/components/` (accessible UI primitives, brand, storefront, admin), `src/lib/` (`domain/`, `validation/`, `security/`, `auth/`, `db/`, `maps/`, `storage/`, `whatsapp/`, `payments/`, `notifications/`, `monitoring/`, `services/`), `scripts/seed.ts`, and `tests/`.

---

## 3. Entity Relationship Map (24 MongoDB Collections)

1. `AdminUser` — Owners & managers (`role`, `permissions`, `passwordHash`, `sessionVersion`, future `totpEnabled`/`totpSecretEncrypted`)
2. `StaffUser` — Operational staff (`payment_verifier`, `kitchen_staff`, `dispatcher`, `support`)
3. `Customer` — Internal customer profile keyed by unique E.164 `normalizedPhone`
4. `Address` — Future OTP-gated saved addresses (not exposed to guests in v1)
5. `Category` — Menu categories (`slug`, `sortOrder`, `status`: active/hidden/unavailable)
6. `Product` — Menu items (`eggless`, `pureVeg`, ingredients, allergens, serving size, storage, prepTime, addOns, image gallery, status)
7. `ProductVariant` — Size/portion SKUs linked to `Product` (`pricePaise`, `servingSize`, `stockScope`)
8. `Inventory` — Atomic stock counters (`scope`: unlimited/daily/slot, `totalCapacity`, `reservedCount`, `committedCount`, `returnAt`)
9. `DeliveryConfiguration` — Singleton: MDA Moradabad center lat/lng, `maxRadiusKm` (15), `feeMode`, `bands[]`, `freeDeliveryThresholdPaise`, `minOrderPaise`, `peakSurcharge`, `roadMultiplier`
10. `DeliveryZone` — PIN code & locality fallback rules, fee/distance overrides, COD eligibility, manual blocks
11. `DeliverySlot` — Delivery/pickup windows, `maxOrders`, lead time, blackout dates, slot bookings map
12. `DeliveryAssignment` — Flexible internal staff or third-party rider/service assignment
13. `Cart` — Server-side session cart snapshot (TTL indexed)
14. `Order` — Full immutable snapshots (`itemsSnapshot`, `customerSnapshot`, `addressSnapshot`, `deliveryCalcSnapshot`, `slotSnapshot`, `totalsSnapshot`, `policySnapshot`), statuses, deadlines, `inventoryState`
15. `PaymentRecord` — Payment attempts, manual verifications, COD cash collections, manual refunds/adjustments
16. `PaymentProof` — Private storage key, MIME, size, UTR reference, linked order/payment
17. `OrderEvent` — Immutable timeline events with timestamp, actor, before/after state, public message
18. `Coupon` — Fixed/percentage discount rules, caps, limits, zone/product/category scopes
19. `CouponRedemption` — Unique redemption ledger enforcing per-customer and global caps
20. `WhatsAppMessageLog` — Inbound/outbound log, unique `providerMessageId`, status tracking, retries, safe error details
21. `AdminAuditLog` — Immutable admin/financial audit trail (actor, timestamp, before/after diff, mandatory reason)
22. `StoreSettings` — Singleton business config (brand, colors, hours, closures, cutoff, GST/FSSAI, UPI/Bank/COD/proof rules, policies, FAQs, banners, templates)
23. `Notification` — Internal staff alert feed (proof submitted, order expired, WA failure, low stock)
24. `SupportTicket` — Optional tracked customer support issues linked to order/phone

---

## 4. Order & Payment State Machine

**Order statuses**: `draft`, `awaiting_payment`, `payment_review`, `confirmed`, `preparing`, `ready_for_pickup`, `out_for_delivery`, `delivered`, `picked_up`, `cancelled`, `expired`, `failed_delivery`

**Payment statuses**: `pending_payment`, `proof_submitted`, `under_review`, `verified`, `rejected`, `expired`, `cash_due`, `cash_collected`, `refunded`, `partially_refunded`

**Terminal order states**: `delivered`, `picked_up`, `cancelled`, `expired`, `failed_delivery` (financial adjustments/refunds/COD settlement remain allowed with audit log & mandatory reason).

Enforced server-side in `src/lib/domain/state-machine.ts`.

---

## 5. API Route List

- **Public**: `GET /api/health`, `GET /api/storefront`, `POST /api/serviceability`, `GET /api/slots`, `POST /api/cart/validate`, `POST /api/checkout`, `POST /api/orders/lookup`, `GET /api/orders/[orderNumber]`, `POST /api/orders/[orderNumber]/payment-proof`, `POST /api/orders/[orderNumber]/cancel`
- **Media**: `GET /api/media/proof/[proofId]` (HMAC signed, time-limited), `GET /api/media/public/[filename]`
- **Webhooks**: `GET|POST /api/webhooks/whatsapp` (hub verify + HMAC-SHA256 + idempotency)
- **Cron** (`Authorization: Bearer $CRON_SECRET`): `GET|POST /api/cron/expire-orders`, `/api/cron/payment-reminders`, `/api/cron/slot-reminders`
- **Admin** (Cookie session + RBAC): `/api/admin/auth/{login,logout,me}`, `/api/admin/dashboard`, `/api/admin/orders`, `/api/admin/orders/[id]/{,status,assign,refund,note,resend-whatsapp}`, `/api/admin/payments/queue`, `/api/admin/payments/[orderId]/{verify,reject,clarify,cod-collected}`, `/api/admin/categories`, `/api/admin/products` (+ `/bulk-status`), `/api/admin/inventory`, `/api/admin/coupons`, `/api/admin/customers`, `/api/admin/settings` (+ `/payments`, `/delivery`, `/zones`, `/slots`), `/api/admin/uploads`, `/api/admin/reports` (+ `/export`), `/api/admin/whatsapp`, `/api/admin/audit`, `/api/admin/staff`

---

## 6. Environment-Variable Checklist

See `.env.example` for copy-ready defaults:

| Group | Variables | Required in Prod? |
|---|---|---|
| Core | `APP_URL`, `NODE_ENV` | Yes |
| Database | `MONGODB_URI`, `MONGODB_DB_NAME` | Yes (MongoDB Atlas) |
| Security / HMAC | `SESSION_SECRET`, `TRACKING_TOKEN_SECRET`, `MEDIA_SIGNING_SECRET`, `CRON_SECRET` | Yes (32+ char CSPRNG secrets) |
| Storage | `STORAGE_PROVIDER` (`local` / `vercel_blob` / `cloudinary`), `BLOB_READ_WRITE_TOKEN`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Yes (cloud provider recommended on serverless) |
| Maps | `MAPS_PROVIDER` (`haversine` / `osm` / `google` / `mapbox`), `GOOGLE_MAPS_API_KEY`, `MAPBOX_ACCESS_TOKEN` | Optional (`haversine` default) |
| WhatsApp | `WHATSAPP_PROVIDER` (`mock` / `meta`), `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Optional in dev; required for live WA |
| Email Alerts | `EMAIL_PROVIDER` (`none` / `resend`), `RESEND_API_KEY`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO` | Optional |
| Monitoring | `SENTRY_DSN` | Optional |
| Seeding | `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD`, `SEED_STAFF_PASSWORD` | Seed script only |

---

## 7. Order & Payment State-Transition Matrix

| From Order Status | Permitted Next Statuses | Guard / Condition |
|---|---|---|
| `awaiting_payment` | `payment_review`, `cancelled`, `expired` | Proof submitted / customer or staff cancel / cron past `paymentExpiresAt` |
| `payment_review` | `confirmed`, `awaiting_payment`, `cancelled` | Staff verify (bank checked) / reject or clarify (mandatory reason) / cancel |
| `confirmed` | `preparing`, `cancelled` | Kitchen starts prep / cancel with reason + restock option |
| `preparing` | `ready_for_pickup` (pickup), `out_for_delivery` (delivery), `cancelled` | Fulfillment-specific route strictly enforced server-side |
| `ready_for_pickup` | `picked_up`, `cancelled` | Pickup handover (+ optional COD `cash_collected`) |
| `out_for_delivery` | `delivered`, `failed_delivery` | Delivery completed (+ optional COD `cash_collected`) / failed with reason |
| `delivered`, `picked_up`, `cancelled`, `expired`, `failed_delivery` | Terminal | Financial refunds/adjustments & COD settlement remain audit-logged |

Payment status guards: `pending_payment` → `proof_submitted` → `verified` (commits stock) OR `rejected` (allows resubmission); `pending_payment` → `expired` (releases stock/slots); COD orders start in `cash_due` → `cash_collected`; verified/collected payments may transition to `partially_refunded` or `refunded` with mandatory reason & audit entry.

---

## 8. UI Page Catalog

- **Storefront (7 routes)**: `/`, `/menu`, `/cart`, `/checkout`, `/track`, `/orders/[orderNumber]`, `/policies/[slug]` (`privacy`, `terms`, `cancellation`, `allergens`, `about`).
- **Admin Console (15 routes)**: `/admin/login`, `/admin`, `/admin/payments`, `/admin/orders`, `/admin/orders/[id]`, `/admin/orders/[id]/print`, `/admin/menu`, `/admin/inventory`, `/admin/coupons`, `/admin/customers`, `/admin/reports`, `/admin/whatsapp`, `/admin/audit`, `/admin/staff`, `/admin/settings`, `/admin/settings/payments`.

---

## 9. Exact Assumptions & Milestone Build Plan

**Assumptions**:
- Center coordinates default to MDA Moradabad (`28.8640, 78.7580`), editable from `/admin/settings`.
- All prices, tax, packaging, and delivery fees are stored in integer paise (`INR`), formatted for English UI.
- Placeholder GSTIN/FSSAI/UPI VPA (`sogno.moradabad@upi`) and demo catalog are seeded cleanly and editable in Admin.
- Local fallback store (`.sogno-local-db.json`) is strictly for zero-infra local evaluation and tests; production uses `MONGODB_URI` (MongoDB Atlas).
- No third-party payment gateway, customer sign-in/OTP, or separate rider app ships in v1.

**Milestone Build Plan**:
- M1: Pre-implementation blueprint, configs, PWA manifest/SW, generated dessert photography.
- M2: Domain layer (`money`, `phone`, `time`, `delivery`, `pricing`, `state-machine`, `upi`, `cod`), security, RBAC, Zod schemas.
- M3: 24 Mongoose models, repository abstraction (MongoDB + local fallback), seed script, provider adapters (maps, storage, WA, payments, email).
- M4: Core services (`catalog`, `order`, `payment`, `expiry`, `report`) + all 53 API routes.
- M5: Storefront UI (7 pages) + Admin console UI (15 pages) with mobile-first polish.
- M6: Automated Vitest suite (27 tests), `tsc --noEmit`, `next build`, live preview verification, `README.md`.

---

## 10. Automated Test Plan (Implemented in `tests/`)

- `tests/domain.test.ts`: 15 km radius boundary (0 km, bands, 14.95 ok, 15.10 blocked), free-delivery threshold vs peak surcharge, PIN/locality fallback & blocked zones, IST hours/closures/cutoff/slot capacity, unavailable-product blocking, fixed & capped percentage coupons, exclusive/inclusive GST, delivery vs pickup state transitions, COD eligibility matrix, E.164 phone normalization, NPCI `upi://pay` links & UTR check, `scrypt` password hashing, HMAC session/proof/tracking tokens, magic-byte upload rejection, CSV formula neutralization, RBAC matrix, WhatsApp redaction & webhook HMAC.
- `tests/flows.test.ts`: UPI order creation with 30-min deadline & server-authoritative pricing, idempotent checkout, outside-15 km rejection + pickup fallback, 5-way concurrent oversell race against stock=2, proof submit → reject → resubmit → verify lifecycle, COD item block + cash collection, 30-min unpaid expiry + proof-submitted grace protection, customer self-cancel stock release, WhatsApp webhook deduplication.

---

## 11. Deployment & Phased Roadmap

- Phase 1 (implemented in this codebase): Full launch MVP storefront, checkout, manual UPI/Bank/COD, 30-min expiry, WhatsApp integration, order tracking, admin panel, reports, audit logs, tests, deployment docs.
- Phase 2: SMS/WhatsApp OTP customer accounts & saved addresses, advanced support ticket portal, delivery-partner portal, enhanced PWA push notifications.
- Phase 3: Multi-city/multi-store, real payment gateway (Razorpay/Cashfree via `PaymentProvider`), rider app integration, loyalty/subscriptions/party catering, Hindi i18n.
