# EasyTrackNow Brand Identity & Production UI System (UI Step 1)

## 1. Logo System (`apps/web-next/public/brand/`)
- `logo-mark.svg` (64×64 vector mark): Rounded-square Deep Navy (`#0F172A` → `#1E3A8A`) badge housing a Cobalt-to-Teal (`#38BDF8` → `#2DD4BF`) precision multimodal track curve connecting a crisp origin node to a verified live-pulse destination node. Scales cleanly from 16px favicon to mobile app icon and enterprise headers.
- `logo-full.svg` (280×64): Horizontal lockup for light surfaces (`EasyTrack` in `#0F172A`, `Now` in `#0D9488`, tagline `INDIA MOBILITY INTELLIGENCE`).
- `logo-dark.svg` (280×64): Horizontal lockup for dark navy headers and hero banners.
- `apps/web-next/public/favicon.svg`: Site favicon matching `logo-mark.svg`.

## 2. Dual-Layer Color Tokens (`packages/ui/src/brand-tokens.css`)
Inspired by Skyscanner Backpack's separation of expressive Brand tokens and calm Product tokens:
- **Brand Layer**: Deep Navy `#0F172A`, Enterprise Cobalt `#1D4ED8`, Mobility Teal `#0D9488`.
- **Product Surface Layer**: Cool Slate Canvas `#F4F6F9`, Pure White `#FFFFFF`, Borders `#E2E8F0` / `#CBD5E1`, AAA Ink `#0F172A`.
- **5 Mode Accents**: Metro Indigo `#4F46E5`, Rail Teal `#0D9488`, Flight Amber `#D97706`, Bus Rose `#E11D48`, Logistics Purple `#7C3AED`.
- **7 Trust Contract Badges**: Dedicated accessible foreground/background pairs for `VERIFIED_LIVE_GPS`, `OFFICIAL_API`, `OPERATOR_REPORTED`, `THIRD_PARTY_CROWDSOURCED`, `SCHEDULED`, `PREDICTED`, and `DATA_UNAVAILABLE`.

## 3. Core UX Principles (Zero Dark Patterns)
1. Never disguise `SCHEDULED` or `PREDICTED` data as live.
2. Zero pop-up ads, zero pre-ticked add-ons, zero fake scarcity banners.
3. Upfront total price display whenever booking/payments are enabled.
4. Strict CSP (no inline scripts), WCAG AA/AAA contrast, and on-device DPDP privacy.
