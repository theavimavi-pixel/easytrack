// Track 1 (Phase 1): Official Partner & Affiliate Booking Handoff Registry.
// Rules:
// - Zero invented fares, seat counts, or fake availability.
// - Every partner handoff URL is strictly https:// and validated before returning.
// - Optional affiliate tracking tags are read from caller-supplied config (never hardcoded secrets).
// - Direct in-app booking remains gated by packages/booking/src/policy.ts until Phase 2 live enablement.

export type BookingVertical =
  | 'flights'
  | 'trains'
  | 'buses'
  | 'metro'
  | 'hotels'
  | 'vacations';

export type BookingChannel = 'PARTNER_HANDOFF' | 'DIRECT_IN_APP';

export interface PartnerQuery {
  from?: string;
  to?: string;
  departDate?: string; // YYYY-MM-DD
  returnDate?: string; // YYYY-MM-DD
  guests?: number;
}

export interface AffiliateTagConfig {
  skyscannerRef?: string;
  bookingAid?: string;
  agodaCid?: string;
  redbusRef?: string;
  abhibusRef?: string;
  ixigoRef?: string;
  makemytripRef?: string;
}

export function getEnvAffiliateConfig(): AffiliateTagConfig {
  if (typeof process === 'undefined' || !process.env) return {};
  return {
    skyscannerRef: process.env.NEXT_PUBLIC_AFFILIATE_SKYSCANNER,
    bookingAid: process.env.NEXT_PUBLIC_AFFILIATE_BOOKING_AID,
    agodaCid: process.env.NEXT_PUBLIC_AFFILIATE_AGODA_CID,
    redbusRef: process.env.NEXT_PUBLIC_AFFILIATE_REDBUS,
    abhibusRef: process.env.NEXT_PUBLIC_AFFILIATE_ABHIBUS_REF,
    ixigoRef: process.env.NEXT_PUBLIC_AFFILIATE_IXIGO_REF,
    makemytripRef: process.env.NEXT_PUBLIC_AFFILIATE_MAKEMYTRIP,
  };
}

export interface BookingPartnerOption {
  readonly id: string;
  readonly vertical: BookingVertical;
  readonly partnerName: string;
  readonly tagline: string;
  readonly channel: BookingChannel;
  readonly badge: string;
  readonly url: string;
}

function cleanParam(val?: string): string {
  return (val ?? '').trim().slice(0, 80);
}

