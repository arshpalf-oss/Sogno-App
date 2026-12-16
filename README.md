# Sogno Tiramisù storefront and operations app

This repository now includes a React/Vite customer storefront and a Node/Express + SQLite ordering API with a protected staff console.

## Run locally

Requirements: Node.js 20+ and npm.

```sh
npm ci
ADMIN_PASSWORD='choose-a-private-password-of-at-least-12-characters' npm run dev:app
```

Open http://localhost:5173 for customers and http://localhost:5173/admin for staff. Configure a real, unique password; do not use the example phrase. `dev:app` starts Vite and the API together. SQLite data is persisted in `data/sogno.sqlite` (override with `DB_PATH`). Keep that file private and backed up.

## Deploy the current Vercel frontend with a persistent backend

The browser frontend and SQLite API must both be deployed; Vercel static hosting alone cannot run the SQLite Express server. This repository includes a `render.yaml` blueprint to run the API on Render with a persistent disk and a Vercel serverless API proxy at `/api/*`. `vercel.json` rewrites `/admin` and `/track` to the SPA entry page so deep links do not return Vercel 404s.

1. Deploy this repository as a Render Blueprint using `render.yaml`. Enter a private password of at least 12 characters in the `ADMIN_PASSWORD` secret prompt. It is kept server-side and is not part of the public source code. The blueprint mounts SQLite at `/var/data/sogno.sqlite`; its persistent disk requires a Render plan that supports disks.
2. Copy the deployed API service's public root URL (for example, `https://your-api-service.onrender.com`). In Vercel Project Settings → Environment Variables, set `SOGNO_API_URL` to that root URL for Production and Preview as appropriate.
3. Redeploy the Vercel project from the merged `main` branch. The Vercel function proxies same-origin `/api/*` calls, including the admin login cookie, to the Render API.
4. Open `https://YOUR-DOMAIN/admin` and sign in with the password you entered in Render. Confirm `/api/store` loads, then test an order and staff status update before sharing the site.

If `SOGNO_API_URL` is absent, the Vercel API proxy intentionally returns a clear 503 instead of pretending ordering is operational. For other hosts, run `npm run build` and `npm run server` with `NODE_ENV=production`, a server-only `ADMIN_PASSWORD` of at least 12 characters (or a bcrypt `ADMIN_PASSWORD_HASH`), `DB_PATH` on persistent storage, and HTTPS in front. Back up the database and test restore procedures before launch.

## Current operational features

- Server-validated catalog, inventory, business open/closed and delivery enabled switches.
- Validated orders saved in SQLite with server-priced totals, delivery fee, payment method/status, contact/address, PIN, status and configurable ETA.
- Admin sign-in using a server-only password secret (or bcrypt hash), HTTP-only SameSite cookie sessions, 12-hour expiry and login attempt throttling.
- Staff order queue with status updates; PIN allowlist; fees, free-delivery minimum and preparation/delivery time estimates.
- Checkout supports cash on delivery and an optional UPI deep link when staff configure the merchant VPA. Customer order status can be tracked using order reference + phone; staff status updates are recorded and refresh on the customer tracking page.
- Staff can launch WhatsApp/call actions and Google Maps directions for each delivery. Staff can manually mark payment as verified after checking bank/UPI records.
- Staff can configure per-PIN delivery fee overrides (or use the base fee) to model delivery zones; this is manually maintained and is not a live distance calculation.

## Launch-critical integrations / business decisions still required

UPI payment is a UPI-app deep link, not a gateway transaction: the customer leaves the site to pay and staff must independently match the credited payment in the bank/UPI account before marking it verified. No payment webhook or automatic fraud/duplicate verification exists. Delivery uses an operator-maintained PIN allowlist; Google Maps links open directions but do not calculate distance-based prices, provide live rider GPS, or guarantee route time. ETA is a configurable estimate. There is no courier/rider app, proof-of-delivery flow, automated customer WhatsApp/SMS, refund workflow, GST invoice generation, analytics, multi-user roles, or production monitoring. These need provider accounts, credentials, verified business details, and operational policies before claiming Zomato/Swiggy parity.

Before accepting live orders, verify legal business details and service PINs, configure the admin secret and HTTPS, test COD handoff and cancellation/refund policy, arrange food safety/allergen disclosures and delivery staffing, and test a real device-to-server order. Do not put secrets in frontend environment variables or commit them.
