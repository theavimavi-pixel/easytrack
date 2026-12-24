# Security
## In place
- Trust Contract validation; the database mirrors it with CHECK constraints (verified locally on PostgreSQL 15.20 + PostGIS 3.3.2 and reported green on GitHub Actions CI).
- API: GET only (plus authenticated/rate-limited sign-in, MFA, and DPDP POST routes), fixed file whitelist, strict CSP, `nosniff`, no-store, localhost binding.
- Sign-in: HMAC-hashed codes, 10 minute expiry, 5 attempts, 3 codes per 15 minutes, generic errors, SHA-256-hashed sessions (12 hours) backed by real PostgreSQL (`identity.email_codes`, `identity.sessions`) or in-memory dev store.
- Production email delivery: `packages/identity/src/email-provider.ts` sends codes over HTTPS (`resend` or `webhook`) via injected `sendCode` and refuses to fall back to console logging outside development (`NODE_ENV=production` or `dev !== true`).
- Administrator TOTP MFA: RFC 6238 6-digit TOTP (`packages/identity/src/totp.ts`) with AES-256-GCM encrypted secrets at rest (`identity.admin_mfa`), ±1 step drift window, and `last_used_step` replay protection. When `requireAdminMfa: true`, `requireAdmin` returns `403 mfa_required` until the session verifies TOTP (mutation-checked).
- Tenancy: membership re-checked on every call, forged roles ignored, other organisations' ids return "not found". Database Row-Level Security on `tenant.watch_item` verified on PostgreSQL 15.20 + PostGIS 3.3.2 (mutation-checked) and enforced in `createPostgresTenancy` via `SET LOCAL ROLE etn_app` + `app.org_id`.
- DPDP rights: `GET /v1/auth/export` exports all personal data held for the authenticated user without raw tokens or MFA secrets; `POST /v1/auth/delete-account` (requires `{ confirm: "DELETE" }`, same-origin) deletes user, sessions, codes, MFA, and memberships, anonymises `tenant.watch_item.created_by` to `NULL`, and preserves an anonymised audit event.
- Append-only audit log: `audit.event` blocks `UPDATE` and `DELETE` via `BEFORE UPDATE/DELETE` triggers (even for the table owner) and grants only `INSERT, SELECT` to `etn_app` (mutation-checked).
- CI security workflows active in `.github/workflows/ci.yml`: `gitleaks` secret scanning, `npm audit --audit-level=moderate`, and CodeQL for `javascript-typescript`.

## Known gaps
Still missing: NestJS/Fastify wiring and production HTTP entrypoint; no rate limiting outside the `/v1/auth/*` routes; no TLS termination (localhost only, waiting for Cloudflare + AWS Mumbai in Step 6); no automated axe accessibility audit or penetration test yet.

## Reporting
A security contact will be published before any public launch.

## Provider credentials (added with the provider hub)
- Adapters receive credentials by injection at start-up from the secret manager; nothing is read from the repository.
- Hub error details are cut to 200 characters. Still to do: make sure no adapter puts a URL with a key into an error or a log line.

## Known gap: provider detail endpoint
`/v1/health/providers` shows vendor names, plans and usage, so it needs an administrator session (401 without sign-in, 403 for other users, 403 `mfa_required` when `requireAdminMfa` is enabled and MFA is not verified, 404 when sign-in is not configured). The `/status` page is static and asks who you are first; without an administrator session it only shows a sign-in prompt.

## Browser-side data (added with the on-device features)
- Anything read from storage or from the URL hash is untrusted: validated, clipped to 64 characters and capped in number before use.
- Pages restrict browser features with `Permissions-Policy`. Location is requested once, only on a tap, and never leaves the device (the browser check asserts it).


## Step 4 — Framework Security Parity & Tile Server Policy

