import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_BOOKING_VERTICALS, getPartnerBookingOptions } from '../src/partners.ts';

test('partner booking registry returns valid https PARTNER_HANDOFF options for all 6 verticals', () => {
  for (const vertical of ALL_BOOKING_VERTICALS) {
    const opts = getPartnerBookingOptions(vertical, {
      from: 'Delhi',
      to: 'Goa',
      departDate: '2026-12-28',
      returnDate: '2027-01-02',
      guests: 2,
    });
    assert.ok(opts.length >= 2, `expected >= 2 partners for ${vertical}`);
    for (const opt of opts) {
      assert.equal(opt.vertical, vertical);
      assert.equal(opt.channel, 'PARTNER_HANDOFF');
      assert.ok(opt.url.startsWith('https://'), `URL must be https: ${opt.url}`);
      assert.equal(Object.isFrozen(opt), true);
    }
  }
});

test('partner booking query sanitizes dates, clamps guests, and applies optional affiliate tags', () => {
  const hotels = getPartnerBookingOptions(
    'hotels',
    {
      to: 'Kochi',
      departDate: 'not-a-date',
      returnDate: '2027-01-05',
      guests: 42,
    },
    { bookingAid: 'etn_test_aid' },
  );

  const bookingCom = hotels.find((h) => h.id === 'booking-com');
  assert.ok(bookingCom);
  const parsed = new URL(bookingCom.url);
  assert.equal(parsed.searchParams.get('ss'), 'Kochi');
  assert.equal(parsed.searchParams.get('checkin'), null);
  assert.equal(parsed.searchParams.get('checkout'), '2027-01-05');
  assert.equal(parsed.searchParams.get('group_adults'), '9');
  assert.equal(parsed.searchParams.get('aid'), 'etn_test_aid');
});

test('metro vertical lists official DMRC, KMRL, and NCRTC operator portals', () => {
  const metro = getPartnerBookingOptions('metro');
  const ids = metro.map((m) => m.id);
  assert.deepEqual(ids, ['dmrc-official', 'kmrl-official', 'ncrtc-official']);
});
