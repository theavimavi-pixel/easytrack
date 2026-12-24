import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ageText, budgetFraction, budgetText, overall, summarise } from '../status-view.js';

test('ages: never, seconds, minutes, hours', () => {
  assert.equal(ageText(null, 1000), 'never');
  assert.equal(ageText(1000, 13_000), '12 s ago');
  assert.equal(ageText(0, 150_000), '2 min ago');
  assert.equal(ageText(0, 7_300_000), '2 h ago');
  assert.equal(ageText(5000, 1000), '0 s ago'); // clock skew never shows a negative age
});

test('budget text and fraction: capped, uncapped, blocked, and other units', () => {
  assert.equal(budgetText({ used: 12, cap: 30000, unit: 'requests' }), '12 of 30000 calls this month');
  assert.equal(budgetText({ used: 5, cap: null, unit: 'requests' }), '5 calls this month, no cap');
  assert.equal(budgetText({ used: 0, cap: 0, unit: 'requests' }), 'Blocked: the monthly cap is 0');
  assert.equal(budgetText({ used: 40, cap: 100, unit: 'INR' }), '40 of 100 INR this month');
  assert.equal(budgetFraction({ used: 25, cap: 100 }), 0.25);
  assert.equal(budgetFraction({ used: 500, cap: 100 }), 1);
  assert.equal(budgetFraction({ used: 1, cap: null }), null);
  assert.equal(budgetFraction({ used: 0, cap: 0 }), null);
});

test('overall status and entity summary', () => {
  assert.equal(overall([]), 'No data sources are configured.');
  assert.equal(overall([{ breaker: 'closed' }, { breaker: 'closed' }]), 'All 2 data sources are healthy.');
  assert.equal(overall([{ breaker: 'closed' }, { breaker: 'open' }, { breaker: 'half_open' }]), '2 of 3 data sources need attention.');
  const s = summarise([
    { label: 'VERIFIED_LIVE_GPS', liveClaimAllowed: true, stale: false },
    { label: 'OFFICIAL_API', liveClaimAllowed: false, stale: true },
    { label: 'DATA_UNAVAILABLE', liveClaimAllowed: false, stale: true },
    { label: 'SCHEDULED', liveClaimAllowed: false, stale: false },
  ]);
  assert.deepEqual(s, { live: 1, stale: 1, unavailable: 1, notLive: 1 });
});
