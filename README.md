# EasyTrackNow (Milestones 1a to 1d, Phase 6 started)
Tracking-engine core (Trust Contract), sign-in and tenancy core, design system, and a dependency-free dev server with simulated vehicles.
Needs Node >= 22.18 (runs TypeScript directly, no build step).

    npm test            # all suites (database tests are skipped without DATABASE_URL)
    npm run dev         # http://127.0.0.1:3000 (SIMULATED DATA, 10 s stale limits); components at /styleguide
    npm install         # only needed for the typecheck tools
    npm run typecheck

Docs: SYSTEM_ARCHITECTURE.md, TECHNICAL_DECISIONS.md, ENVIRONMENT_VARIABLES.md, TESTING_GUIDE.md, SECURITY.md.

Database test (needs Postgres + PostGIS and the psql CLI; it DROPS the live, identity and tenant schemas):

    DATABASE_URL=postgres://etn:etn_local_only@localhost:5432/etn ETN_TEST_DB_RESET=1 npm test

In production the app must connect as the non-owner role etn_app (LOGIN) and set app.org_id per transaction.
Not yet built: NestJS/Fastify and Next.js/MapLibre wiring, worker, database-backed repositories, HTTP sign-in routes, CI evidence.

Live pipeline (dev): provider hub -> poller -> store -> API; `/status` page shows provider health.

Provider framework: packages/providers (licence-gated, rate-limited, budgeted; no real adapters yet).

Official metro data: see METRO_DATA_SOURCES.md and scripts/import-gtfs.ts.

Metro (dev seed: Kochi, stations from a secondary source, fares unverified and withheld):

    curl "http://127.0.0.1:3000/v1/metro/route?network=kochi&from=aluva&to=town%20hall"

Browser check (needs Playwright + Chromium): `npm run browser-check`. Metro planner page: `/metro`.

Pages: `/` home, `/metro` journey planner, `/live` tracking demo, `/status` data sources, `/styleguide` components.

Sign in (development): open /account, enter your email, and read the 6-digit code in the terminal where `npm run dev` runs. Administrators (the status page): `ETN_ADMIN_EMAILS=you@example.com npm run dev`.

To continue with another AI assistant, see GEMINI_BUILD_PROMPT.md.


## Step 4 — Frameworks (NestJS on Fastify, Next.js App Router, MapLibre + PMTiles)

- `apps/api-nest/`: NestJS 11 + Fastify 5 adapter wrapping the existing pure API, metro, provider, and account functions with identical security headers and 2 KB body limits.
- `apps/web-next/`: Next.js App Router TypeScript frontend sharing `packages/ui` design tokens, with server-rendered station (`/metro/[network]/[station]`) and route (`/metro/[network]/route`) pages and MapLibre GL + PMTiles map (`packages/ui/src/map-config.ts`).


## Step 5 — Railways (Fixture-Verified, Licence-Gated, No Booking)

- `packages/rail/`: Train search (number, name, station), trains between stations, watched-train shared-cache poller, and RailRadar adapter (`THIRD_PARTY_CROWDSOURCED`, display-only, PNR/seat/fare endpoints blocked).
- `/v1/rail/trains`, `/v1/rail/between`, `/v1/rail/status` in both `apps/api` and `apps/api-nest`, plus SSR `/rail` page in `apps/web-next`.


## Step 6 — Production Readiness (Templates & Tooling, Not Deployed Yet)

- `infra/terraform/`: AWS Mumbai (`ap-south-1`) + Cloudflare Terraform templates (`dev`, `staging`, `prod`).
- `.github/workflows/cd.yml`: OIDC-based CI/CD pipeline (`verify` + `terraform validate`/`plan`).
- `packages/observability/`: OpenTelemetry/Sentry helpers with recursive PII/secret scrubbing.
- `tests/load/api-slo.js`, `scripts/axe-check.mjs`, `docs/ops/SLOS_AND_RUNBOOKS.md`: k6 SLO test, axe-core accessibility runner, backup/restore drill, incident runbooks, and pre-prod security checklist.


## Step 7 — More Modules, Only With Licences

- `packages/flights/`: FlightAware AeroAPI Standard adapter (hard monthly cap, `OFFICIAL_API`, `display_own_app` only; OpenSky blocked).
- `packages/buses/`: Delhi Open Transit Data GTFS-RT adapter (`OPERATOR_REPORTED`, `display_own_app` only).
- `packages/logistics/`: AIS-140 adapter (`VERIFIED_LIVE_GPS`) enforcing explicit, unrevoked owner consent before polling.


## Step 8 — Booking & Payments Core (No Live Payments Enabled)

- `packages/booking/`: ONDC metro buyer-app policy guard, IRCTC authorised-partner block, Razorpay timing-safe HMAC-SHA256 payment/webhook verification, idempotent order manager, and frozen append-only INR double-entry ledger.

### Step 9 — Mobile Apps (Native Expo Skeleton)
- Added `packages/mobile` (no-WebView guard, single-shot DPDP location guard, secure storage allow-list, consent-gated push notification service, 5 unit tests).
- Added `apps/mobile` (Expo SDK 52 React Native native UI skeleton with 4 tabs: Home/Trust Legend, Metro, Rail, Privacy).

### Step 10 — Enterprise & AI
- Added `packages/enterprise` (multi-tenant SHA-256 hashed API keys, fail-closed usage metering & idempotent INR paise billing snapshots, `use: 'b2b_api'` licence-gated B2B gateway, and Trust Contract `PREDICTED` guard for AI predictions, 5 unit tests).
