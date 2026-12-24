import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.ts';

test('pages restrict browser features: location only for this site, nothing else; pages still carry the strict CSP', async () => {
  const app = createApp();
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  try {
    for (const path of ['/', '/live', '/metro', '/status', '/account', '/account.js', '/metro-device.js', '/home.js']) {
      const res = await fetch(`${base}${path}`);
      assert.equal(res.status, 200, path);
      assert.match(res.headers.get('permissions-policy') ?? '', /geolocation=\(self\), camera=\(\), microphone=\(\)/, path);
      assert.match(res.headers.get('content-security-policy') ?? '', /default-src 'none'/, path);
    }
  } finally { app.server.closeAllConnections(); app.server.close(); }
});
