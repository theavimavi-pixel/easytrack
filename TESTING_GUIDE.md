# Testing guide
- `npm test` runs every suite with Node's built-in runner. `npm run typecheck` runs `tsc`.
- Suites: `packages/contracts` (Trust Contract), `packages/identity` (sign-in, roles, tenancy, RFC 6238 TOTP MFA, AES-256-GCM secret encryption, HTTPS email provider), `packages/ui` (WCAG contrast, label coverage), `apps/api` (endpoints, stream, hardening, assets, HTTP accounts, admin MFA gating, DPDP export/delete), `db/tests` (Row-Level Security, Trust Contract DB `CHECK` constraints, real-Postgres auth/MFA/tenancy/DPDP integration, append-only audit log; needs Postgres + PostGIS).
- Database tests: `DATABASE_URL=... ETN_TEST_DB_RESET=1 npm test` (needs `psql`). They drop `live`, `identity`, `tenant`, and `audit` schemas, so use a throwaway database. Without those variables the 7 database tests are skipped, and the report says so. Verified locally on PostgreSQL 15.20 + PostGIS 3.3.2 (24 Dec 2026: 118/118 pass, 0 skipped).
- Security mutation checks verified:
  - Removing `ENABLE ROW LEVEL SECURITY` on `tenant.watch_item` makes all 3 RLS tests fail.
  - Disabling the `requireAdminMfa` guard in `apps/api/src/accounts.ts` makes the admin MFA HTTP test fail.
  - Removing the `audit_event_no_update` trigger in `0003_persistence_mfa_audit.sql` makes the append-only audit log DB test fail.
- Evidence policy: every result is labelled **run here**, **run in CI** or **not run**. A skipped test is never reported as passed.
- CI security gates configured in `.github/workflows/ci.yml`: Postgres + PostGIS test run, `npm audit --audit-level=moderate` (run here: 0 vulnerabilities), `gitleaks` secret scan (run here: 0 leaks), and CodeQL.
- Not automated yet: browser tests in CI, axe/Lighthouse, load tests.

- `packages/metro`: data validation, routing (including a synthetic network built to force the shortest-versus-fewest-interchanges choice), search, fare gating. Slab examples from third-party sites are a consistency check, not verification.
- `apps/api/test/metro.test.ts`: input validation, fare withholding, HTTP wiring.

## Real-browser check (not part of `npm test`)
`npm run browser-check` drives headless Chromium at phone width, in light and dark: loads `/`, `/styleguide` and `/metro`, runs the metro flow (ambiguous station suggestions, alias search, alternatives), and fails on horizontal overflow, wrong route text, focus not moving to the results, or any unexpected console error (this includes Content-Security-Policy violations). It needs Playwright and a Chromium binary (`PLAYWRIGHT_PATH`, `CHROMIUM_PATH`); if `AXE_PATH` points at axe-core it also runs an accessibility audit. Screenshots go to `/tmp/shots`. axe-core was not available when this was written, so no automated accessibility audit has been run yet.
- `packages/metro/test/gtfs.test.ts`: CSV parsing, GTFS import (parent stations, interchanges, distance units, fares, validity dates, warnings) on a synthetic feed. The importer has not yet been run on a real operator feed.
- `packages/providers`: licence gating, label authority, retry/backoff, failover, breaker, limits, budgets, invalid data, timeouts (all on a fake clock with scripted adapters; no network).
- `apps/api/test/live.test.ts`: hub-to-store flow, staleness, quiet sources, licence gate end to end, simulated-refusal outside dev, overlapping rounds, health endpoints.
- `apps/web/test/status-view.test.ts`: status page helpers.
- `apps/web/test/metro-device.test.ts`: distance, nearest stations, share-link parsing, saved routes, hostile or blocked storage. `apps/api/test/headers.test.ts`: Permissions-Policy and CSP on every page. The browser check also covers the home page, live demo, nearby stations, save, reload through the share link, clear, the privacy assertion (no coordinates in any request) and the denied-location path.
- `apps/api/test/accounts.test.ts`: sign-in over real HTTP (limits, cookie flags, generic errors, admin gating, admin TOTP MFA gating, DPDP export & delete-account, cross-site refusal, sign-out, expiry, production cookie settings).


