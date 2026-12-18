# Tourify Server — Travel Marketplace & Booking Engine API

Production-minded Express + TypeScript + PostgreSQL + Prisma backend for **Tourify**, built with security-first authentication, transaction-safe booking holds, idempotent Stripe Checkout webhooks, role-based access control, and a grounded trip planner.

## Implemented Capabilities

- **Authentication & Security:**
  - HTTP-only `accessToken` + rotating `refreshToken` cookies with reuse detection (`RefreshToken` table + `tokenVersion`) and `/api/v1/auth/logout`.
  - Single-use SHA-256 hashed `VerificationToken` records for email verification and password reset.
  - Strict Zod request & environment validation, Helmet, allowlist CORS, rate limiting, and `AuditLog` tracking.
  - Role-based access control (`TOURIST`, `GUIDE`, `ADMIN`, `SUPER_ADMIN`) with ownership/IDOR checks and mass-assignment protection.
- **Marketplace & Discovery:**
  - Curated `Destination` pages (`/api/v1/destinations`, `/destinations/:slug`).
  - `Listing` search, filtering, map coordinates (`/listings/map-data`), and guide verification/moderation workflows.
  - User `WishlistItem` persistence (`/api/v1/wishlist`) and public support intake (`/api/v1/support/contact`).
- **Atomic Booking & Stripe Payment Lifecycle:**
  - PostgreSQL `$transaction` + `SELECT ... FOR UPDATE` row locking prevents overbooking under concurrent requests.
  - 15-minute `holdExpiresAt` reservation window; expired `PENDING` bookings automatically release capacity (`EXPIRED`).
  - Server-side price computation (`listing.price * travelersCount`) when creating Stripe Checkout Sessions.
  - Raw-body Stripe webhook signature verification + idempotent `PaymentEvent` tracking (`checkout.session.completed`, `checkout.session.expired`, `payment_intent.payment_failed`, `charge.refunded`).
  - Admin payout release and Stripe refund processing (`POST /api/v1/payments/:paymentId/refund`).
- **Grounded AI Trip Planner (`POST /api/v1/ai/plan-trip`):**
  - Strictly grounded in active database `Listing` records (never fabricates tours or pricing) with a deterministic rule-based fallback when no LLM API key is configured.
- **API Documentation:** OpenAPI 3.0 JSON available at `GET /api/docs.json`.

## Architecture Overview

```mermaid
flowchart LR
  Client["Next.js 16 Client (SSR + Server Actions)"] -->|"HTTPS + HTTP-only Cookies"| API["Express 5 API (/api/v1)"]
  API -->|"Zod + JWT + RBAC"| Services["Domain Services"]
  Services -->|"Prisma + SELECT FOR UPDATE"| PG[("PostgreSQL 16")]
  Services -->|"Checkout + Refunds"| Stripe["Stripe API"]
  Stripe -->|"Signed Raw Webhook"| Webhook["/payments/stripe/webhook"]
  Webhook -->|"Idempotent PaymentEvent"| PG
  Services -->|"Grounded Prompts / Fallback"| AI["AI / Deterministic Planner"]
```

## Database Entity Relationships

```mermaid
erDiagram
  User ||--o{ Listing : guides
  User ||--o{ Booking : books
  User ||--o{ RefreshToken : owns
  User ||--o{ WishlistItem : saves
  Destination ||--o{ Listing : contains
  Listing ||--o{ Booking : receives
  Listing ||--o{ Review : has
  Booking ||--o| Payment : settles
  Payment ||--o{ PaymentEvent : logs
  User ||--o{ Availability : sets
```

## Local Development Setup

1. Copy `.env.example` to `.env` and configure local PostgreSQL (`DATABASE_URL`, `DIRECT_URL`), `JWT_SECRET`, `JWT_REFRESH_SECRET`, and optional Stripe/OpenAI keys.
2. Install dependencies and run migrations:
   ```bash
   npm ci
   npx prisma generate
   npx prisma migrate deploy
   npm run seed:demo
   ```
3. Run development server:
   ```bash
   npm run dev
   ```

## Verification Commands

```bash
npx tsc --noEmit
npm run lint
npm run build
npm test
```

Vitest integration tests execute against a real PostgreSQL test database (`tests/milestone1.auth-security.test.ts`, `tests/milestone2.marketplace.test.ts`, `tests/milestone3.booking-payment.test.ts`, `tests/milestone4-5.dashboard-ai.test.ts`).

## Local PostgreSQL & Demo Environment Notes

- **Temporary PostgreSQL 16 Instance:** If running on the local `/tmp/tourify-pg/data` cluster on port `5433` (`/tmp/tourify-pg/run`), start and stop it safely with:
  ```bash
  /usr/lib/postgresql/16/bin/pg_ctl -D /tmp/tourify-pg/data -l /tmp/tourify-pg/pg.log -o "-k /tmp/tourify-pg/run -p 5433" start
  /usr/lib/postgresql/16/bin/pg_ctl -D /tmp/tourify-pg/data stop
  ```
  Note: `/tmp` is cleared on OS reboot; for persistent storage across reboots, initialize a data directory under your home directory or use Docker Compose.
- **Offline Email Safety:** When `NODE_ENV=development`, Brevo email failures are logged to stderr without failing local demo flows; production mode keeps strict email delivery enforcement.
- **Stripe Test-Mode Webhooks:** For live test-card checkout settlement locally, run:
  ```bash
  stripe listen --forward-to localhost:5000/api/v1/payments/stripe/webhook
  ```
