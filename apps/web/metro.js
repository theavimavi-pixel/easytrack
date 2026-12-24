// Metro journey planner page. Text is always set with textContent / setAttribute (never innerHTML).
import { projectStations, routeEdges, formatSummary, formatTime, formatFare } from '/metro-view.js';
import { createRouteStore, formatDistance, formatHash, nearestStations, parseHash } from '/metro-device.js';

const $ = (id) => document.getElementById(id);
const SVGNS = 'http://www.w3.org/2000/svg';
const HEX = /^#[0-9a-fA-F]{6}$/;
const LEVEL = { official: 'official source', secondary: 'secondary source', unverified: 'not verified' };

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
function svg(tag, attrs = {}, text) {
  const n = document.createElementNS(SVGNS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text) n.textContent = text;
  return n;
}
const colourOf = (line) => (HEX.test(line.colour || '') ? line.colour : '#6B7C8C');
const api = async (path) => {
  const r = await fetch(path);
  return { status: r.status, body: await r.json() };
};

let net = null; // geometry of the selected network
let current = null; // last route response

async function loadNetworks() {
  const { body } = await api('/v1/metro/networks');
  const sel = $('network');
  sel.replaceChildren(...body.networks.map((n) => el('option', { value: n.id, text: n.name })));
  sel.addEventListener('change', () => loadNetwork(sel.value));
  if (body.networks.length > 0) await loadNetwork(body.networks[0].id);
  else $('datanote').textContent = 'No metro networks are available yet.';
}

