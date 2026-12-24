// Automated accessibility audit script using Playwright + axe-core (when installed).
// Usage: PLAYWRIGHT_PATH=... AXE_PATH=... node scripts/axe-check.mjs
import { createApp } from '../apps/api/src/app.ts';

async function main() {
  const pwPath = process.env.PLAYWRIGHT_PATH || 'playwright-core';
  const axePath = process.env.AXE_PATH || 'axe-core';

  let chromium;
  let axe;
  try {
    ({ chromium } = await import(pwPath));
    axe = await import(axePath);
  } catch (err) {
    console.error(
      'NOT_RUN: axe-check requires playwright-core and axe-core. Install them or pass PLAYWRIGHT_PATH and AXE_PATH.',
      err instanceof Error ? err.message : String(err),
    );
    process.exit(2);
  }

  const app = createApp();
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  const { port } = app.server.address();
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ headless: true });

  try {
    const page = await browser.newPage();
    const axeSource = axe.source || axe.default?.source;
    let totalViolations = 0;

    for (const route of ['/', '/metro', '/live', '/account', '/styleguide']) {
      await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' });
      await page.evaluate(axeSource);
      const results = await page.evaluate(async () => globalThis.axe.run());
      console.log(`${route}: ${results.violations.length} axe violation(s)`);
      for (const v of results.violations) {
        console.error(`  [${v.impact}] ${v.id}: ${v.help}`);
      }
      totalViolations += results.violations.length;
    }

    if (totalViolations > 0) process.exit(1);
  } finally {
    await browser.close();
    await new Promise((r) => app.server.close(r));
  }
}

main();