function cleanDate(val?: string): string {
  const trimmed = (val ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

function clampGuests(n?: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(9, Math.floor(n as number)));
}

function buildSafeUrl(base: string, params: Record<string, string | undefined>): string {
  const url = new URL(base);
  if (url.protocol !== 'https:') {
    throw new Error('partner_url_must_be_https');
  }
  for (const [k, v] of Object.entries(params)) {
    if (v && v.trim().length > 0) {
      url.searchParams.set(k, v.trim());
    }
  }
  return url.toString();
}

export function getPartnerBookingOptions(
  vertical: BookingVertical,
  query: PartnerQuery = {},
  affiliate?: AffiliateTagConfig,
): readonly BookingPartnerOption[] {
  const mergedAffiliate: AffiliateTagConfig = {
    ...getEnvAffiliateConfig(),
    ...(affiliate ?? {}),
  };
  const from = cleanParam(query.from);
  const to = cleanParam(query.to);
  const departDate = cleanDate(query.departDate);
  const returnDate = cleanDate(query.returnDate);
  const guests = clampGuests(query.guests);

  switch (vertical) {
    case 'flights':
      return Object.freeze([
        Object.freeze({
          id: 'google-flights',
          vertical: 'flights',
          partnerName: 'Google Flights',
          tagline: 'Compare global airlines and direct flight fares',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Partner',
          url: buildSafeUrl('https://www.google.com/travel/flights', {
            q: from && to ? `Flights from ${from} to ${to}${departDate ? ` on ${departDate}` : ''}` : undefined,
          }),
        }),
        Object.freeze({
          id: 'skyscanner-flights',
          vertical: 'flights',
          partnerName: 'Skyscanner',
          tagline: 'Flexible calendar search across international carriers',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Partner',
          url: buildSafeUrl('https://www.skyscanner.co.in/flights', {
            ref: mergedAffiliate.skyscannerRef,
          }),
        }),
      ]);

    case 'trains':
      return Object.freeze([
        Object.freeze({
          id: 'irctc-official',
          vertical: 'trains',
          partnerName: 'IRCTC Official Portal',
          tagline: 'Official Indian Railways ticket booking and PNR services',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Portal',
          url: buildSafeUrl('https://www.irctc.co.in/nget/train-search', {}),
        }),
        Object.freeze({
          id: 'ixigo-trains',
          vertical: 'trains',
          partnerName: 'ixigo Trains',
          tagline: 'Authorised IRCTC partner for seat search and booking',
          channel: 'PARTNER_HANDOFF',
          badge: 'Authorised Partner',
          url: buildSafeUrl('https://www.ixigo.com/trains', {
            utm_source: mergedAffiliate.ixigoRef,
          }),
        }),
      ]);

    case 'buses':
      return Object.freeze([
        Object.freeze({
          id: 'redbus-official',
          vertical: 'buses',
          partnerName: 'redBus',
          tagline: 'Intercity AC sleeper, seater, and state RTC bus tickets',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Partner',
          url: buildSafeUrl('https://www.redbus.in/', {
            utm_source: mergedAffiliate.redbusRef,
          }),
        }),
        Object.freeze({
          id: 'abhibus-official',
          vertical: 'buses',
          partnerName: 'AbhiBus',
          tagline: 'Compare private operators and live bus seat layouts',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Partner',
          url: buildSafeUrl('https://www.abhibus.com/', {
            utm_source: mergedAffiliate.abhibusRef,
          }),
        }),
      ]);

    case 'metro':
      return Object.freeze([
        Object.freeze({
          id: 'dmrc-official',
          vertical: 'metro',
          partnerName: 'Delhi Metro (DMRC)',
          tagline: 'Official DMRC Momentum QR ticketing & network info',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Operator',
          url: buildSafeUrl('https://www.delhimetrorail.com/', {}),
        }),
        Object.freeze({
          id: 'kmrl-official',
          vertical: 'metro',
          partnerName: 'Kochi Metro (KMRL)',
          tagline: 'Official Kochi Metro QR ticket & smart card portal',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Operator',
          url: buildSafeUrl('https://kochimetro.org/', {}),
        }),
        Object.freeze({
          id: 'ncrtc-official',
          vertical: 'metro',
          partnerName: 'Namo Bharat (NCRTC)',
          tagline: 'Official RRTS Connect corridor tickets & schedule portal',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Operator',
          url: buildSafeUrl('https://ncrtc.in/', {}),
        }),
      ]);

    case 'hotels':
      return Object.freeze([
        Object.freeze({
          id: 'booking-com',
          vertical: 'hotels',
          partnerName: 'Booking.com',
          tagline: 'Global hotels, apartments, and free-cancellation stays',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Partner',
          url: buildSafeUrl('https://www.booking.com/searchresults.html', {
            ss: to || from || undefined,
            checkin: departDate || undefined,
            checkout: returnDate || undefined,
            group_adults: String(guests),
            aid: mergedAffiliate.bookingAid,
          }),
        }),
        Object.freeze({
          id: 'agoda-hotels',
          vertical: 'hotels',
          partnerName: 'Agoda',
          tagline: 'City hotels, resorts, and Asia-Pacific stay deals',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Partner',
          url: buildSafeUrl('https://www.agoda.com/search', {
            city: to || from || undefined,
            checkIn: departDate || undefined,
            checkOut: returnDate || undefined,
            adults: String(guests),
            cid: mergedAffiliate.agodaCid,
          }),
        }),
      ]);

    case 'vacations':
      return Object.freeze([
        Object.freeze({
          id: 'makemytrip-holidays',
          vertical: 'vacations',
          partnerName: 'MakeMyTrip Holidays',
          tagline: 'Curated flight + hotel holiday packages across India & abroad',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Partner',
          url: buildSafeUrl('https://www.makemytrip.com/holidays-india/', {
            cmp: mergedAffiliate.makemytripRef,
          }),
        }),
        Object.freeze({
          id: 'booking-attractions',
          vertical: 'vacations',
          partnerName: 'Booking.com Attractions',
          tagline: 'Guided tours, local passes, and vacation experiences',
          channel: 'PARTNER_HANDOFF',
          badge: 'Official Partner',
          url: buildSafeUrl('https://www.booking.com/attractions/index.html', {
            aid: mergedAffiliate.bookingAid,
          }),
        }),
      ]);
  }
}

export const ALL_BOOKING_VERTICALS: readonly BookingVertical[] = Object.freeze([
  'flights',
  'trains',
  'buses',
  'metro',
  'hotels',
  'vacations',
]);