## Step 4 — Framework Verification Commands

- **MapLibre Tile Policy Unit Tests** (included in root `npm test`):
  `node --test packages/ui/test/map-config.test.ts` (3 tests verifying community tile server refusal, HTTPS commercial/PMTiles acceptance, and OSM attribution enforcement).
- **NestJS on Fastify Build & Parity Tests**:
  `cd apps/api-nest && npm install && npm run build && npm test` (verifies `/v1/health`, `/v1/entities`, `/v1/metro/*`, security headers, 405/404, sign-in, cross-site refusal, 2 KB body limit, admin TOTP MFA, and DPDP export/delete).
- **Next.js App Router Production Build**:
  `cd apps/web-next && npm install && npm run build` (verifies TypeScript + webpack build and on-demand SSR for `/metro`, `/metro/[network]/[station]`, and `/metro/[network]/route`).


## Step 5 — Railways Contract & Licence-Gate Tests

- `packages/rail/test/rail.test.ts` (5 tests): timetable licence guard, search by number/name/station, trains between stations, blocked RailRadar PNR/seat/availability/fare endpoints & HTTPS enforcement, B2B/`store_history` licence-gate refusal, watched-train shared cache, and staleness/unavailability downgrade.
- `apps/api/test/rail-api.test.ts` (1 test): end-to-end HTTP `/v1/rail/trains`, `/v1/rail/between`, `/v1/rail/status` (display vs. B2B refusal), and 405 on POST.


## Step 6 — Observability, Load & Accessibility Verification

- `packages/observability/test/observability.test.ts` (4 tests): PII/secret redaction, OpenTelemetry span structure, Sentry error scrubbing, and SLO target bounds.
- `tests/load/api-slo.js`: k6 load test targeting `p95 < 400 ms` and error rate `< 0.5%` (requires `k6` binary and running target environment).
- `scripts/axe-check.mjs`: Automated Playwright + `axe-core` audit across `/`, `/metro`, `/live`, `/account`, and `/styleguide` (exits cleanly with `NOT_RUN` notice if `axe-core` is not installed).


## Step 7 — Flights, Buses & Logistics Tests

- `packages/flights/test/flights.test.ts` (2 tests): HTTPS guard, OpenSky blocked, B2B/`store_history` refused, hard monthly cap enforced.
- `packages/buses/test/buses.test.ts` (1 test): HTTPS guard, B2B refused, `OPERATOR_REPORTED` manifest label verified.
- `packages/logistics/test/logistics.test.ts` (1 test): missing/revoked owner consent refused before HTTP call; active consent yields `VERIFIED_LIVE_GPS`.


## Step 8 — Booking & Payments Tests

- `packages/booking/test/booking.test.ts` (4 tests): ONDC company/approval gate and IRCTC hard block, order idempotency & conflict refusal, Razorpay timing-safe signature verification, signed webhook replay/amount-mismatch protection, and zero-sum append-only INR ledger balance check.

### Step 9 — Mobile Policy, Storage & Push Tests
- Run `npm test` to execute `packages/mobile/test/mobile.test.ts` (5 unit tests covering no-WebView guard, single-shot location privacy, trust badges, secure storage allow-list, and consent-gated push notifications).
- Note: `apps/mobile` Expo simulator/device build and live FCM/APNs push delivery are `not run` in this environment.

### Step 10 — Enterprise B2B, Billing & AI Prediction Tests
- Run `npm test` to execute `packages/enterprise/test/enterprise.test.ts` (5 unit tests covering hashed API keys & tenant isolation, quota metering & idempotent INR invoices, B2B licence gate blocking all display-only/unconfirmed manifests, quota exhaustion before upstream call, and `PREDICTED` label enforcement).
