# Technical decisions (ADRs)
Format: decision, why, alternative, consequence. All approved by the Founder on 11 December 2026 unless noted.

**ADR-001 Modular monolith plus separate ingestion workers.** Simplest design for a small team; module boundaries allow splitting later. Rejected for now: microservices.

**ADR-002 TypeScript everywhere, run directly on Node 22.18+.** No build step for contracts and tests. Consequence: only erasable TypeScript syntax (no enums), `.ts` import paths, `tsc` used for type checking only. Decided during build.

**ADR-003 PostgreSQL + PostGIS; tenancy through Row-Level Security.** The app connects as the non-owner role `etn_app` and sets `app.org_id` per transaction; no organisation means no rows. Alternative: filtering in code only (single point of failure). Status: verified locally on PostgreSQL 15.20 + PostGIS 3.3.2 and reported green on GitHub Actions CI (`postgis/postgis:16-3.4`) by the Founder on 24 December 2026.

**ADR-004 Trust Contract with a seventh label, THIRD_PARTY_CROWDSOURCED.** Crowdsourced feeds must not be shown as official. Stale limits in `trust.ts` are placeholders until Phase 0 measures each provider.

**ADR-005 Licensed or official data only.** No scraping of NTES, IRCTC, airline or app feeds. Every provider gets a licence record before any feature uses it.

**ADR-006 Passwordless email sign-in.** Codes stored as HMAC, sessions as SHA-256 hashes, attempt and rate limits. Backed by real PostgreSQL repositories in `packages/identity/src/postgres-store.ts` (in-memory store retained for dev/unit tests).

**ADR-007 Interim web layer.** Dependency-free pages with a strict CSP (no inline script or style) because installs are unavailable here. To be replaced by Next.js and MapLibre.

**ADR-008 Hosting.** AWS Mumbai with Cloudflare in front. Nothing is deployed yet.

**ADR-009 Design tokens with automated contrast tests.** Meaning is never carried by colour alone (every badge has text and a confidence meter). WCAG AA is checked in CI.

## Decisions approved on 13 December 2026 (Phase 0 register)
- **ADR-010 Interim rail source.** RailRadar (paid plan, display-only, labelled THIRD-PARTY / CROWDSOURCED). Its terms bar resale, bulk redistribution and competing data services without written agreement, so no B2B use until that agreement exists. Avoid its PNR, seat and fare endpoints.
- **ADR-011 B2B API deferred.** It will carry only data we own or are licensed to redistribute.
- **ADR-012 Metro before railways.** Phase 6 is built before Phase 5: metro has no licence blocker; rail needs a paid key and written agreements first.
- **ADR-013 Provenance-gated metro data.** Every network and fare table carries source URL, retrieval date and licence, plus a verification level (official / secondary / unverified). Unverified fares are withheld by default; durations and first/last train are never shown without published data. Routing metric is stops plus a transfer penalty; distance and time are summed only when every segment is published, otherwise null.
- Business decisions: pause branding work until the name check is done; start company registration.
- **ADR-014 Official data arrives through a GTFS importer, not by hand.** `scripts/import-gtfs.ts` converts an operator feed into our Network and fare table, refuses invalid data, and marks only operator-published feeds as official. Feeds vouch only for their own validity dates: after a feed's end date, fares become unavailable and the API adds an "out of date" notice. See METRO_DATA_SOURCES.md.
- **ADR-015 Provider hub.** Every live data source is a manifest (label and method, limits, resilience, licence terms with evidence URL and date) plus an adapter. Rules: a request states its use (`display_own_app`, `store_history`, `b2b_api`) and a provider whose terms do not allow it is never called; the label comes from the manifest, never from the adapter; each attempt (retries included) counts against a per-minute limit and a monthly budget; a circuit breaker stops calling a failing source; if every source is skipped or fails the hub returns nothing instead of a guess. Unconfirmed permissions count as not allowed. RailRadar is therefore display-only and `store_history` is off until RailRadar confirms in writing. Monthly budgets use UTC months, so set caps with a margin.
- **ADR-016 The hub feeds the live store.** A poller asks the hub, for each watched entity and a stated use, and ingests only what the hub returns. The dev stack (`apps/api/src/dev-stack.ts`) is the only place that sets `allowSimulated`; the simulated flag on screens comes from the provider manifest, not from a string prefix. One polling round at a time. `/v1/health` is coarse (ok or degraded, counts only); `/v1/health/providers` shows vendors, plans and usage for operators and must sit behind admin sign-in before any public deployment.
- **ADR-017 Personal data stays on the device (for now).** Saved routes, recent searches and the user's location are handled only in the browser. The location is read once, on a button tap, used to rank stations on the device, then dropped: never sent, never stored. Saved routes (max 20) and recent searches (max 8) live in the browser's own storage, are validated on every read because stored data is untrusted, and the feature simply shows empty lists when storage is blocked. Pages send `Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=()`. The browser check fails if the coordinates ever appear in a request. Server-side saved journeys wait until accounts, consent and the DPDP notice exist.
- **ADR-018 Accounts over HTTP.** Sign-in is passwordless (email code). The session is a random 256-bit token in an `HttpOnly; SameSite=Strict; Path=/` cookie (`Secure` and the `__Host-` name prefix in production), so page scripts never see it; the server keeps only its hash and expires it after 12 hours. Cross-site requests are refused: a foreign or missing `Origin` on a request that carries a session, or a `Sec-Fetch-Site` other than same-origin or none. Bodies must be `application/json` and at most 2 KB. Sign-in routes are limited per client address (10 a minute) on top of the per-email limits (3 codes per 15 minutes, 5 attempts per code); every failed code check gets one generic answer. Administrators are an explicit allow-list (`ETN_ADMIN_EMAILS`); `/v1/health/providers` needs an administrator session and does not exist when sign-in is not configured.

