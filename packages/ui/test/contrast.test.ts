import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LABELS } from '../../contracts/src/trust.ts';
import { LABEL_TEXT, confidenceSegments } from '../src/ui.js';

const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');
const [lightSrc, darkSrc] = css.split('@media');
const vars = (src: string): Record<string, string> =>
  Object.fromEntries([...src.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
const lum = (hex: string): number => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const theme of ['light', 'dark'] as const) {
  const v = { ...vars(lightSrc), ...(theme === 'dark' ? vars(darkSrc) : {}) };
  test(`${theme}: text pairs meet WCAG AA 4.5:1`, () => {
    const text: [string, string][] = [['ink', 'paper'], ['ink', 'surface'], ['muted', 'paper'], ['muted', 'surface'],
      ['brand-ink', 'brand'], ['brand', 'surface'], ['danger', 'surface'], ['danger', 'paper']];
    for (const l of LABELS) text.push([`lbl-${l}`, `lbl-${l}-bg`]);
    for (const [fg, bg] of text) assert.ok(ratio(v[fg], v[bg]) >= 4.5, `${theme} ${fg} on ${bg}: ${ratio(v[fg], v[bg]).toFixed(2)}`);
  });
  test(`${theme}: borders and focus ring meet 3:1 against the page`, () => {
    const ui: [string, string][] = [['line-strong', 'paper'], ['line-strong', 'surface'], ['focus', 'paper'], ['focus', 'surface']];
    for (const l of LABELS) ui.push([`lbl-${l}`, 'surface'], [`lbl-${l}`, 'paper']);
    for (const [fg, bg] of ui) assert.ok(ratio(v[fg], v[bg]) >= 3, `${theme} ${fg} vs ${bg}: ${ratio(v[fg], v[bg]).toFixed(2)}`);
  });
}

test('every trust label in the contract has colours and display text (UI cannot drift from the contract)', () => {
  const all = { ...vars(lightSrc), ...vars(darkSrc) };
  for (const l of LABELS) {
    assert.ok(all[`lbl-${l}`] && all[`lbl-${l}-bg`], `missing colour tokens for ${l}`);
    assert.ok((LABEL_TEXT as Record<string, string>)[l], `missing display text for ${l}`);
  }
  assert.equal(Object.keys(LABEL_TEXT).length, LABELS.length);
});

test('confidence maps to 1 to 4 meter segments', () => {
  assert.deepEqual([0.95, 0.8, 0.5, 0.1].map(confidenceSegments), [4, 3, 2, 1]);
});