- **NestJS on Fastify (`apps/api-nest`)**: Applies the exact `Content-Security-Policy`, `Permissions-Policy`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, and `bodyLimit: 2048` on every request via a Fastify `onRequest` hook, and delegates `/v1/auth/*` raw streams directly to `accounts.handle()` so cross-site refusal (`Origin` / `Sec-Fetch-Site`), 415/413/400 checks, and admin TOTP MFA gating remain identical.
- **Next.js (`apps/web-next`)**: Configures `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=()` globally in `next.config.ts`.
- **Map Tile Policy (`packages/ui/src/map-config.ts`)**: Hard-blocks OpenStreetMap community tile servers (`tile.openstreetmap.org`, `a/b/c.tile.openstreetmap.org`, `tile.osm.org`, `tile.openstreetmap.fr`, `tile.opentopomap.org`) and non-HTTPS URLs, and enforces `© OpenStreetMap contributors` attribution.


## Step 5 — Railway Licence & Endpoint Hardening

- **Blocked RailRadar Endpoints**: `validateRailRadarPath` in `packages/rail/src/railradar-adapter.ts` rejects `/pnr`, `/seat`, `/seats`, `/availability`, `/fare`, and `/fares` paths and enforces HTTPS base URLs.
- **Display-Only Licence Gate**: `b2b_api` and `store_history` requests bypass the display cache and are blocked by `packages/providers` before any outbound RailRadar HTTP request is made.


## Step 6 — Production Edge, Telemetry Privacy & Pre-Prod Checklist

- **Network Boundary (`infra/terraform/main.tf`)**: ALB accepts port 443 only from official Cloudflare IPv4 ranges; RDS and Redis reside in private subnets accepting traffic only from ECS app security groups.
- **Telemetry Scrubbing (`packages/observability/src/telemetry.ts`)**: `scrubSensitive` redacts cookies, tokens, API keys, authorization headers, TOTP codes, and email addresses recursively before any event is exported to OpenTelemetry or Sentry.
- **Pre-Production Checklist**: See `docs/ops/SLOS_AND_RUNBOOKS.md` Section 4.


## Step 7 — Additional Module Licence & Consent Controls

- **FlightAware Hard Monthly Cap**: Enforced in `packages/providers` via `FLIGHTAWARE_AEROAPI_STANDARD.limits.monthlyCap`.
- **AIS-140 Owner Consent (DPDP Act)**: `createAis140Adapter` throws `owner_consent_required` before any network call if consent is missing, not granted, or revoked.
- **HTTPS-Only Adapters**: FlightAware, Delhi OTD, and AIS-140 adapters refuse non-HTTPS URLs at construction time.


## Step 8 — Payment Verification & Ledger Security

- **Timing-Safe Signatures**: `packages/booking/src/razorpay.ts` uses `crypto.timingSafeEqual` for HMAC-SHA256 payment and webhook verification.
- **Amount & Replay Protection**: Webhooks must match server-stored `order.amountPaise` exactly and are deduplicated by `eventId`.
- **Policy Fail-Closed**: ONDC metro checkout refuses unregistered companies, and IRCTC booking refuses non-authorised callers.

### Step 9 — Mobile Security & Privacy Controls
- No WebView wrappers permitted (`assertNativeOnlyScreen`).
- Background location blocked at both manifest (`apps/mobile/app.json`) and policy (`assertSingleShotLocation`) layers.
- Sensitive tokens restricted to `expo-secure-store` / OS Keychain / Android Keystore with strict key allow-list (`ALLOWED_SECURE_KEYS`); `AsyncStorage` and `localStorage` rejected.
- Push registration requires explicit DPDP consent; `buildSanitizedPushPayload` strips `email`, `otp`, `code`, `totp`, `token`, `secret`, `cookie`, `authorization`, `phone`, `lat`, `lon`, `coord`, `password`.

### Step 10 — Enterprise B2B & AI Controls
- B2B API keys are generated with `crypto.randomBytes(24)`, stored only as SHA-256 hashes, compared via `crypto.timingSafeEqual`, and scoped strictly to their owning tenant.
- B2B gateway hard-codes `use: 'b2b_api'` and enforces monthly quotas fail-closed before calling upstream adapters.
- AI predictions cannot be emitted with any live label (`assertPredictionLabel` + `validateObservation`).