## Decisions recorded on 24 December 2026 (Steps 1 & 3)
- **ADR-019 CI security gates and real-database verification.** `.github/workflows/ci.yml` runs four jobs on every push and pull request with least-privilege `contents: read` permissions: (1) `test` against `postgis/postgis:16-3.4` running `npm run typecheck` and `npm test` with `DATABASE_URL` and `ETN_TEST_DB_RESET=1`, (2) `dependency-audit` running `npm audit --audit-level=moderate`, (3) `secret-scan` running `gitleaks/gitleaks-action@v2` across full git history, and (4) `codeql` running `github/codeql-action` for `javascript-typescript`. Alternative: relying on local runs only. Consequence: every change is gated automatically on GitHub.
- **ADR-020 Real-Postgres persistence, HTTPS email provider, administrator TOTP MFA, DPDP export/deletion, and append-only audit log.**
  - **Persistence:** `db/migrations/0003_persistence_mfa_audit.sql` and `packages/identity/src/postgres-store.ts` implement real PostgreSQL repositories for users, HMAC email codes, SHA-256 hashed sessions, admin TOTP MFA, organisations, memberships, and RLS-enforced `tenant.watch_item` (`SET LOCAL ROLE etn_app` + `app.org_id`) behind the existing `AuthService` and tenancy interfaces, with zero runtime npm dependencies (parameterised via `psql -v` safe literal binding). When migrating to NestJS/Fastify in Step 4, the SQL queries can move cleanly to a pooled `pg` driver behind the same repository contract.
  - **Email provider:** `packages/identity/src/email-provider.ts` delivers sign-in codes over HTTPS (`resend` or `webhook`) via injected `sendCode` and refuses to fall back to console logging outside development (`NODE_ENV=production` or `dev !== true`).
  - **Admin TOTP MFA:** `packages/identity/src/totp.ts` implements RFC 6238 6-digit TOTP with AES-256-GCM encryption at rest and `last_used_step` replay protection; `requireAdminMfa: true` gates administrator endpoints (`/v1/health/providers`) with `403 mfa_required` until verified via `/v1/auth/mfa/setup` and `/v1/auth/mfa/verify`.
  - **DPDP rights & append-only audit log:** `GET /v1/auth/export` exports user data without raw tokens or secrets; `POST /v1/auth/delete-account` deletes personal records, anonymises `tenant.watch_item.created_by` (`ON DELETE SET NULL`), and writes an anonymised `account.deleted` row into `audit.event`. `audit.event` enforces append-only immutability via `BEFORE UPDATE/DELETE` triggers and `INSERT, SELECT`-only grants for `etn_app`.


