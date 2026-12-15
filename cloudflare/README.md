# Urban Garage — Cloudflare API

Cloudflare Worker + D1 backend for public appointment requests and the protected administration panel.

## Public API
- `GET /api/health` — service health.
- `GET /api/availability?date=YYYY-MM-DD` — available, booked and blocked slots.
- `POST /api/bookings` — creates a pending booking request.

## Protected admin API
- `POST /api/admin/login` and `POST /api/admin/logout` — password login and session end.
- `GET /api/admin/session` — session status.
- `GET /api/admin/bookings?from=YYYY-MM-DD&to=YYYY-MM-DD` — agenda.
- `PATCH /api/admin/bookings/:id` — confirm, complete, cancel, edit notes or reschedule.
- `GET /api/admin/customers?q=...` — customer list, visit count and service history.
- `GET/POST /api/admin/blocked` and `DELETE /api/admin/blocked/:id` — block and release slots.

Admin sessions use random tokens stored only as SHA-256 hashes in D1, HttpOnly/Secure cookies, and a 12-hour expiry. The admin e-mail and password are Cloudflare Worker secrets and are never sent to the browser.

## Deployment
GitHub Actions provisions or finds `urban-garage-db`, applies migrations, configures Worker secrets, deploys the Worker, and verifies `/api/health`.

Required GitHub organization/repository secrets:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `URBAN_GARAGE_ADMIN_EMAIL` — e-mail used for administrator login.
- `URBAN_GARAGE_ADMIN_PASSWORD` — unique password of at least 20 characters.

The production frontend origin is configured as `https://urban-garage-yl-sites.vercel.app`. Update the workflow if the production domain changes.
