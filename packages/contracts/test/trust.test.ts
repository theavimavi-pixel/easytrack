import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LABELS, METHODS, METHOD_FOR_LABEL, validateObservation, viewOf, createLatestStore,
} from '../src/trust.ts';
import type { Observation } from '../src/trust.ts';

const NOW = 1_800_000_000_000;
const mk = (over: Partial<Observation> = {}): Observation => ({
  entityId: 'train-12951', mode: 'metro', lat: 28.6, lon: 77.2, observedAt: NOW - 10_000, receivedAt: NOW,
  sourceId: 'sim-1', method: 'gps', accuracyM: 8, confidence: 0.9, label: 'VERIFIED_LIVE_GPS', ...over,
});

test('every label accepts only its own method (scheduled/predicted can never be GPS)', () => {
  for (const label of LABELS) {
    for (const method of METHODS) {
      const noPos = label === 'DATA_UNAVAILABLE';
      const o = mk({ label, method, lat: noPos ? null : 12.9, lon: noPos ? null : 77.6, accuracyM: 5 });
      assert.equal(validateObservation(o, NOW).ok, METHOD_FOR_LABEL[label] === method, `${label}/${method}`);
    }
  }
});

test('VERIFIED_LIVE_GPS needs a position and accuracy', () => {
  assert.equal(validateObservation(mk({ accuracyM: null }), NOW).ok, false);
  assert.equal(validateObservation(mk({ lat: null, lon: null }), NOW).ok, false);
});

test('DATA_UNAVAILABLE must not carry a position', () => {
  const o = mk({ label: 'DATA_UNAVAILABLE', method: 'none' });
  assert.equal(validateObservation(o, NOW).ok, false);
});

test('rejects bad coordinates, bad confidence and future timestamps', () => {
  assert.equal(validateObservation(mk({ lat: 91 }), NOW).ok, false);
  assert.equal(validateObservation(mk({ confidence: 1.2 }), NOW).ok, false);
  assert.equal(validateObservation(mk({ observedAt: NOW + 120_000 }), NOW).ok, false);
});

test('fresh live data may claim "live"; stale data loses the claim; very old data becomes UNAVAILABLE', () => {
  const fresh = viewOf(mk({ observedAt: NOW - 30_000 }), NOW);
  assert.deepEqual([fresh.label, fresh.stale, fresh.liveClaimAllowed], ['VERIFIED_LIVE_GPS', false, true]);
  const stale = viewOf(mk({ observedAt: NOW - 300_000 }), NOW);
  assert.deepEqual([stale.label, stale.stale, stale.liveClaimAllowed], ['VERIFIED_LIVE_GPS', true, false]);
  const gone = viewOf(mk({ observedAt: NOW - 800_000 }), NOW);
  assert.deepEqual([gone.label, gone.liveClaimAllowed], ['DATA_UNAVAILABLE', false]);
});

test('scheduled and predicted data never get a live claim, even when brand new', () => {
  const s = viewOf(mk({ label: 'SCHEDULED', method: 'timetable', observedAt: NOW }), NOW);
  const p = viewOf(mk({ label: 'PREDICTED', method: 'model', observedAt: NOW }), NOW);
  assert.equal(s.liveClaimAllowed || p.liveClaimAllowed, false);
});

test('store: duplicate and out-of-order events are not applied', () => {
  const s = createLatestStore();
  assert.equal(s.ingest(mk(), NOW).outcome, 'accepted');
  assert.equal(s.ingest(mk(), NOW).outcome, 'duplicate');
  assert.equal(s.ingest(mk({ observedAt: NOW - 50_000 }), NOW).outcome, 'out_of_order');
  assert.equal(s.ingest(mk({ observedAt: NOW - 5_000, lat: 28.7 }), NOW).outcome, 'accepted');
  assert.equal(s.get('train-12951')?.lat, 28.7);
});

test('store: scheduled/predicted are refused (they belong in their own tables); invalid is rejected', () => {
  const s = createLatestStore();
  assert.equal(s.ingest(mk({ label: 'SCHEDULED', method: 'timetable' }), NOW).outcome, 'not_live');
  assert.equal(s.ingest(mk({ label: 'PREDICTED', method: 'model' }), NOW).outcome, 'not_live');
  assert.equal(s.ingest(mk({ label: 'SCHEDULED', method: 'gps' }), NOW).outcome, 'rejected');
  assert.equal(s.get('train-12951'), undefined);
});