## ADR-021 — Step 4 Frameworks Without Behaviour Change (NestJS on Fastify, Next.js App Router, MapLibre + PMTiles)

- **Status**: Accepted (Step 4)
- **Decision**:
  1. **API (`apps/api-nest`)**: Introduce a NestJS 11 + Fastify 5 HTTP adapter (`apps/api-nest/src/nest-app.ts`) that wraps the exact pure functions from `packages/contracts`, `packages/metro`, `packages/providers`, `apps/api/src/metro-api.ts`, and `apps/api/src/accounts.ts`. Preserve strict CSP, `Permissions-Policy`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, and the 2 KB JSON body limit. Keep `apps/api` characterization tests intact and verify parity via `apps/api-nest/test/parity.mjs`.
  2. **Web (`apps/web-next`)**: Introduce a Next.js App Router TypeScript frontend reusing `packages/ui/src/tokens.css` and `packages/ui/src/components.css` directly, with on-demand Server-Side Rendering (SSR) for `/metro`, `/metro/[network]/[station]`, and `/metro/[network]/route` (calling `handleMetro` directly so unverified fares remain withheld).
  3. **Map (`packages/ui/src/map-config.ts` & `apps/web-next/app/components/MetroMap.tsx`)**: Use MapLibre GL JS + PMTiles with OpenStreetMap-based vector tiles from a commercial HTTPS provider (`NEXT_PUBLIC_MAP_STYLE_URL`) or self-hosted PMTiles (`NEXT_PUBLIC_PMTILES_URL`) with mandatory `© OpenStreetMap contributors` attribution. Block OpenStreetMap community tile servers (`tile.openstreetmap.org`, `*.tile.openstreetmap.org`, `tile.osm.org`, `tile.openstreetmap.fr`, `tile.opentopomap.org`) and insecure HTTP URLs in code and unit tests.
- **Consequences**: All 118 pre-existing tests and `npm run browser-check` continue to pass unchanged; root `tsconfig.json` excludes `apps/api-nest/**` and `apps/web-next/**` because each framework package has its own compiler configuration.


## ADR-022 — Step 5 Railways Module (RailRadar Display-Only Adapter, Watched-Train Shared Cache, Fixture Timetable, No Booking)

- **Status**: Accepted (Step 5)
- **Decision**:
  1. **RailRadar Adapter (`packages/rail/src/railradar-adapter.ts`)**: Runs strictly behind `packages/providers` hub using `RAILRADAR_DEVELOPER` manifest (`THIRD_PARTY_CROWDSOURCED`, `display_own_app: true`, `store_history: false`, `b2b_api: false`, 30,000 requests/month cap). Hard-blocks `/pnr`, `/seat`, `/seats`, `/availability`, `/fare`, and `/fares` endpoints and non-HTTPS URLs in code. Never sets the Trust Contract label.
  2. **Watched-Train Shared Cache (`packages/rail/src/watched-poller.ts`)**: Polls only explicitly watched trains and shares fresh results within `cacheTtlMs` across callers for `display_own_app` to stay within the 30,000 requests/month Developer plan limit. Non-display uses (`b2b_api`, `store_history`) always traverse the hub licence gate and are refused even when the display cache is warm.
  3. **Timetable Provenance Guard (`packages/rail/src/model.ts`, `data/fixture-timetable.ts`)**: Ships a clearly labelled unverified dev/test fixture timetable (`confirmedLicence: false`). External `data.gov.in` or CRIS static timetables are refused `official` verification until `confirmedLicence: true` is recorded.
  4. **Search, Between-Stations, and Running-Status UI (`packages/rail/src/search.ts`, `apps/api/src/rail-api.ts`, `apps/web-next/app/rail/page.tsx`)**: Exposes `/v1/rail/trains`, `/v1/rail/between`, and `/v1/rail/status` on both `apps/api` and `apps/api-nest`, plus SSR UI at `/rail` with Trust Contract labels and `bookingAvailable: false`.
- **Consequences**: End-to-end fixture and licence-gate tests pass without live credentials; live RailRadar polling, CRIS integration, and official `data.gov.in` import remain blocked until the founder supplies the API key, CRIS permission, and confirmed timetable licence.


