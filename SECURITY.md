# Security
## In place
- Trust Contract validation; the database mirrors it with CHECK constraints (verified locally on PostgreSQL 15.20 + PostGIS 3.3.2; CI run pending GitHub push).
- API: GET only (plus sign-in POST routes), fixed file whitelist, strict CSP, `nosniff`, no-store, localhost binding.
- Sign-in: hashed codes, 10 minute expiry, 5 attempts, 3 codes per 15 minutes, generic errors, hashed sessions (12 hours).
- Tenancy: membership re-checked on every call, forged roles ignored, other organisations' ids return "not found". Database Row-Level Security verified locally on PostgreSQL 15.20 + PostGIS 3.3.2 (mutation-checked: disabling RLS causes all 3 RLS tests to fail); CI run pending GitHub push.
- CI security workflows configured in `.github/workflows/ci.yml`: `gitleaks` secret scanning (verified locally with gitleaks 8.24.2: 0 leaks found), `npm audit --audit-level=moderate` (verified locally: 0 vulnerabilities), and CodeQL for `javascript-typescript` (not yet run until pushed to GitHub).
## Known gaps
Sign-in over HTTP exists (cookie session, cross-site refusal, per-IP and per-email limits). Still missing: users and sessions are in memory; there is no email provider (the dev server prints codes on its console); no MFA for administrators (needed before production); no account deletion or data export yet; no rate limiting outside the sign-in routes; no TLS (localhost only); no audit log table; GitHub Actions CI (including CodeQL) has not run yet because the repository is not yet pushed to GitHub.
## Reporting
A security contact will be published before any public launch.

## Provider credentials (added with the provider hub)
- Adapters receive credentials by injection at start-up from the secret manager; nothing is read from the repository.
- Hub error details are cut to 200 characters. Still to do: make sure no adapter puts a URL with a key into an error or a log line.

## Known gap: provider detail endpoint
`/v1/health/providers` shows vendor names, plans and usage, so it needs an administrator session (401 without sign-in, 403 for other users, 404 when sign-in is not configured). The `/status` page is static and asks who you are first; without an administrator session it only shows a sign-in prompt.

## Browser-side data (added with the on-device features)
- Anything read from storage or from the URL hash is untrusted: validated, clipped to 64 characters and capped in number before use.
- Pages restrict browser features with `Permissions-Policy`. Location is requested once, only on a tap, and never leaves the device (the browser check asserts it).
