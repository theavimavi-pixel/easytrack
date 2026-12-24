# System architecture (as built through Milestone 1d)

**Built** = exists and is tested here. **Planned** = decided, not built.

## Layers
1. **Clients.** Built: dependency-free dev pages (`apps/web`). Planned: Next.js web app, React Native apps.
2. **Edge.** Planned: Cloudflare (CDN, WAF, DDoS).
3. **API.** Built: `apps/api`, a thin `node:http` adapter with `GET /v1/health`, `/v1/entities`, `/v1/stream` (SSE), a fixed static-file whitelist and a strict CSP. Planned: NestJS on Fastify calling the same functions.
4. **Core logic.** Built: `packages/contracts` (Trust Contract), `packages/identity` (email sign-in, roles, organisation tenancy).
5. **UI.** Built: `packages/ui` (tokens, six base components, contrast tests).
6. **Data.** Today everything is in memory. Planned: PostgreSQL + PostGIS. `db/migrations` are written but not yet run here.

## The Trust Contract
A label is decided by how the data was obtained, never by the UI. Seven labels, each tied to exactly one method (`METHOD_FOR_LABEL`). Scheduled and predicted data can never be GPS. Stale live data loses its "live" claim; very old data becomes DATA_UNAVAILABLE and carries no position. Scheduled and predicted records are refused by the live store. The same rules exist as CHECK constraints in `db/migrations/0001`.

## Four kinds of data
Master, live, historical and predicted data stay in separate schemas. Only `live` and `identity`/`tenant` exist as migrations so far.

## Not built yet
Real data providers, worker and queue, NestJS controllers and sign-in routes, database-backed repositories, notifications, mobile apps, booking and payments.

## Added in Phase 6 (metro)
- `packages/metro` BUILT: data model with validation, route engine (shortest, fewest interchanges, alternatives), station search, versioned fare engine.
- `packages/metro/data/kochi.ts` DEV SEED: stations from a secondary source, fares unverified. `data/fixture.ts` is a synthetic test network and is never served.
- `apps/api/src/metro-api.ts` BUILT: GET `/v1/metro/networks`, `/v1/metro/stations`, `/v1/metro/route` (pure handler, wrapped by the HTTP adapter).
- PLANNED: more cities from official feeds, interactive map, journey history, walking directions, ticketing via ONDC (Phase 8).
- `apps/web/metro.html`, `metro.js`, `metro-view.js` BUILT: metro journey planner at `/metro` (station pickers with aliases, route type, alternatives, per-leg station lists, schematic SVG map, data-quality notices). Pure helpers live in `metro-view.js` and are unit-tested; the page needs `GET /v1/metro/network` for geometry.
- `packages/providers` BUILT (no real adapters yet): manifests with licence gating, circuit breaker, per-minute limiter, monthly budget, retry with backoff, timeouts, failover, health snapshot. `data/manifests.ts` holds licence records for RailRadar (display-only), OpenSky (blocked) and the simulator.
- `apps/api/src/live.ts` and `dev-stack.ts` BUILT: provider hub -> poller -> live store -> API. In dev, three simulated providers (GPS, crowdsourced, official API) stand in for real sources. `/status` shows provider health and what screens may currently claim.
- `apps/web` pages: `/` home (what works today, not-yet list, data-label legend), `/metro`, `/live` (the simulated tracking demo, formerly the home page), `/status`, `/styleguide`; one shared main navigation. The metro page also does nearby stations, saved routes, recent searches and share links, all on the device (`metro-device.js`).
- `apps/api/src/accounts.ts` BUILT: `/v1/auth/me`, `/v1/auth/request-code`, `/v1/auth/verify-code`, `/v1/auth/sign-out` with cookie sessions, cross-site refusal, per-IP limits and an administrator check (`requireAdmin`). `/account` is the sign-in page; `/status` and `/v1/health/providers` are administrator-only. Users and sessions are still in memory.


## Step 4 — Framework Adapters (`apps/api-nest`, `apps/web-next`, MapLibre)

- **`apps/api-nest` (NestJS 11 on Fastify 5)**: Thin HTTP controller layer delegating directly to existing pure functions (`createLatestStore`, `viewOf`, `handleMetro`, `accounts.handle`, `accounts.requireAdmin`). Enforces identical CSP, `Permissions-Policy`, `nosniff`, `no-store`, and 2 KB body limit.
- **`apps/web-next` (Next.js App Router + TypeScript)**: Shares `packages/ui/src/tokens.css` and `packages/ui/src/components.css`. Server-renders `/metro`, `/metro/[network]/[station]`, and `/metro/[network]/route` on demand while preserving the Trust Contract and unverified-fare withholding policy.
- **MapLibre GL + PMTiles (`packages/ui/src/map-config.ts`, `apps/web-next/app/components/MetroMap.tsx`)**: Enforces commercial HTTPS vector style URLs or self-hosted `.pmtiles` archives with mandatory `© OpenStreetMap contributors` attribution; refuses community OpenStreetMap tile servers and falls back cleanly when unconfigured.


