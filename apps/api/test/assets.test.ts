import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.ts';

test('every whitelisted page and UI asset is served with the right type and a strict CSP', async () => {
  const app = createApp();
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  try {
    const expected: Record<string, RegExp> = {
      '/': /text\/html/, '/styleguide': /text\/html/, '/app.js': /javascript/, '/styleguide.js': /javascript/,
      '/ui/ui.js': /javascript/, '/app.css': /text\/css/, '/ui/tokens.css': /text\/css/, '/ui/components.css': /text\/css/,
    };
    for (const [path, type] of Object.entries(expected)) {
      const res = await fetch(base + path);
      assert.equal(res.status, 200, path);
      assert.match(res.headers.get('content-type') ?? '', type, path);
      assert.match(res.headers.get('content-security-policy') ?? '', /default-src 'none'/, path);
    }
    assert.match(await (await fetch(`${base}/styleguide`)).text(), /<html lang="en">/);
    assert.equal((await fetch(`${base}/ui/../../package.json`)).status, 404);
  } finally { app.server.closeAllConnections(); app.server.close(); }
});
