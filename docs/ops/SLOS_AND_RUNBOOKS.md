# EasyTrackNow — SLOs, Backup/Restore Drill, Security Checklist & Runbooks

## 1. Service Level Objectives (SLOs)

| Metric | Target | Measurement |
|---|---|---|
| Public API availability | `>= 99.5%` monthly | Synthetic check on `GET /v1/health` |
| API latency (p95) | `<= 400 ms` | k6 (`tests/load/api-slo.js`) + OTel spans |
| Error rate (5xx) | `< 0.5%` | k6 + CloudWatch / Sentry metrics |
| Live freshness honesty | `100%` | Trust Contract unit + DB `CHECK` constraints |

## 2. Backup & Restore Drill (AWS RDS PostgreSQL 16)

1. Automated daily snapshots in `ap-south-1` (Mumbai): **14 days** retention in `prod`, **7 days** in `dev`/`staging` (window: `21:30–22:30 UTC` / `03:00–04:00 IST`).
2. Quarterly restore drill (run in `staging` only — never overwrite `prod`):
   - Restore latest automated snapshot to a temporary DB instance `etn-restore-drill-<YYYYMMDD>`.
   - Run `DATABASE_URL=<drill_url> npm test` (must pass RLS, Trust Contract `CHECK`, and append-only audit log tests).
   - Verify row counts on `identity.users`, `identity.organisations`, and `audit.event`.
   - Record restore duration (RTO target: `< 30 min`) and delete the temporary instance.

## 3. Incident Runbooks

### Runbook A — Provider Outage / Circuit Breaker Open
1. Confirm `GET /v1/health` reports `status: "degraded"`.
2. Sign in as allow-listed admin with TOTP MFA and inspect `GET /v1/health/providers`.
3. Verify affected feeds degrade honestly to stale or `DATA_UNAVAILABLE` (never guess positions or revert to scheduled as live).
4. Check monthly budget caps (e.g. RailRadar Developer 30,000 req/month) before resetting or raising thresholds.

### Runbook B — Security Alert / Suspected Secret Leak
1. Rotate the affected key immediately in AWS Secrets Manager (`etn-<env>/app`) and Cloudflare/Resend/RailRadar dashboards.
2. Run `gitleaks dir . --no-banner` locally and inspect GitHub secret scanning alerts.
3. Audit `audit.event` (append-only) for unexpected sign-ins or admin MFA events.

### Runbook C — Rollback After Bad Deploy
1. Roll back ECS Fargate task definition to the previous healthy digest.
2. Verify `GET /v1/health` returns `200 ok` and run `tests/load/api-slo.js` smoke check.
3. Never roll back destructive DB migrations blindly; restore from snapshot only after confirming data impact.

## 4. Pre-Production Security Review Checklist

- [ ] TLS Full (Strict) enabled on Cloudflare; ALB ingress restricted to Cloudflare IP ranges.
- [ ] `AUTH_SECRET` (>= 32 random bytes) stored in AWS Secrets Manager, never in git.
- [ ] `ETN_EMAIL_PROVIDER` set to `resend` or `webhook` (console fallback disabled in production).
- [ ] `requireAdminMfa: true` enabled for all allow-listed administrators.
- [ ] App connects to Postgres as non-owner role `etn_app` (never `postgres` / `etn_admin`).
- [ ] OpenStreetMap community tile servers blocked; only commercial HTTPS vector style or self-hosted `.pmtiles` configured.
- [ ] RailRadar licence gate confirmed: `b2b_api: false`, `store_history: false`, PNR/seat/fare endpoints blocked.
- [ ] DPDP consent wording reviewed by legal counsel before onboarding real users.
