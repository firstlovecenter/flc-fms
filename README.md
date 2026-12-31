# Church Facility Management System (CFMS)

Single-tenant facility management platform built with **Next.js 14 App Router**, **Prisma ORM**, **PostgreSQL**, and **TailwindCSS**.

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Set up environment variables
```bash
cp .env.example .env.local
# Fill in all values — see comments in .env.example
```

### 3. Set up the database
```bash
# Create the schema (works on an empty database)
npm run db:deploy

# Seed with test data. Set the three SEED_*_PASSWORD values first.
npm run db:seed
```

### 4. Run the dev server
```bash
npm run dev
```

---

## Single-Tenant Mode

This project now runs in single-tenant mode.
There is no tenant/campus resolution env variable required anymore.
Auth now uses a unified `/login` page for both staff and patrons.

---

## Seeded Credentials

| Role             | Email                     | Password                             |
|------------------|---------------------------|--------------------------------------|
| Super Admin      | admin@example.com         | `SEED_SUPER_ADMIN_PASSWORD` you set  |
| Facility Manager | fm@firstlovecenter.com    | `SEED_FM_PASSWORD` you set           |
| Vicar            | vicar@firstlovecenter.com | `SEED_VICAR_PASSWORD` you set        |

---

## Project Structure

```
src/
├── app/
│   ├── (auth)/          # Login & register pages
│   ├── (super-admin)/   # Super Admin portal
│   ├── (campus)/        # Staff portal (route group name)
│   ├── (patron)/        # Patron portal
│   └── api/
│       ├── webhooks/    # Paystack, Flutterwave, Hubtel
│       └── payments/    # Callback handler
├── actions/             # All Server Actions
│   ├── auth.actions.ts
│   ├── booking.actions.ts
│   ├── expense.actions.ts
│   ├── facility.actions.ts
│   ├── maintenance.actions.ts
│   └── payment.actions.ts
├── lib/
│   ├── auth/            # JWT session + guards
│   ├── db/              # Prisma client
│   ├── notifications/   # SMS (BMS) + Email (notifyGo)
│   ├── crypto.ts        # AES-256-GCM for secrets at rest
│   ├── audit.ts         # Fire-and-forget audit logger
│   ├── redis.ts         # Redis client + rate limiter
│   └── utils.ts
└── middleware.ts        # Auth + role routing
```

---

## File Storage (Cloudflare R2)

Uploads (facility/item/inventory images, profile pictures, receipts, storeroom
handover photos) are stored in the private R2 bucket `flc-fms-media`, bound to
the Worker as `MEDIA` in `wrangler.jsonc`, and served through
`/api/media/<key>` (`src/lib/storage/media.ts`). Files under `receipts/` and
`handover/` are only served to signed-in staff. Under `next dev` there is no
binding, so files are written to `.data/media/` instead.

Booking FAQs and terms are edited at `/bookings/content` and stored in the
`site_settings` table under the `bookingContent` key.

---

## SMS Integration (FlashSMS)

The system calls the FlashSMS v2 API:

```
POST <FLASHSMS_API_URL>/sms/send
Authorization: Bearer <FLASHSMS_API_KEY>
{
  "phones": ["+233..."],
  "message": "...",
  "senderId": "CFMS"
}
```

`FLASHSMS_API_URL` must be the v2 base URL (e.g. `https://app.flashsms.africa/api/v2`) — v1 API keys are not accepted by v2 endpoints. Expected response: `202 Accepted` with `{ "data": { "id": "..." } }`.

Update `src/lib/notifications/sms.ts` if your FlashSMS endpoint differs.

---

## Payment Webhooks

Register these URLs with your payment providers:

| Provider      | Webhook URL                                      |
|---------------|--------------------------------------------------|
| Paystack      | `https://your-domain.com/api/webhooks/paystack`     |
| Flutterwave   | `https://your-domain.com/api/webhooks/flutterwave`  |
| Hubtel        | `https://your-domain.com/api/webhooks/hubtel`       |

---

## Deployment (Vercel)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

Set all env vars from `.env.example` in the Vercel dashboard.

---

## Generate Encryption Key
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Generate JWT Secret
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Deploying to Cloudflare Workers

The app also runs on Cloudflare Workers via the [OpenNext adapter](https://opennext.js.org/cloudflare)
(config: `wrangler.jsonc`, `open-next.config.ts`). The database is reached through a
Hyperdrive config (`flc-fms-db`, query caching **disabled**), bound as `HYPERDRIVE`.

- Server-side variables (`DATABASE_URL`, `JWT_SECRET`, `REDIS_URL`, …) are stored as Worker
  secrets: `npx wrangler secret put NAME` or `npx wrangler secret bulk secrets.json`.
- **OpenNext embeds every value in `.env` into the Worker bundle.** Build for deploy with only
  `NEXT_PUBLIC_*` values present in `.env` (or a CI environment that has only those), and pass
  `SKIP_ENV_VALIDATION=1` so the build doesn't need the
  real server secrets.
- `npm run preview:cf` runs the built Worker locally; `npm run deploy:cf` builds and deploys.
- On Workers, `prisma` and `redis` are created per request (see `src/lib/runtime/request-scope.ts`),
  because Workers cannot reuse a socket across requests.
