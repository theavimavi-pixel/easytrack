# EasyTrackNow — Production Launch & Phase-2 Activation Checklist

This runbook separates what is **ready to launch immediately (Track 1)** from what requires **company registration, merchant KYC, and partner API onboarding (Track 2)**.

## Track 1 — Ready for Public Launch Today (Super-App + Verified Partner Booking)

1. **Automated Quality & Security Gate**
   - Run `npm test` — verify all non-DB unit and HTTP tests pass (`0` failures).
   - Run `npm --prefix apps/web-next run build` — verify zero TypeScript errors and all 15 routes build cleanly (`/`, `/trip-planner`, `/hotels`, `/vacations`, `/flights`, `/buses`, `/metro`, `/rail`, `/live`, `/checkout`, `/account`, `/status`).
   - Run `gitleaks detect` — confirm zero secrets in repository history.
2. **Hosting & Domain (Cloudflare Frontend + Render Backend)**
   - **Frontend (`apps/web-next`) on Cloudflare Workers**: Configured via `apps/web-next/wrangler.jsonc` and `apps/web-next/open-next.config.ts`. Install `@opennextjs/cloudflare` and `wrangler`, build with `opennextjs-cloudflare build`, and deploy with `wrangler deploy`. Point your custom domain in Cloudflare DNS with Full (Strict) SSL/TLS and HSTS.
   - **Backend (`apps/api`) on Render**: Configured via root `render.yaml` and `apps/api/src/server.ts` (binds `0.0.0.0` on `PORT`, zero simulated providers, health check at `/v1/health`). Connect your GitHub repo in Render Blueprints and proxy your API subdomain through Cloudflare DNS.
3. **Affiliate Revenue Activation (Optional, No Heavy Licensing Required)**
   - Register for official affiliate programs (Booking.com Affiliate Partner Programme, Skyscanner Partners, redBus / Admitad / Cuelinks, MakeMyTrip Partners).
   - Add the non-secret affiliate tags (`ETN_BOOKING_AID`, `ETN_SKYSCANNER_REF`, `ETN_REDBUS_REF`, `ETN_MAKEMYTRIP_REF`) in your hosting environment.
4. **Live Transit Data Upgrades (Optional)**
   - Add `RAILRADAR_API_KEY` for live display-only Indian Railways crowdsourced status.
   - Add `FLIGHTAWARE_API_KEY` for commercial flight telemetry (OpenSky stays permanently blocked).
   - Add `DELHI_OTD_API_KEY` for Delhi city bus GTFS-RT `OPERATOR_REPORTED` live positions.

---

## Track 2 — Direct In-App Checkout & Payments Activation (UPI / Razorpay / ONDC)

Direct in-app checkout (`POST /v1/booking/order`, `/verify`, `/webhook`, and `/checkout`) is **fail-closed by default** so no unverified payment can ever execute. Activate it in this exact order:

1. **Legal Entity & Tax Registration**
   - Register legal company (Pvt Ltd / LLP) with current bank account and GSTIN.
   - Set `ETN_COMPANY_REGISTERED=true` in production secret manager.
2. **Razorpay Live Merchant Account & KYC**
   - Complete Razorpay business KYC for UPI, Cards, and NetBanking.
   - Configure Razorpay webhook URL to `https://<your-api-domain>/v1/booking/webhook` for `payment.captured` events.
   - Store `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in your cloud secret manager (never commit to git).
3. **Transport & Hospitality Direct Booking Approvals**
   - **City Metro Tickets (ONDC Buyer App)**: Complete ONDC Network Participant onboarding (NP) and set `ETN_ONDC_PARTICIPANT_APPROVED=true`.
   - **Indian Railways (IRCTC)**: Only set `ETN_IRCTC_AUTHORISED_PARTNER=true` after signing an official IRCTC B2C/B2B Authorised Partner agreement.
   - **Flights & Hotels Direct Inventory**: Onboard with Amadeus / Duffel / TBO / Hotelbeds and connect their server-side quote & ticketing adapters.
4. **Browser Payment Policy Flip (Final Step)**
   - Only after steps 1–3 are live and verified in Razorpay Test Mode, update `Permissions-Policy` in `apps/web-next/next.config.ts` from `payment=()` to `payment=(self)` and allow Razorpay Checkout script domain in CSP.
   - Verify `GET /v1/booking/readiness` returns `livePaymentsEnabled: true` and run a ₹1 live UPI smoke test with full ledger reconciliation.
