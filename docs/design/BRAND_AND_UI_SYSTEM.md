# EasyTrackNow Brand & UI Design System

## 1. Global Brand Identity (Locked — Master Option 1)
- **Brand Name:** `EasyTrackNow` (`Easy` Regular + **`Track`** ExtraBold + `Now` SemiBold Mobility Teal)
- **Global Tagline:** `ANYTIME · ANYWHERE`
- **Hero Positioning:** `Track Anything. Anytime. Anywhere.`
- **Icon Mark Motif:** Tilted Ticket with perforated stub + smooth multimodal route curve with stop nodes + bold Location Pin anchored on the active route. Communicates **Ticketing + Real-Time Live Tracking** in under 1 second worldwide.

### Production Vector Logo Suite (`apps/web-next/public/brand/`)
- `logo-full.svg` — Horizontal lockup for light surfaces (`#FFFFFF` / `#F4F6F9`)
- `logo-dark.svg` — Horizontal lockup for dark navigation headers (`#0F172A`)
- `logo-mark.svg` — Square app icon (`64x64` dark navy squircle with crisp Ticket-Pin)
- `../favicon.svg` — Browser tab icon

## 2. Dual-Layer Color Architecture (`packages/ui/src/brand-tokens.css`)
Modeled after Skyscanner Backpack to separate high-impact brand moments from calm, legible operational surfaces:
- **Brand Layer:** Midnight Navy (`#0F172A`), Brand Cobalt (`#1D4ED8`), Mobility Teal (`#0D9488`), Signal Sky (`#38BDF8`)
- **Product Layer:** Slate Canvas (`#F4F6F9`), Pure Card Surface (`#FFFFFF`), Subtle Border (`#E2E8F0`)
- **5 Transport Mode Accents:** Metro (`#4F46E5`), Railways (`#0D9488`), Flights (`#D97706`), Buses (`#E11D48`), Logistics (`#7C3AED`)
- **7 Trust Contract Semantic Badges:** WCAG AA (`>= 4.5:1`) verified pairs for `VERIFIED_LIVE_GPS`, `OFFICIAL_API`, `OPERATOR_REPORTED`, `THIRD_PARTY_CROWDSOURCED`, `SCHEDULED`, `PREDICTED`, and `DATA_UNAVAILABLE`.

## 3. Core UX Pillars
1. **Unified Smart Search Pill (UI Step 2):** Single search pill with mode switcher tabs (`All`, `Metro`, `Railways`, `Flights`, `Buses`, `Logistics`) and instant route/train quick chips.
2. **Trust Badge as Brand Signature:** Every position or arrival time carries an explicit source & freshness badge; stale drops live claim visibly.
3. **Zero Dark Patterns Promise:** No pop-up ads, no fake urgency, no pre-ticked add-ons, and strict DPDP on-device privacy by default.
4. **Bharat & Global Speed:** `< 40 KB` core lightweight web budget (`apps/web`), zero external font/image requests, strict CSP.
