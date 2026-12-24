import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectStations, routeEdges, formatSummary, formatTime, formatFare } from '../metro-view.js';

const st = (id: string, lat: number | null, lon: number | null) => ({ id, lat, lon });

test('projection: north is up, east is right, stations without coordinates are listed and not drawn', () => {
  const p = projectStations([st('north-east', 10.1, 76.35), st('south-west', 9.95, 76.28), st('nowhere', null, null)]);
  const ne = p.xy.get('north-east'), sw = p.xy.get('south-west');
  assert.ok(ne[1] < sw[1], 'north has a smaller y');
  assert.ok(ne[0] > sw[0], 'east has a larger x');
  assert.deepEqual(p.missing, ['nowhere']);
  assert.equal(p.xy.has('nowhere'), false);
  assert.ok(p.height > p.width, 'a tall corridor gives a tall viewBox');
});

test('projection: empty and single-point inputs do not break', () => {
  assert.equal(projectStations([]).xy.size, 0);
  const one = projectStations([st('a', 10, 76)]);
  assert.equal(one.xy.size, 1);
  assert.ok(Number.isFinite(one.width) && Number.isFinite(one.height));
});

test('route edges pair consecutive stations with their line', () => {
  const route = { legs: [{ line: { id: 'L1' }, stations: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }, { line: { id: 'L2' }, stations: [{ id: 'c' }, { id: 'd' }] }] };
  assert.deepEqual(routeEdges(route), [{ lineId: 'L1', a: 'a', b: 'b' }, { lineId: 'L1', a: 'b', b: 'c' }, { lineId: 'L2', a: 'c', b: 'd' }]);
});

test('text for summary, time and every fare status never invents a number', () => {
  assert.equal(formatSummary({ stops: 21, interchanges: 0, distanceKm: 24.843 }), '21 stops · no change · 24.8 km');
  assert.equal(formatSummary({ stops: 1, interchanges: 1, distanceKm: null }), '1 stop · 1 change · distance not published');
  assert.equal(formatTime({ durationMin: null }), 'Journey time: not available yet');
  assert.equal(formatTime({ durationMin: 12.4 }), 'Journey time: about 12 min');
  assert.equal(formatFare({ status: 'VERIFIED', amount: 20 }), 'Fare: ₹20');
  assert.equal(formatFare({ status: 'UNVERIFIED_ESTIMATE', amount: 20 }), 'Fare: about ₹20 (unverified estimate)');
  assert.equal(formatFare({ status: 'WITHHELD_UNVERIFIED', amount: null }), 'Fare: not verified yet');
  assert.equal(formatFare({ status: 'UNAVAILABLE', amount: null, reason: 'distance is not published for this journey' }), 'Fare: unavailable (distance is not published for this journey)');
});
