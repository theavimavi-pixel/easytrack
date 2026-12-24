import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.ts';
import { simulateTick } from '../src/simulator.ts';

let t = 1_800_000_000_000;
const LIMITS = { rail: 10, metro: 10, flight: 10, bus: 10, logistics: 10 };

async function boot() {
  const app = createApp({ now: () => t, limits: LIMITS, streamEveryMs: 20 });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  const stop = () => { app.server.closeAllConnections(); app.server.close(); };
  return { app, base, stop };
}
const feed = (app: ReturnType<typeof createApp>) => { for (const o of simulateTick(0, t)) app.ingest(o); };

test('fresh simulated data is served with correct labels and a simulated flag', async () => {
  const { app, base, stop } = await boot();
  try {
    feed(app);
    const body = await (await fetch(`${base}/v1/entities`)).json();
    assert.equal(body.entities.length, 3);
    const one = body.entities.find((e: { entityId: string }) => e.entityId === 'SIM-TRAIN-1');
    assert.deepEqual([one.label, one.liveClaimAllowed, one.simulated], ['VERIFIED_LIVE_GPS', true, true]);
  } finally { stop(); }
});

test('without new data: stale loses the live claim, later becomes DATA_UNAVAILABLE with no position', async () => {
  const { app, base, stop } = await boot();
  try {
    feed(app);
    t += 30_000;
    let e = (await (await fetch(`${base}/v1/entities`)).json()).entities.find((x: { entityId: string }) => x.entityId === 'SIM-TRAIN-1');
    assert.deepEqual([e.label, e.stale, e.liveClaimAllowed], ['VERIFIED_LIVE_GPS', true, false]);
    t += 60_000;
    e = (await (await fetch(`${base}/v1/entities`)).json()).entities.find((x: { entityId: string }) => x.entityId === 'SIM-TRAIN-1');
    assert.deepEqual([e.label, e.lat, e.lon, e.liveClaimAllowed], ['DATA_UNAVAILABLE', null, null, false]);
  } finally { stop(); }
});

test('SSE stream sends a snapshot event immediately', async () => {
  const { app, base, stop } = await boot();
  try {
    feed(app);
    const text = await new Promise<string>((resolve, reject) => {
      const req = http.get(`${base}/v1/stream`, (res) => {
        assert.match(String(res.headers['content-type']), /text\/event-stream/);
        res.once('data', (c) => { resolve(String(c)); req.destroy(); });
      });
      req.on('error', (err) => { if ((err as NodeJS.ErrnoException).code !== 'ECONNRESET') reject(err); });
    });
    assert.match(text, /^event: snapshot\ndata: /);
    assert.equal(JSON.parse(text.split('data: ')[1]).entities.length, 3);
  } finally { stop(); }
});

test('hardening: only GET, unknown paths 404, traversal 404, CSP on the page', async () => {
  const { base, stop } = await boot();
  try {
    assert.equal((await fetch(`${base}/v1/entities`, { method: 'POST' })).status, 405);
    assert.equal((await fetch(`${base}/nope`)).status, 404);
    assert.equal((await fetch(`${base}/../../etc/passwd`)).status, 404);
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-security-policy') ?? '', /default-src 'none'/);
  } finally { stop(); }
});
