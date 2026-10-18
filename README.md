# BRN Verified — Secure Next.js Edition

A Next.js 15 + TypeScript application for secure birth-record searching with Drizzle ORM and PostgreSQL. The project keeps a public registration flow, admin approval gates, and server-side authorization for protected APIs and search data.

## Overview
- Public users can request access to the app via `/register`.
- Accounts remain pending until an administrator approves them.
- Only approved users can access search pages, wallet data, and protected record APIs.
- Search is available by name and date; BRN/BRC cannot be used as search criteria.
- Locked search results never return a full BRN to the browser. An approved user's own purchase is required to reveal it.
- Each record unlock costs a fixed server-side ৳30 and can be charged only once per user and record.
- The virtual wallet cannot be withdrawn, transferred, or exchanged for cash. There is no payment gateway or automatic credit.
- Admins can approve, reject, suspend, reactivate accounts, inspect wallet ledgers, and issue audited virtual credits.

## Prerequisites
- Node.js 20 or newer
- PostgreSQL database (e.g. Neon)
- Access to a private GitHub repository for final upload
- Vercel account if you plan to deploy

## Local installation
1. Clone the repository and open the project root.
2. Copy `.env.example` to `.env.local` and set all required values.
3. Install dependencies:
   `npm install`
4. Generate the database schema metadata:
   `npm run db:generate`
5. Run the database setup script for auth/session tables:
   `npm run db:setup`
6. Run migrations for the project schema:
   `npm run db:migrate`
7. Apply the additive wallet and unlock migration:
   `npm run db:migrate-wallets`
8. Start the development app:
   `npm run dev`
9. Open `http://localhost:3001`

## Environment variables
Create a `.env.local` file with values like:

```dotenv
DATABASE_URL="postgresql://user:password@host:5432/db?sslmode=require"
ADMIN_USERNAME="your-admin-username"
ADMIN_PASSWORD="replace-with-a-long-random-secret"
```

Keep `.env.local` out of source control and never publish real credentials in the repo or logs.

## Database setup and migrations
- `database/schema.ts` contains the main Drizzle schema.
- `npm run db:generate` creates migration files in `drizzle/`.
- `npm run db:migrate` applies migrations.
- `npm run db:setup` creates the access-control tables used by login sessions and user approvals.
- `npm run db:migrate-wallets` transactionally adds account status, virtual wallets, an append-only credit/debit ledger, per-user record unlocks, rate-limit counters, and admin account-status audit records. It uses additive/idempotent DDL and does not grant credits or import records.
- Avoid destructive migrations and never drop or overwrite live production data without explicit approval.
- For production, review `database/migrations/0001_wallet_and_unlocks.sql` and obtain explicit approval before applying it to the production database.

## Wallet, unlock, and admin behavior
- Search shows names, DOB, and gender; the BRN is masked until the signed-in approved user pays the fixed ৳30 virtual unlock price.
- The server locks the user's wallet row and commits the debit ledger row and unique unlock row in a single transaction. Duplicate unlock calls for that same user and record return the existing purchase without charging again.
- Admin wallet credits are limited to approved non-admin accounts, whole taka from ৳1 to ৳100,000 per credit, and require a reason plus an idempotency key. There is a per-admin hourly credit rate limit.
- Unlock requests have a per-user rate limit. Failed and successful attempts are counted; already-purchased records remain idempotently readable.
- Users can inspect only their own wallet and transaction history. Admin endpoints and pages enforce role checks server-side.
- Credits are manual internal accounting entries only; they do not represent verified payments, deposits, or withdrawable funds.

## CSV import
The CSV import script accepts a file with these columns:
- `BRN`
- `DOB`
- `বাংলা নাম`
- `English Name`
- `Gender`

Run the import with:

```bash
npm run db:import-csv -- path/to/your-file.csv
```

The importer:
- validates 17-digit BRN values
- accepts ISO dates (`YYYY-MM-DD`) and local formats (`DD/MM/YYYY`, `DD-MM-YYYY`)
- rejects invalid dates and malformed values before writing to PostgreSQL
- deduplicates rows by BRN per batch
- performs safe upserts without deleting existing records
- reports imported, updated, skipped, invalid-date, invalid-BRN, and duplicate counts

## Testing and build
Run the project checks with:

```bash
npm run typecheck
npm test
npm run build
```

The test suite includes date validation, leap-year checks, BRN validation, CSV duplicate handling, locked-record BRN redaction, unlock pricing, record-ID validation, and admin credit validation. Real PostgreSQL concurrency and route authorization tests require a dedicated test database; they are not represented as passed by the local unit suite.

## GitHub upload
1. Prefer a private repository for this sensitive application. If the repository is public, upload source code only: never add `.env.local`, raw CSVs, database dumps, or personal records.
2. Initialize or use the correct Git remote if available.
3. Stage only intended project files.
4. Commit with a clear message.
5. Push only to the correct repository and branch.
6. If GitHub authentication or repo creation is blocked, stop and request the required access.

## Vercel deployment
1. Push the project to a private GitHub repository.
2. Link the repository in Vercel.
3. Add the production environment variables in Vercel: `DATABASE_URL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD`.
4. Use the existing project build command:
   `npm run build`
5. Keep the app environment isolated from public secrets.
6. Review and explicitly approve the additive wallet migration before running `npm run db:migrate-wallets` against production.
7. Test the login flow, approval flow, denied access, and authorized search flow before opening access to users.
8. Add `DATABASE_URL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` in Vercel Environment Variables; never commit or log their values.

## Initial admin setup and security guidance
- The bootstrap admin account is created by matching the configured `ADMIN_USERNAME` and `ADMIN_PASSWORD` during first login.
- Use a strong unique admin password and keep it in environment variables, not in source.
- Approve user accounts explicitly from `/admin`.
- Revoke access and invalidate active sessions when a user should be blocked.
- Keep the repository private and restrict database access to the minimum required.
- Rotate credentials immediately if any private value was exposed in logs, screenshots, chat, or commits.

## Copy result format
The copy button uses this exact format:

```text
Ubrn: <BRN>
Dob: DD/MM/YYYY

<Bangla Name>
<English Name>

Gender: MALE
```

Replace placeholders with the selected record values and preserve the exact line breaks.
