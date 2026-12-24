// Operator status page. Text is always set with textContent / setAttribute (never innerHTML).
import { BREAKER_TEXT, ageText, budgetFraction, budgetText, overall, summarise } from '/status-view.js';

const $ = (id) => document.getElementById(id);
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'text') n.textContent = v;
    else if (k === 'class') n.className = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
}

function providerCard(p, now) {
  const card = el('article', { class: `etn-card status-provider status-${p.breaker}` });
  card.append(el('h3', { text: p.id }), el('p', { class: 'etn-hint', text: p.plan }), el('p', { class: 'status-state', text: `State: ${BREAKER_TEXT[p.breaker]}` }), el('p', { text: budgetText(p.budget) + (p.budget.month ? ` (${p.budget.month}, UTC)` : '') }));
  const frac = budgetFraction(p.budget);
  if (frac !== null) card.append(el('progress', { max: '1', value: String(frac), 'aria-label': `Budget used by ${p.id}` }));
  card.append(el('p', { class: 'etn-hint', text: `Successes ${p.successes}, failures ${p.failures}. Last success ${ageText(p.lastSuccessAt, now)}. Last failure ${ageText(p.lastFailureAt, now)}.` }));
  return card;
}

async function refresh() {
  try {
    // Ask who is signed in first, so a visitor without admin rights never triggers a failing request.
    const meRes = await fetch('/v1/auth/me');
    const me = meRes.ok ? await meRes.json() : null;
    if (!me || !me.user || !me.user.admin) {
      $('overall').replaceChildren(...(!me ? ['Operator detail is switched off on this server.']
        : !me.user ? ['This page is for administrators. ', el('a', { href: '/account', text: 'Sign in' }), '.']
        : [`This page is for administrators. You are signed in as ${me.user.email}, who is not one. `, el('a', { href: '/account', text: 'Account' }), '.']));
      $('providers').replaceChildren();
      $('counts').replaceChildren();
      $('updated').textContent = '';
      return;
    }
    const hr = await fetch('/v1/health/providers');
    if ([401, 403, 404].includes(hr.status)) { // not signed in, not an administrator, or operator detail switched off
      $('overall').replaceChildren(...(hr.status === 404 ? ['Operator detail is switched off on this server.'] : ['This page is for administrators. ', el('a', { href: '/account', text: 'Sign in' }), '.']));
      $('providers').replaceChildren();
      $('counts').replaceChildren();
      $('updated').textContent = '';
      return;
    }
    const h = await hr.json();
    const e = await fetch('/v1/entities').then((r) => r.json());
    $('overall').textContent = overall(h.providers);
    $('providers').replaceChildren(...h.providers.map((p) => providerCard(p, e.asOf)));
    const s = summarise(e.entities);
    $('counts').replaceChildren(...[`Live now: ${s.live}`, `Stale, last known position only: ${s.stale}`, `No data: ${s.unavailable}`, `Not live (scheduled or predicted): ${s.notLive}`].map((t) => el('li', { text: t })));
    $('updated').textContent = `Updated ${new Date(e.asOf).toLocaleTimeString()}`;
  } catch {
    $('overall').textContent = 'Cannot reach the server.';
  }
}

refresh();
setInterval(refresh, 2000);
