# Urban Garage Cloudflare API

Cloudflare Worker API and D1 schema for booking requests. This service is deployed independently from the TanStack/Lovable frontend and does not modify Lovable-managed Supabase or Drizzle files.

## Routes

- `GET /api/health` — health check.
- `GET /api/availability?date=YYYY-MM-DD` — returns booked and available appointment slots.
- `POST /api/bookings` — stores a booking request with status `pending`.

The supported slots mirror the current website form: 09:00, 10:00, 11:00, 13:00, 14:00, 15:00 and 16:00. An active-slot unique index prevents two pending/confirmed requests from occupying the same date and time.

## GitHub Actions secrets

The deployment workflow expects these repository or organization secrets to be available to this repository:

- `CLOUDFLARE_API_TOKEN` — token with permissions to manage Workers and D1 databases.
- `CLOUDFLARE_ACCOUNT_ID` — Cloudflare account ID.
- `CLOUDFLARE_WORKERS_SUBDOMAIN` — optional; enables the workflow's post-deploy health check.

The workflow finds or creates the D1 database, applies migrations and deploys the Worker. It does not print secret values.

## Important

This first backend release receives and stores booking requests and exposes availability. It does not yet provide an authenticated admin dashboard or confirm bookings automatically. Requests remain pending until an authorized management interface is implemented.