## ADR-023 — Step 6 Production Readiness (AWS Mumbai + Cloudflare Terraform, OIDC CD, Observability, SLOs, Runbooks)

- **Status**: Accepted (Step 6 — code/templates authored; NOT yet deployed to AWS/Cloudflare)
- **Decision**:
  1. **Infrastructure (`infra/terraform/`)**: Author Terraform for AWS Mumbai (`ap-south-1`) with Cloudflare proxied edge in front (`dev`, `staging`, `prod` tfvars). Encrypted RDS PostgreSQL 16 (Multi-AZ and 14-day backups in `prod`, `manage_master_user_password = true`), encrypted ElastiCache Redis 7, ECS Fargate cluster, ALB restricted to Cloudflare IPv4 ranges, and Secrets Manager secret placeholders.
  2. **CD Workflow (`.github/workflows/cd.yml`)**: Use GitHub Environments (`dev`, `staging`, `prod`) and AWS OIDC (`id-token: write`) so no static AWS keys are stored in GitHub secrets. Runs `verify`, `terraform validate`, and dry-run `terraform plan`.
  3. **Observability (`packages/observability/src/telemetry.ts`)**: OpenTelemetry-compatible span records and Sentry-compatible error payloads with recursive PII/secret scrubbing (`authorization`, `cookie`, `email`, `apiKey`, `x-api-key`, `token`, `code`, `totp`).
  4. **Load, Accessibility & Runbooks**: Add k6 SLO script (`tests/load/api-slo.js`), Playwright/axe-core script (`scripts/axe-check.mjs`), and operational docs (`docs/ops/SLOS_AND_RUNBOOKS.md`).
- **Consequences**: Deployment, live k6 load testing, axe-core execution, and backup restore drills remain explicitly marked `not run` until AWS/Cloudflare accounts, remote Terraform state, and staging infrastructure exist.


## ADR-024 — Step 7 More Modules, Only With Licences (Flights, Buses, Logistics)

- **Status**: Accepted (Step 7 — fixture-verified behind provider hub; no live vendor keys configured)
- **Decision**:
  1. **Flights (`packages/flights`)**: Add `FLIGHTAWARE_AEROAPI_STANDARD` manifest (`OFFICIAL_API`, `monthlyCap: 1_000`, `display_own_app` only; `store_history` and `b2b_api` disabled until written confirmation). `OPENSKY_BLOCKED` remains blocked at `monthlyCap: 0`.
  2. **Buses (`packages/buses`)**: Add `DELHI_OTD_BUS_GTFS_RT` manifest (`OPERATOR_REPORTED`, `monthlyCap: 30_000`, `display_own_app` only) and HTTPS GTFS-Realtime JSON vehicle position adapter.
  3. **Logistics (`packages/logistics`)**: Add `LOGISTICS_AIS140_OWNER_CONSENT` manifest (`VERIFIED_LIVE_GPS`, `monthlyCap: 10_000`, `display_own_app` only). `createAis140Adapter` enforces `hasActiveOwnerConsent(consent)` before any outbound request (DPDP Act); missing or revoked consent fails closed.
- **Consequences**: All three modules are contract-tested and licence-gated on recorded fixtures without live vendor keys.


## ADR-025 — Step 8 Booking & Payments Core (ONDC Policy Guard, Razorpay HMAC-SHA256, Idempotency & Append-Only Ledger)

- **Status**: Accepted (Step 8 — pure domain core verified locally; NO live payments enabled)
- **Decision**:
  1. **Regulatory Policy Guards (`packages/booking/src/policy.ts`)**: Metro ticket booking as an ONDC buyer app requires `companyRegistered: true` and `ondcParticipantApproved: true`. IRCTC railway booking is hard-blocked unless `irctcAuthorisedPartner: true`.
  2. **Razorpay Server-Side Verification (`packages/booking/src/razorpay.ts`)**: Verify payment and webhook signatures with HMAC-SHA256 and `crypto.timingSafeEqual`. Server always uses `verifiedFarePaise` rather than client-sent amounts.
  3. **Idempotency & Append-Only Ledger (`packages/booking/src/ledger.ts`)**: Every order requires an `idempotencyKey` (same key + same payload replays safely; conflicting payload throws). Every webhook event is deduplicated by `eventId`, validates exact `amountPaise`, and records frozen INR double-entry ledger entries.
