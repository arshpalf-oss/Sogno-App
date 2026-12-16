# Sogno · Moradabad

Next.js App Router storefront and staff console for Sogno’s eggless, pure-vegetarian tiramisu business. Uses TypeScript, Mongoose/MongoDB Atlas, server-side order validation, and deploys as Vercel functions. The previous Vite/Neon/SQLite implementation is retired.

## Local development

Node.js 20+ and npm are required.

```sh
npm ci
cp .env.example .env.local # fill in private values
npm run dev
```

Visit `http://localhost:3000`, `/track`, and `/admin`. MongoDB Atlas must be configured and reachable. For first-owner login set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and a random `ADMIN_SESSION_SECRET` of at least 32 characters; the first successful matching login creates the owner account. Never commit `.env.local` or expose secrets via `NEXT_PUBLIC_` variables. Load the example menu with `npm run seed` after configuring MongoDB; this seeds illustrative products and categories only.

## Vercel deployment

1. Import this repository into Vercel and use the Next.js framework preset.
2. Set `MONGODB_URI` (Atlas database/user/network access configured), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_SESSION_SECRET` in the Vercel environment. Use unique, high-entropy secrets and restrict the owner email.
3. Optional image proof storage: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (authenticated assets). If omitted, customers may submit a UTR without an image; image uploads are safely disabled.
4. Optional WhatsApp Cloud API: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_TEMPLATE_ORDER_AWAITING_PAYMENT`, and `WHATSAPP_TEMPLATE_ORDER_CONFIRMED`. Create/approve matching templates and configure `/api/whatsapp/webhook` in Meta. Sending is opt-in and only attempted when a template is configured.
5. Configure Vercel Cron to call `/api/cron/payments/expire` periodically with `Authorization: Bearer <CRON_SECRET>`; set `CRON_SECRET`. MongoDB transactions require an Atlas replica set (Atlas provides this).
6. Deploy to Preview first. Verify owner bootstrap, catalog, guest order, UPI proof review, COD, tracking and expiry against a non-production database before Production.

## Validation

- `npm run build` — production build and TypeScript check.
- `npm run lint` — ESLint (some existing warnings remain).
- `npm audit` — dependency security audit.

No automated integration test suite or live provider credentials are included. Successful compilation does not validate external integrations or business configuration.

## Operational setup still required

- `src/lib/settings.ts` deliberately contains provisional MDA/city-center coordinates and a sample PIN allowlist. Set the exact pickup address, verified coordinates, real delivery area and fees before enabling delivery. PIN fallback is not distance verification.
- UPI is manual: the QR/deep link does not verify settlement. Staff must match the reference and bank credit before marking it verified. Never treat a screenshot as payment confirmation.
- WhatsApp requires an approved BSP/Cloud API account, template approvals, secure webhook setup, and customer consent. It is not enabled without credentials/templates.
- Cloudinary proof upload is optional and authenticated/private. Configure retention/access policies. No live storage credentials supplied.
- No live maps/geocoding, address autocomplete, scheduled slots, promo/coupon redemption, customer accounts, SMS, refunds, Sentry/monitoring, or automated test suite is configured yet. Do not claim these integrations are live.
- Provision a restricted database user, backups, Vercel security settings, privacy notice/retention policy, food/allergen disclosures, cancellation/refund policy, and operator procedures before launch.
