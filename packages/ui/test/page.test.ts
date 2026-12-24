import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const web = (f: string): string => read(`../../../apps/web/${f}`);
const pages = { index: web('index.html'), live: web('live.html'), styleguide: web('styleguide.html'), metro: web('metro.html'), status: web('status.html'), account: web('account.html') };
const scripts = {
  home: web('home.js'), app: web('app.js'), ui: read('../src/ui.js'), styleguide: web('styleguide.js'), metro: web('metro.js'),
  metroView: web('metro-view.js'), metroDevice: web('metro-device.js'), status: web('status.js'), statusView: web('status-view.js'), account: web('account.js'),
};
const css = read('../src/components.css');

test('pages: language, viewport, title, main landmark, no external requests, CSP-safe (no inline script or style)', () => {
  for (const [name, html] of Object.entries(pages)) {
    assert.match(html, /<html lang="en">/, name);
    assert.match(html, /name="viewport"/, name);
    assert.match(html, /<title>[^<]+<\/title>/, name);
    assert.match(html, /<main>/, name);
    assert.doesNotMatch(html, /https?:\/\//, `${name}: external URL`);
    assert.doesNotMatch(html, /\sstyle=|<style|\son\w+=|<script(?![^>]*\ssrc=)/, `${name}: inline style or script`);
  }
});

test('every app page has the same main navigation, with exactly one current page', () => {
  for (const name of ['index', 'live', 'metro', 'status', 'account'] as const) {
    const nav = /<nav class="site-nav" aria-label="Main">([\s\S]*?)<\/nav>/.exec(pages[name]);
    assert.ok(nav, `${name}: nav missing`);
    for (const href of ['/', '/metro', '/live', '/status', '/account']) assert.ok(nav[1].includes(`href="${href}"`), `${name}: link ${href}`);
    assert.equal((nav[1].match(/aria-current="page"/g) ?? []).length, 1, `${name}: current page marker`);
  }
});

test('no innerHTML anywhere: text is always set with textContent', () => {
  for (const [name, js] of Object.entries(scripts)) assert.doesNotMatch(js, /\.(?:innerHTML|outerHTML)\b|insertAdjacentHTML|document\.write\(/, name);
});

test('the live list is not an aria-live region (it re-renders every second); changes go to a separate status region', () => {
  assert.doesNotMatch(pages.live, /<ul[^>]*aria-live/);
  assert.match(pages.live, /id="alerts"[^>]*role="status"/);
});

test('location privacy: one single-shot request in metro.js, no tracking, and personal data only in the browser storage helper', () => {
  const all = Object.values(scripts).join('\n');
  assert.equal((all.match(/getCurrentPosition/g) ?? []).length, 1);
  assert.doesNotMatch(all, /watchPosition/);
  assert.match(scripts.metro, /navigator\.geolocation\.getCurrentPosition/);
  assert.doesNotMatch(all, /sessionStorage|indexedDB|document\.cookie/);
  assert.equal(Object.entries(scripts).filter(([, js]) => /localStorage/.test(js)).map(([n]) => n).join(), 'metro');
});

test('focus ring, reduced motion and 44px touch targets exist in the component CSS', () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /min-height:var\(--tap\)/);
});

test('page weight baselines for the home page and the live demo (not a Lighthouse run)', (t) => {
  const shared = ['../src/tokens.css', '../src/components.css', '../src/ui.js', '../../../apps/web/app.css'];
  for (const [name, own] of [['home', ['index.html', 'home.js']], ['live demo', ['live.html', 'app.js']], ['metro', ['metro.html', 'metro.js', 'metro-view.js', 'metro-device.js']]] as const) {
    const files = [...shared, ...own.map((f) => `../../../apps/web/${f}`)];
    const bytes = files.reduce((n, p) => n + Buffer.byteLength(read(p)), 0);
    t.diagnostic(`${name} page weight (html+css+js): ${bytes} bytes, 0 external requests, 0 dependencies`);
    assert.ok(bytes < 40_000, name);
  }
});
