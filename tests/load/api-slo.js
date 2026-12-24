// k6 load test validating EasyTrackNow API SLO targets (p95 <= 400 ms, error rate < 0.5%).
// Usage: k6 run -e BASE_URL=https://staging.easytracknow.in tests/load/api-slo.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:3000';

export const options = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '1m', target: 25 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.005'], // < 0.5% errors
    http_req_duration: ['p(95)<400'], // p95 <= 400 ms
  },
};

export default function () {
  const health = http.get(`${BASE_URL}/v1/health`);
  check(health, { 'health 200': (r) => r.status === 200 });

  const metro = http.get(`${BASE_URL}/v1/metro/kochi/route?from=aluva&to=mg-road`);
  check(metro, { 'metro route 200': (r) => r.status === 200 });

  const rail = http.get(`${BASE_URL}/v1/rail/trains?q=12951`);
  check(rail, { 'rail search 200': (r) => r.status === 200 });

  sleep(0.5);
}
