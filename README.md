# BRN Verified — Secure Next.js Edition

A Next.js 15 + TypeScript application for secure birth-record searching with Drizzle ORM and PostgreSQL. The project keeps a public registration flow, admin approval gates, and server-side authorization for protected APIs and search data.

## Overview
- Public users can request access to the app via `/register`.
- Accounts remain pending until an administrator approves them.
- Only approved users can access the search pages and protected record APIs.
- Admins can approve, revoke, and inspect user access from `/admin`.
- Search results may be copied in a fixed output format for internal documentation or handoff.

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
7. Start the development app:
   `npm run dev`
8. Open `http://localhost:3001`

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
- Avoid destructive migrations and never drop or overwrite live production data without explicit approval.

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

The test suite includes date validation, leap-year checks, BRN validation, duplicate BRN handling, and empty-field cases.

## GitHub upload
1. Ensure the repo is private and does not contain `.env.local`, raw CSVs, or personal records.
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
6. Run schema setup from a trusted environment before first production use.
7. Test the login flow, approval flow, denied access, and authorized search flow before opening access to users.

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