async function loadNetwork(id) {
  const { status, body } = await api(`/v1/metro/network?network=${encodeURIComponent(id)}`);
  if (status !== 200) { $('datanote').textContent = 'Could not load this network.'; return; }
  net = body;
  $('stations').replaceChildren(...body.stations.flatMap((s) => [el('option', { value: s.name }), ...s.aliases.map((a) => el('option', { value: a }))]));
  const v = body.network.verification;
  const note = $('datanote');
  note.replaceChildren(`${body.network.name}. Stations: ${LEVEL[v.stations]}. Fares: ${LEVEL[v.fares]}. Timings: ${LEVEL[v.timings]}. `);
  if (/^https:\/\//.test(body.network.source.url)) note.append(el('a', { href: body.network.source.url, text: 'Data source' }));
  $('results').hidden = true;
  clearErrors();
}

function clearErrors() {
  for (const id of ['from', 'to']) {
    const p = $(`${id}-err`);
    p.hidden = true;
    p.replaceChildren();
    $(id).removeAttribute('aria-invalid');
    $(id).removeAttribute('aria-describedby');
  }
}

function fieldError(id, message, candidates = []) {
  const p = $(`${id}-err`);
  p.replaceChildren(message);
  for (const c of candidates) {
    const b = el('button', { type: 'button', class: 'etn-btn etn-btn--quiet', text: c.name });
    b.addEventListener('click', () => { $(id).value = c.name; clearErrors(); $(id).focus(); });
    p.append(' ', b);
  }
  p.hidden = false;
  $(id).setAttribute('aria-invalid', 'true');
  $(id).setAttribute('aria-describedby', `${id}-err`);
}

function routeCard(r, i) {
  const card = el('article', { class: 'etn-card metro-route' });
  card.append(el('h3', { text: i === 0 ? 'Best route' : `Alternative ${i}` }));
  card.append(el('p', { text: formatSummary(r) }), el('p', { class: 'etn-hint', text: formatTime(r) }), el('p', { text: formatFare(r.fare) }));
  for (const leg of r.legs) {
    const col = colourOf(leg.line);
    const chip = el('span', { class: 'metro-chip', text: leg.line.name });
    chip.style.setProperty('--line-colour', col);
    card.append(el('p', {}, 'Take ', chip, ` from ${leg.from.name} to ${leg.to.name} (${leg.stops} ${leg.stops === 1 ? 'stop' : 'stops'})`));
    const list = el('ol', { class: 'metro-stations' }, ...leg.stations.map((s) => el('li', { text: s.name })));
    list.style.setProperty('--line-colour', col);
    const d = el('details', {}, el('summary', { text: `Stations (${leg.stations.length})` }), list);
    if (leg.stations.length <= 8) d.open = true;
    card.append(d);
  }
  if (current.routes.length > 1) {
    const b = el('button', { type: 'button', class: 'etn-btn etn-btn--quiet', text: 'Show on map' });
    b.addEventListener('click', () => drawMap(i));
    card.append(b);
  }
  return card;
}

function drawMap(index) {
  const map = $('metro-map');
  const proj = projectStations(net.stations);
  map.setAttribute('viewBox', `0 0 ${proj.width} ${proj.height}`);
  map.replaceChildren();
  const route = current.routes[index];
  const colours = new Map(net.lines.map((l) => [l.id, colourOf(l)]));
  const pt = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  for (const line of net.lines) {
    let d = '';
    let pen = false;
    for (const id of line.stationIds) {
      const p = proj.xy.get(id);
      if (!p) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${pt(p)} `;
      pen = true;
    }
    if (d) map.append(svg('path', { d, class: 'metro-base', stroke: colours.get(line.id) }));
  }
  const outlines = [], highs = [];
  for (const e of routeEdges(route)) {
    const a = proj.xy.get(e.a), b = proj.xy.get(e.b);
    if (!a || !b) continue;
    const d = `M${pt(a)} L${pt(b)}`;
    outlines.push(svg('path', { d, class: 'metro-outline' }));
    highs.push(svg('path', { d, class: 'metro-hi', stroke: colours.get(e.lineId) || '#6B7C8C' }));
  }
  map.append(...outlines, ...highs);
  const inRoute = new Set(route.legs.flatMap((l) => l.stations.map((s) => s.id)));
  for (const s of net.stations) {
    const p = proj.xy.get(s.id);
    if (!p) continue;
    map.append(svg('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: inRoute.has(s.id) ? 5 : 3, class: inRoute.has(s.id) ? 'metro-dot metro-dot--route' : 'metro-dot' }));
  }
  for (const end of [current.from, current.to]) {
    const p = proj.xy.get(end.id);
    if (!p) continue;
    const right = p[0] < proj.width / 2;
    map.append(svg('text', { x: (p[0] + (right ? 9 : -9)).toFixed(1), y: (p[1] + 4).toFixed(1), 'text-anchor': right ? 'start' : 'end' }, end.name));
  }
  const names = new Map(net.stations.map((s) => [s.id, s.name]));
  $('map-note').textContent = proj.missing.length === 0 ? '' : `${proj.missing.length} ${proj.missing.length === 1 ? 'station is' : 'stations are'} not drawn because no coordinates are published: ${proj.missing.map((id) => names.get(id)).join(', ')}.`;
}

function showRoutes(body) {
  current = body;
  rememberSearch(body);
  $('notices').replaceChildren(...(body.notices.length ? [el('ul', { class: 'metro-notices' }, ...body.notices.map((t) => el('li', { text: t })))] : []));
  $('routes').replaceChildren(...body.routes.map((r, i) => routeCard(r, i)));
  drawMap(0);
  $('results').hidden = false;
  $('status').textContent = `Found ${body.routes.length} ${body.routes.length === 1 ? 'route' : 'routes'} from ${body.from.name} to ${body.to.name}.`;
  $('results').focus();
}

$('plan').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearErrors();
  const from = $('from').value.trim(), to = $('to').value.trim();
  if (!from) fieldError('from', 'Choose a starting station.');
  if (!to) fieldError('to', 'Choose a destination station.');
  if (!from || !to) return;
  const q = new URLSearchParams({
    network: net.network.id, from, to,
    mode: document.querySelector('input[name="mode"]:checked').value,
    alternatives: $('alts').checked ? '2' : '0',
  });
  const { status, body } = await api(`/v1/metro/route?${q}`);
  if (status === 200) return showRoutes(body);
  $('results').hidden = true;
  const field = body.ref !== undefined && body.ref === to.slice(0, 64).trim() && body.ref !== from.slice(0, 64).trim() ? 'to' : 'from';
  if (body.error === 'ambiguous_station') return fieldError(field, `“${body.ref}” matches several stations. Did you mean:`, body.candidates);
  if (body.error === 'unknown_station') return fieldError(field, `No station matches “${body.ref}”.`);
  if (body.error === 'no_route') return fieldError('to', 'These two stations are not connected on this network.');
  fieldError('from', 'Something went wrong. Please try again.');
});

$('swap').addEventListener('click', () => {
  const a = $('from').value;
  $('from').value = $('to').value;
  $('to').value = a;
  clearErrors();
});

// ---- on-device features: saved routes, recent searches, share link, nearby stations. Nothing here is sent to the server.
let storage = null;
try { storage = window.localStorage; } catch { storage = null; } // blocked storage just means nothing is remembered
const routeStore = createRouteStore(storage);
const refOf = (body) => ({ network: body.network.id, mode: body.mode, from: { id: body.from.id, name: body.from.name }, to: { id: body.to.id, name: body.to.name } });
const saveLabel = (ref) => (routeStore.isSaved(ref) ? 'Remove from saved routes' : 'Save this route');

function rememberSearch(body) {
  const ref = refOf(body);
  routeStore.remember(ref);
  history.replaceState(null, '', formatHash({ network: ref.network, from: ref.from.name, to: ref.to.name, mode: ref.mode, alts: $('alts').checked }));
  $('save').textContent = saveLabel(ref);
  renderLists();
}

async function runRef(ref) {
  if (net.network.id !== ref.network) {
    if (![...$('network').options].some((o) => o.value === ref.network)) { $('status').textContent = 'That network is not available any more.'; return; }
    $('network').value = ref.network;
    await loadNetwork(ref.network);
  }
  $('from').value = ref.from.name;
  $('to').value = ref.to.name;
  document.querySelector(`input[name="mode"][value="${ref.mode}"]`).checked = true; // mode was validated by the store
  $('plan').requestSubmit();
}

function renderLists() {
  for (const [id, list] of [['saved', routeStore.saved()], ['recent', routeStore.recent()]]) {
    $(`${id}-list`).replaceChildren(...list.map((ref) => {
      const b = el('button', { type: 'button', class: 'etn-btn etn-btn--quiet', text: `${ref.from.name} → ${ref.to.name}` });
      b.addEventListener('click', () => runRef(ref));
      return el('li', {}, b);
    }));
    $(`${id}-empty`).hidden = list.length > 0;
  }
}

$('save').addEventListener('click', () => {
  if (!current) return;
  const ref = refOf(current);
  const was = routeStore.isSaved(ref);
  const ok = was ? routeStore.unsave(ref) : routeStore.save(ref);
  $('status').textContent = !ok ? 'Could not save on this device: storage is blocked.' : was ? 'Removed from saved routes.' : 'Saved on this device.';
  $('save').textContent = saveLabel(ref);
  renderLists();
});

$('clear').addEventListener('click', () => {
  routeStore.clear();
  renderLists();
  $('status').textContent = 'Saved routes and recent searches were cleared from this device.';
});

$('near').addEventListener('click', () => {
  const msg = $('near-msg'), list = $('near-list');
  list.replaceChildren();
  if (!net) { msg.textContent = 'The network is still loading. Try again in a moment.'; return; }
  if (!('geolocation' in navigator)) { msg.textContent = 'This browser cannot share your location.'; return; }
  msg.textContent = 'Asking your device for your location…';
  navigator.geolocation.getCurrentPosition((pos) => {
    const found = nearestStations(net.stations, { lat: pos.coords.latitude, lon: pos.coords.longitude }, 3);
    if (found.length === 0) { msg.textContent = 'This network has no station coordinates yet.'; return; }
    if (found[0].km > 50) { msg.textContent = `You are far from ${net.network.name}: the nearest station is about ${Math.round(found[0].km)} km away.`; return; }
    msg.textContent = 'Nearest stations (straight-line distance, not walking distance):';
    for (const f of found) {
      const b = el('button', { type: 'button', class: 'etn-btn etn-btn--quiet', text: 'Use as From' });
      b.addEventListener('click', () => { $('from').value = f.station.name; clearErrors(); $('to').focus(); });
      list.append(el('li', {}, el('strong', { text: f.station.name }), ` · ${formatDistance(f.km)} `, b));
    }
  }, (err) => {
    msg.textContent = err.code === 1 ? 'Location permission was denied. You can still type a station name.' : err.code === 3 ? 'Finding your location took too long. Try again.' : 'Your location is not available right now.';
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
});

async function applyHash() {
  const h = parseHash(location.hash);
  if (!h.from || !h.to) return;
  if (h.network && net && net.network.id !== h.network && [...$('network').options].some((o) => o.value === h.network)) {
    $('network').value = h.network;
    await loadNetwork(h.network);
  }
  $('from').value = h.from;
  $('to').value = h.to;
  const radio = document.querySelector(`input[name="mode"][value="${h.mode ?? 'shortest'}"]`); // mode was validated by parseHash
  if (radio) radio.checked = true;
  $('alts').checked = h.alts === true;
  $('plan').requestSubmit();
}

renderLists();
loadNetworks().then(applyHash).catch(() => { $('datanote').textContent = 'Could not load metro data.'; });
