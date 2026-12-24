// Real-browser check (not part of `npm test`): needs Playwright and a Chromium binary.
//   PLAYWRIGHT_PATH=<path to playwright index.mjs> CHROMIUM_PATH=<chromium binary> AXE_PATH=<axe.min.js, optional> node scripts/browser-check.mjs
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createDevStack } from '../apps/api/src/dev-stack.ts';

const pw = await import(process.env.PLAYWRIGHT_PATH || 'playwright');
const chromium = pw.chromium ?? pw.default.chromium;
const codes = {}; // the dev stack prints sign-in codes on its console; here they are captured instead
const stack = createDevStack({ sendCode: (email, code) => { codes[email] = code; } });
await stack.poller.tick();
const app = stack.app;
await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${app.server.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
mkdirSync('/tmp/shots', { recursive: true });
const report = [];

try {
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, geolocation: { latitude: 10.0089, longitude: 76.3038 }, permissions: ['geolocation'] });
    const page = await ctx.newPage();
    const problems = [];
    const requests = [];
    page.on('request', (r) => requests.push(r.url()));
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(`${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => problems.push(`pageerror: ${e}`));
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

    await page.goto(`${base}/`);
    await page.waitForFunction(() => document.querySelectorAll('#legend li').length === 7);
    assert.ok(await noOverflow(), `${scheme}: home overflows horizontally`);
    await page.screenshot({ path: `/tmp/shots/home-${scheme}.png`, fullPage: true });
    await page.goto(`${base}/live`);
    await page.waitForSelector('#list li');
    assert.ok(await noOverflow(), `${scheme}: live demo overflows horizontally`);
    await page.goto(`${base}/styleguide`);
    assert.ok(await noOverflow(), `${scheme}: styleguide overflows horizontally`);
    // sign in as the development administrator through the real account page
    await page.goto(`${base}/account`);
    await page.waitForSelector('#email-form:not([hidden])');
    assert.ok(await noOverflow(), `${scheme}: account overflows horizontally`);
    await page.screenshot({ path: `/tmp/shots/account-out-${scheme}.png`, fullPage: true });
    await page.fill('#email', 'admin@example.test');
    await page.click('#email-form button[type=submit]');
    await page.waitForSelector('#code-form:not([hidden])');
    await page.fill('#code', codes['admin@example.test']);
    await page.click('#code-form button[type=submit]');
    await page.waitForSelector('#signed-in:not([hidden])');
    assert.match(await page.textContent('#role'), /administrator/);
    assert.equal(await page.evaluate(() => document.cookie), '', `${scheme}: the session cookie must not be readable by page scripts`);
    await page.screenshot({ path: `/tmp/shots/account-in-${scheme}.png`, fullPage: true });
    await page.goto(`${base}/status`);
    await page.waitForFunction(() => document.querySelectorAll('.status-provider').length === 3);
    assert.ok(await noOverflow(), `${scheme}: status overflows horizontally`);
    await page.screenshot({ path: `/tmp/shots/status-${scheme}.png`, fullPage: true });
    // signing out takes the operator detail away again
    await page.goto(`${base}/account`);
    await page.waitForSelector('#signed-in:not([hidden])');
    await page.click('#signout');
    await page.waitForSelector('#signed-out:not([hidden])');
    await page.goto(`${base}/status`);
    await page.waitForFunction(() => /administrators/.test(document.getElementById('overall').textContent));
    assert.equal(await page.locator('.status-provider').count(), 0, `${scheme}: provider detail must be gone after sign-out`);

    await page.goto(`${base}/metro`);
    await page.waitForFunction(() => document.querySelectorAll('#stations option').length > 10);
    await page.fill('#from', 'a');
    await page.fill('#to', 'Pettah');
    await page.click('button[type=submit]');
    await page.waitForSelector('#from-err:not([hidden]) button');
    const chips = await page.locator('#from-err button').count();
    assert.ok(chips >= 2, `${scheme}: expected suggestion buttons, got ${chips}`);
    await page.fill('#from', 'Aluva');
    await page.fill('#to', 'Lissie');
    await page.check('#alts');
    await page.click('button[type=submit]');
    await page.waitForSelector('#routes article');
    const text = await page.textContent('#routes article');
    assert.ok(text.includes('13 stops') && text.includes('Fare: not verified yet') && text.includes('Journey time: not available yet'), `${scheme}: unexpected route text: ${text}`);
    assert.ok(await noOverflow(), `${scheme}: metro overflows horizontally`);
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'results');
    await page.screenshot({ path: `/tmp/shots/metro-${scheme}.png`, fullPage: true });
    // on-device features: share link, nearby stations, saved routes (location and saved data never leave the browser)
    assert.ok(await page.evaluate(() => location.hash.includes('from=Aluva') && location.hash.includes('to=Town')), `${scheme}: share link was not written`);
    await page.click('#near');
    await page.waitForSelector('#near-list li');
    assert.equal(await page.textContent('#near-list li strong'), 'Palarivattom', `${scheme}: nearest station`);
    await page.click('#near-list li button');
    assert.equal(await page.inputValue('#from'), 'Palarivattom');
    await page.click('#save');
    await page.waitForFunction(() => document.querySelectorAll('#saved-list li').length === 1);
    assert.match(await page.textContent('#saved-list'), /Aluva → Town Hall/);
    await page.reload(); // the share link re-runs the search; the saved route survives
    await page.waitForSelector('#routes article');
    await page.waitForFunction(() => document.querySelectorAll('#saved-list li').length === 1);
    assert.ok((await page.textContent('#routes article')).includes('13 stops'), `${scheme}: share link did not reopen the route`);
    await page.screenshot({ path: `/tmp/shots/metro-device-${scheme}.png`, fullPage: true });
    await page.click('#clear');
    await page.waitForFunction(() => document.querySelectorAll('#saved-list li, #recent-list li').length === 0);
    const leaked = requests.filter((u) => /10\.00|76\.30/.test(decodeURIComponent(u)));
    assert.deepEqual(leaked, [], `${scheme}: location appeared in a request: ${leaked.join(', ')}`);

    // The ambiguous-station step deliberately triggers exactly one 400 from the API; the browser logs it. Anything else is a problem.
    const expected = problems.filter((m) => m.includes('status of 400'));
    const unexpected = problems.filter((m) => !m.includes('status of 400'));
    assert.equal(expected.length, 1, `${scheme}: expected exactly one logged 400, got ${expected.length}`);
    report.push(`${scheme}: metro flow OK, unexpected console problems: ${unexpected.length}${unexpected.length ? ' -> ' + unexpected.join(' | ') : ''}`);
    assert.equal(unexpected.length, 0, `${scheme}: browser console problems: ${unexpected.join(' | ')}`);
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); // location permission NOT granted
    const page = await ctx.newPage();
    await page.goto(`${base}/metro`);
    await page.waitForFunction(() => document.querySelectorAll('#stations option').length > 10);
    await page.click('#near');
    await page.waitForFunction(() => /denied|not available/.test(document.getElementById('near-msg').textContent));
    assert.equal(await page.locator('#near-list li').count(), 0);
    report.push('location denied: a plain message is shown and no stations are listed');
    await ctx.close();
  }

  if (process.env.AXE_PATH) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, bypassCSP: true });
    const page = await ctx.newPage();
    for (const url of ['/', '/styleguide', '/metro']) {
      await page.goto(`${base}${url}`);
      if (url === '/metro') {
        await page.waitForFunction(() => document.querySelectorAll('#stations option').length > 10);
        await page.fill('#from', 'Aluva'); await page.fill('#to', 'Pettah'); await page.click('button[type=submit]');
        await page.waitForSelector('#routes article');
      }
      await page.addScriptTag({ path: process.env.AXE_PATH });
      const r = await page.evaluate(() => axe.run());
      report.push(`axe ${url}: ${r.violations.length} violations${r.violations.length ? ' -> ' + r.violations.map((v) => `${v.id} (${v.nodes.length})`).join(', ') : ''}`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  app.server.closeAllConnections();
  app.server.close();
}
console.log(report.join('\n'));
