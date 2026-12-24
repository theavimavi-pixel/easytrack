// Dependency-free map shell (placeholder for MapLibre). Text is always set with textContent (never innerHTML).
import { LABEL_TEXT, badge } from '/ui/ui.js';

const NS = 'http://www.w3.org/2000/svg';
const ROUTE = [[28.61, 77.2], [28.63, 77.23], [28.65, 77.26], [28.67, 77.3]]; // same demo corridor as the simulator
const B = { lat0: 28.6, lat1: 28.68, lon0: 77.19, lon1: 77.31 };
const xy = (lat, lon) => [20 + ((lon - B.lon0) / (B.lon1 - B.lon0)) * 360, 280 - ((lat - B.lat0) / (B.lat1 - B.lat0)) * 260];
const svg = (name, attrs, text) => {
  const n = document.createElementNS(NS, name);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text) n.textContent = text;
  return n;
};
const status = (e) => (e.liveClaimAllowed ? 'Live' : e.label === 'DATA_UNAVAILABLE' ? 'No data' : e.stale ? 'Last known' : 'Not live');

const prev = new Map();
const alerts = document.getElementById('alerts');

function render(snap) {
  const map = document.getElementById('map');
  map.replaceChildren(svg('polyline', { class: 'route', points: ROUTE.map(([a, b]) => xy(a, b).join(',')).join(' ') }));
  const list = document.getElementById('list');
  list.replaceChildren();
  for (const e of snap.entities) {
    if (e.lat !== null) {
      const [x, y] = xy(e.lat, e.lon);
      map.append(svg('circle', { cx: x, cy: y, r: 7, class: `dot etn-t etn-t--${e.label}${e.stale ? ' stale' : ''}` }));
      map.append(svg('text', { x: x + 10, y: y + 4 }, e.entityId.replace('SIM-', '')));
    }
    const li = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = e.entityId;
    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = `${status(e)} · ${e.ageS} s ago`;
    li.append(name, badge(e.label, { confidence: e.label === 'DATA_UNAVAILABLE' ? null : e.confidence, stale: e.stale, simulated: e.simulated }), meta);
    list.append(li);
    // Screen readers hear only changes, not the whole list every second.
    const key = `${e.label}|${e.liveClaimAllowed}`;
    if (prev.has(e.entityId) && prev.get(e.entityId) !== key) alerts.textContent = `${e.entityId}: ${status(e)}, ${LABEL_TEXT[e.label]}`;
    prev.set(e.entityId, key);
  }
}

const conn = document.getElementById('conn');
const es = new EventSource('/v1/stream');
es.addEventListener('snapshot', (ev) => { conn.textContent = 'Connected'; render(JSON.parse(ev.data)); });
es.onerror = () => { conn.textContent = 'Reconnecting…'; };