- **Consequences**: Booking logic is fully tested offline with zero live payment calls or secrets; enabling live checkout remains blocked until company registration, ONDC approval, and Razorpay production KYC are complete.


## ADR-026 — Step 9 Mobile Apps (Native Expo Skeleton, No WebView, Secure Storage & Consent-Gated Push)

- **Status**: Accepted (Step 9 — policy/security core verified via unit tests; native Expo build NOT yet run on iOS/Android simulators or devices)
- **Decision**:
  1. **Native-Only UI (`apps/mobile`, `packages/mobile/src/policy.ts`)**: React Native / Expo SDK 52 skeleton using native components (`View`, `Text`, `Pressable`, `ScrollView`, `SafeAreaView`). `assertNativeOnlyScreen` hard-blocks `WebView`, `react-native-webview`, `WKWebView`, `android.webkit.WebView`, and `iframe`.
  2. **DPDP Location Privacy (`apps/mobile/app.json`, `packages/mobile/src/policy.ts`)**: Manifest explicitly blocks `android.permission.ACCESS_BACKGROUND_LOCATION` and omits iOS `NSLocationAlways*` keys. `assertSingleShotLocation` allows only `single_shot_tap` foreground location with `uploadToServer: false`.
  3. **Secure Storage (`packages/mobile/src/secure-storage.ts`)**: Sensitive keys (`etn_session_token`, `etn_push_token`, `etn_device_salt`) require OS keychain/keystore backends (`expo-secure-store`, `ios-keychain`, `android-keystore`); plaintext backends (`AsyncStorage`, `localStorage`, `sessionStorage`, unencrypted `MMKV`) are rejected.
  4. **Consent-Gated Push Notifications (`packages/mobile/src/push.ts`)**: `createPushRegistrationService` requires explicit `pushConsentGranted: true` and valid timestamp before saving a push token, deduplicates subscriptions, strips PII/coordinates via `buildSanitizedPushPayload`, and supports instant `revokePushToken()`.
- **Consequences**: Expo simulator/device builds, store signing, and live FCM/APNs delivery remain explicitly marked `not run` until mobile dependencies are installed and Apple/Google developer accounts exist.


## ADR-027 — Step 10 Enterprise & AI (Tenants, Hashed API Keys, Usage Billing, B2B Licence Gate & PREDICTED Guard)

- **Status**: Accepted (Step 10 — domain core verified locally; NO live B2B endpoints or billing gateway enabled yet)
- **Decision**:
  1. **Tenants & API Keys (`packages/enterprise/src/tenants.ts`)**: Multi-tenant API keys use `etn_b2b_` prefix with 24 random bytes, stored ONLY as SHA-256 hashes and verified with `crypto.timingSafeEqual`. Revocation enforces strict tenant ownership (`cross_tenant_access_denied`).
  2. **Usage Metering & Billing (`packages/enterprise/src/billing.ts`)**: Per-tenant monthly quotas fail closed (`429 monthly_quota_exceeded`). Billing uses integer INR paise arithmetic with idempotent, frozen `InvoiceSnapshot` records (configurable per-tenant rates; no invented commercial pricing).
  3. **B2B API Licence Gate (`packages/enterprise/src/b2b-gateway.ts`)**: Hard-codes `use: 'b2b_api'` on every provider hub query so display-only or unconfirmed providers (`RAILRADAR_DEVELOPER`, `FLIGHTAWARE_AEROAPI_STANDARD`, `DELHI_OTD_BUS_GTFS_RT`, `LOGISTICS_AIS140_OWNER_CONSENT`, `OPENSKY_BLOCKED`) are never called. Only owned or explicitly B2B-licensed data may be redistributed.
  4. **AI Predictions (`packages/enterprise/src/predictions.ts`)**: `createPredictionObservation` enforces `label: 'PREDICTED'`, `method: 'model'`, `isLive === false`, and `confidence <= 0.95`, validated through `validateObservation`.
- **Consequences**: Enterprise B2B auth, quota metering, licence enforcement, and AI prediction invariants are verified offline. Live B2B billing, Postgres persistence for API keys/invoices, and commercial B2B data licences remain `not run` until company registration and written redistribution agreements exist.