## Step 5 — Railways Module (`packages/rail`, `/v1/rail/*`, `/rail`)

- **`packages/rail`**: Domain model with timetable licence guard (`validateTimetableCatalogue`), dev fixture timetable (`FIXTURE_RAIL_CATALOGUE`, `verification: 'unverified'`), search by train number/name/station (`searchTrains`), trains between stations (`trainsBetweenStations`), RailRadar HTTPS adapter (`createRailRadarAdapter`, blocking PNR/seat/availability/fare endpoints), and watched-train shared-cache service (`createWatchedRailService`).
- **HTTP & SSR UI**: `/v1/rail/trains`, `/v1/rail/between`, `/v1/rail/status` wired in both `apps/api` and `apps/api-nest`; SSR search & trust-labelled running-status page at `apps/web-next/app/rail/page.tsx` with `bookingAvailable: false`.


## Step 6 — Production Readiness (`infra/terraform/`, `packages/observability/`, `docs/ops/`)

- **Infrastructure (`infra/terraform/`)**: AWS Mumbai (`ap-south-1`) VPC, private subnets, encrypted RDS PostgreSQL 16 (Multi-AZ in `prod`, automated daily backups), encrypted ElastiCache Redis 7, ECS Fargate cluster, Secrets Manager, and Cloudflare proxied DNS/WAF edge across `dev`, `staging`, and `prod`.
- **CI/CD (`.github/workflows/cd.yml`)**: OIDC-based `verify` + `terraform validate` / `plan` workflow per environment.
- **Observability (`packages/observability/`)**: OpenTelemetry/Sentry-compatible helpers with recursive PII & secret scrubbing plus explicit SLO targets (`99.5%` availability, `p95 <= 400 ms`, `< 0.5%` errors).
- **Load, A11y & Ops**: `tests/load/api-slo.js` (k6), `scripts/axe-check.mjs` (Playwright + axe-core), and `docs/ops/SLOS_AND_RUNBOOKS.md` (backup/restore drill, incident runbooks, pre-production security checklist).


## Step 7 — Flights, Buses, and Logistics (Licence-Gated Modules)

- **`packages/flights`**: FlightAware AeroAPI Standard adapter (`OFFICIAL_API`, hard monthly cap, `display_own_app` only). OpenSky remains blocked (`monthlyCap: 0`).
- **`packages/buses`**: Delhi Open Transit Data GTFS-Realtime adapter (`OPERATOR_REPORTED`, `display_own_app` only).
- **`packages/logistics`**: AIS-140 telematics adapter (`VERIFIED_LIVE_GPS`) with mandatory explicit, unrevoked owner-consent check (`hasActiveOwnerConsent`) before every request.


## Step 8 — Booking & Payments Core (`packages/booking`)

- `policy.ts`: ONDC metro buyer-app gating (`companyRegistered`, `ondcParticipantApproved`) and IRCTC authorised-partner hard block.
- `razorpay.ts`: Constant-time HMAC-SHA256 payment and webhook signature verification.
- `ledger.ts`: Idempotent order creation, webhook `eventId` replay protection, amount mismatch check, and frozen append-only INR double-entry ledger. No live payment credentials or HTTP checkout endpoints are enabled yet.

### Step 9 — Mobile Architecture (`packages/mobile`, `apps/mobile`)
- `packages/mobile/src/policy.ts` enforces no-WebView screens, single-shot on-device location privacy, and Trust Contract badge semantics.
- `packages/mobile/src/secure-storage.ts` enforces OS keychain/keystore (`expo-secure-store`) with an explicit key allow-list.
- `packages/mobile/src/push.ts` enforces DPDP push consent, topic deduplication, payload PII stripping, and instant revocation.
- `apps/mobile/` is an Expo SDK 52 React Native native UI skeleton (`Home`, `Metro`, `Rail`, `Privacy` tabs) with zero WebView wrappers and background location blocked in `app.json`.

### Step 10 — Enterprise & AI (`packages/enterprise`)
- `packages/enterprise/src/tenants.ts` manages tenants and SHA-256 hashed, revocable B2B API keys with timing-safe verification and cross-tenant isolation.
- `packages/enterprise/src/billing.ts` meters per-tenant usage, enforces monthly quotas fail-closed, and produces idempotent frozen INR paise invoice snapshots.
- `packages/enterprise/src/b2b-gateway.ts` authenticates API keys, checks quotas, and calls the provider hub strictly with `use: 'b2b_api'`.
- `packages/enterprise/src/predictions.ts` enforces Trust Contract `PREDICTED` / `model` labelling (never live) on all AI/model predictions.
