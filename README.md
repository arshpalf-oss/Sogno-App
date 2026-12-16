# Sogno Tiramisù storefront and operations app

This repository includes a React/Vite customer storefront and protected staff console. Vercel deployment uses serverless API functions with Neon Postgres; local and self-hosted deployments can use the Express + SQLite API.

## Run locally

Requirements: Node.js 20+ and npm.

```sh
npm ci
ADMIN_PASSWORD='choose-a-private-password-of-at-least-12-characters' npm run dev:app
```

Open http://localhost:5173 for customers and http://localhost:5173/admin for staff. Configure a real, unique password; do not use the example phrase. `dev:app` starts Vite and the API together. SQLite data is persisted in `data/sogno.sqlite` (override with `DB_PATH`). Keep that file private and backed up.

## Deploy entirely on Vercel

The Vercel deployment uses serverless API functions and a Neon Postgres database connected through the Vercel Marketplace. This avoids a separate Render server and avoids trying to persist SQLite on Vercel's ephemeral function filesystem. `vercel.json` rewrites `/admin` and `/track` to the SPA, while `api/[...path].js` implements the API directly against Postgres.

1. In the Vercel project, open **Storage / Marketplace Integrations**, add a Neon Postgres database, connect it to this Vercel project, and make sure `DATABASE_URL` is available to Production and Preview.
2. In Vercel **Settings → Environment Variables**, set `ADMIN_PASSWORD` to a private password of at least 12 characters. This value is used only in server-side functions; it is not included in the browser bundle or source.
3. Redeploy the Vercel project from `main`. On the first API request, the function creates the tables and seeds the initial catalog. Orders, products, settings, tracking events, and sessions are stored in Postgres.
4. Visit `https://YOUR-DOMAIN/admin`, sign in, verify the catalog and settings, and place a test order before launch.

### WhatsApp-only fallback (no database)

If you do not want a database, skip the Neon setup and set `SOGNO_WHATSAPP_NUMBER` in Vercel to the business WhatsApp number in international digits (for India, start with `91`; do not include `+`, spaces, or punctuation). The storefront still displays its built-in menu. If online order creation is unavailable, checkout prepares the customer's order message and opens WhatsApp. Staff must receive the sent message, confirm the order, check stock, arrange delivery, and verify payment manually. A WhatsApp message is not automatically a placed order. Without a database, `/admin` inventory editing, durable order history, shared tracking/status updates and server-side saved settings are unavailable.

The Express/SQLite server remains available for self-hosting, but is not required for Vercel. Do not configure `SOGNO_API_URL` for the Vercel-native mode.

## Current operational features

- Server-validated catalog, inventory, business open/closed and delivery enabled switches.
- Validated orders saved in the configured persistent database (Neon Postgres on Vercel, SQLite for local/self-hosted use) with server-priced totals, delivery fee, payment method/status, contact/address, PIN, status and configurable ETA.
- Admin sign-in using a server-only password secret (or bcrypt hash), HTTP-only SameSite cookie sessions, 12-hour expiry and login attempt throttling.
- Staff order queue with status updates; PIN allowlist; fees, free-delivery minimum and preparation/delivery time estimates.
- Checkout supports cash on delivery and an optional UPI deep link when staff configure the merchant VPA. Customer order status can be tracked using order reference + phone; staff status updates are recorded and refresh on the customer tracking page.
- Staff can launch WhatsApp/call actions and Google Maps directions for each delivery. Staff can manually mark payment as verified after checking bank/UPI records.
- Staff can configure per-PIN delivery fee overrides (or use the base fee) to model delivery zones; this is manually maintained and is not a live distance calculation.

## Launch-critical integrations / business decisions still required

UPI payment is a UPI-app deep link, not a gateway transaction: the customer leaves the site to pay and staff must independently match the credited payment in the bank/UPI account before marking it verified. No payment webhook or automatic fraud/duplicate verification exists. Delivery uses an operator-maintained PIN allowlist; Google Maps links open directions but do not calculate distance-based prices, provide live rider GPS, or guarantee route time. ETA is a configurable estimate. There is no courier/rider app, proof-of-delivery flow, automated customer WhatsApp/SMS, refund workflow, GST invoice generation, analytics, multi-user roles, or production monitoring. These need provider accounts, credentials, verified business details, and operational policies before claiming Zomato/Swiggy parity.

Before accepting live orders, verify legal business details and service PINs, configure the admin secret and HTTPS, test COD handoff and cancellation/refund policy, arrange food safety/allergen disclosures and delivery staffing, and test a real device-to-server order. Do not put secrets in frontend environment variables or commit them.
