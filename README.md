# Sogno Tiramisù storefront and operations app

This repository now includes a React/Vite customer storefront and a Node/Express + SQLite ordering API with a protected staff console.

## Run locally

Requirements: Node.js 20+ and npm.

```sh
npm ci
ADMIN_PASSWORD_HASH="$(node -e 'console.log(require("bcryptjs").hashSync(process.argv[1], 12))' 'use-a-long-unique-password')" npm run dev:app
```

Open http://localhost:5173 for customers and http://localhost:5173/admin for staff. Configure a real, unique password; do not use the example phrase. `dev:app` starts Vite and the API together. SQLite data is persisted in `data/sogno.sqlite` (override with `DB_PATH`). Keep that file private and backed up.

For a production build, run `npm run build`, then set `NODE_ENV=production`, `ADMIN_PASSWORD_HASH`, and optionally `PORT` / `DB_PATH` before starting `npm run server`. The API serves `dist/` and the SQLite database must be on persistent storage. Terminate TLS at a trusted HTTPS reverse proxy. Set secure backups, monitoring, firewall rules and operating-system updates before launch.

## Current operational features

- Server-validated catalog, inventory, business open/closed and delivery enabled switches.
- Validated orders saved in SQLite with server-priced totals, delivery fee, payment method/status, contact/address, PIN, status and configurable ETA.
- Admin sign-in with bcrypt password hash, HTTP-only SameSite cookie sessions, 12-hour expiry and login attempt throttling.
- Staff order queue with status updates; PIN allowlist; fees, free-delivery minimum and preparation/delivery time estimates.
- Checkout supports cash on delivery and an optional UPI deep link when staff configure the merchant VPA. Customer order status can be tracked using order reference + phone; staff status updates are recorded and refresh on the customer tracking page.
- Staff can launch WhatsApp/call actions and Google Maps directions for each delivery. Staff can manually mark payment as verified after checking bank/UPI records.
- Staff can configure per-PIN delivery fee overrides (or use the base fee) to model delivery zones; this is manually maintained and is not a live distance calculation.

## Launch-critical integrations / business decisions still required

UPI payment is a UPI-app deep link, not a gateway transaction: the customer leaves the site to pay and staff must independently match the credited payment in the bank/UPI account before marking it verified. No payment webhook or automatic fraud/duplicate verification exists. Delivery uses an operator-maintained PIN allowlist; Google Maps links open directions but do not calculate distance-based prices, provide live rider GPS, or guarantee route time. ETA is a configurable estimate. There is no courier/rider app, proof-of-delivery flow, automated customer WhatsApp/SMS, refund workflow, GST invoice generation, analytics, multi-user roles, or production monitoring. These need provider accounts, credentials, verified business details, and operational policies before claiming Zomato/Swiggy parity.

Before accepting live orders, verify legal business details and service PINs, configure the admin secret and HTTPS, test COD handoff and cancellation/refund policy, arrange food safety/allergen disclosures and delivery staffing, and test a real device-to-server order. Do not put secrets in frontend environment variables or commit them.
