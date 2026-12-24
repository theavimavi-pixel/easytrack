# Environment variables
| Name | Used by | Notes |
|---|---|---|
| `PORT` | dev server | Default 3000. Binds to 127.0.0.1 only. |
| `DATABASE_URL` | Postgres repositories & DB tests | Postgres connection URL. Required for `createPostgresAuth`, `createPostgresTenancy`, `createPostgresAuditLog`, and `db/tests`. |
| `ETN_TEST_DB_RESET` | database tests | Must be `1`. Allows `db/tests` to DROP the `live`, `identity`, `tenant`, and `audit` schemas. Never point it at real data. |
| `ETN_ADMIN_EMAILS` | accounts / dev server | Comma-separated emails that count as administrators. Default in development: `admin@example.test`. |
| `AUTH_SECRET` | sign-in & admin MFA | HMAC key for sign-in codes and AES-256-GCM key derivation for TOTP secrets at rest. At least 32 random bytes. Required in production. |
| `ETN_EMAIL_PROVIDER` | email provider (`packages/identity/src/email-provider.ts`) | `resend` or `webhook`. Required outside development; console printing of sign-in codes is refused when `NODE_ENV=production` or `dev !== true`. |
| `ETN_EMAIL_API_KEY` | email provider | Bearer token for the configured HTTPS email provider. Never commit to git. |
| `ETN_EMAIL_FROM` | email provider | Verified sender address (e.g. `no-reply@easytracknow.in`). |
| `ETN_EMAIL_ENDPOINT` | email provider (`webhook` mode) | HTTPS URL for custom email webhook (non-HTTPS URLs are refused). |

Never commit secrets. `.env` files are git-ignored. Production secrets come from a managed secret store.


## Step 4 — MapLibre Vector Tiles / PMTiles (Next.js Web)

- `NEXT_PUBLIC_MAP_STYLE_URL` (optional): Commercial HTTPS MapLibre vector style JSON URL (e.g., from a licensed commercial vector-tile provider). Community OpenStreetMap tile servers are refused at runtime.
- `NEXT_PUBLIC_PMTILES_URL` (optional): Self-hosted HTTPS or relative `.pmtiles` archive URL (e.g., `https://tiles.example.com/india.pmtiles` or `/tiles/india.pmtiles`). Takes precedence over `NEXT_PUBLIC_MAP_STYLE_URL` when set. If neither is configured, the map renders a clean schematic fallback with `© OpenStreetMap contributors` attribution.


## Step 5 — Railways (RailRadar)

- `RAILRADAR_API_KEY` (optional until Developer plan purchased): API key for RailRadar Developer plan (`display_own_app` only, 30,000 req/month cap). Never commit to git.
- `RAILRADAR_BASE_URL` (optional, default `https://api.railradar.in`): Must be HTTPS.


## Step 6 — Production Infrastructure & Observability

- `OTEL_EXPORTER_OTLP_ENDPOINT` (optional): HTTPS collector endpoint for OpenTelemetry traces/metrics.
- `SENTRY_DSN` (optional): Sentry DSN for scrubbed error reporting. Never commit to git.
- `TF_VAR_cloudflare_api_token` / `TF_VAR_cloudflare_zone_id`: Passed via GitHub Environment secrets or local env when running Terraform plan/apply.


## Step 7 — Flights, Buses & Logistics (Optional Until Licensed)

- `FLIGHTAWARE_API_KEY`: Commercial FlightAware AeroAPI Standard key (hard monthly cap in manifest).
- `DELHI_OTD_API_KEY`: Registered Delhi Open Transit Data API key.
- `AIS140_API_KEY` / `AIS140_BASE_URL`: Owner-consented AIS-140 telematics API (HTTPS required).


## Step 8 — Booking & Payments (Future Live Enablement Only)

- `RAZORPAY_KEY_SECRET`: Server-side HMAC secret for payment signature verification (never commit to git).
- `RAZORPAY_WEBHOOK_SECRET`: Server-side HMAC secret for signed Razorpay webhooks (never commit to git).

### Step 9 — Mobile (Expo / Push)
- No mobile secrets committed to git.
- Future live push setup (not configured yet): `EXPO_PUBLIC_API_BASE_URL` (public API base URL only — never store server secrets in `EXPO_PUBLIC_*`).

### Step 10 — Enterprise B2B
- No B2B API keys or tenant secrets are committed to git; keys are generated at runtime and stored only as SHA-256 hashes.
