// On-device helpers for the metro page: no DOM, no network. Anything read from storage or from the URL is untrusted input.
const MODES = ['shortest', 'fewest_interchanges'];
const SAVED = 'etn.metro.saved.v1';
const RECENT = 'etn.metro.recent.v1';
const LIMITS = { [SAVED]: 20, [RECENT]: 8 };
const clip = (s) => String(s ?? '').trim().slice(0, 64);

export function haversineKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Nearest stations to a point, by straight-line distance. Stations without coordinates are ignored. */
export function nearestStations(stations, point, n = 3) {
  return stations
    .filter((s) => typeof s.lat === 'number' && typeof s.lon === 'number')
    .map((s) => ({ station: s, km: haversineKm(point, { lat: s.lat, lon: s.lon }) }))
    .sort((x, y) => x.km - y.km)
    .slice(0, n);
}

export function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 100) * 10} m`;
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

export function parseHash(hash) {
  const p = new URLSearchParams(String(hash).replace(/^#/, ''));
  const out = {};
  for (const k of ['network', 'from', 'to']) { const v = clip(p.get(k)); if (v) out[k] = v; }
  const mode = p.get('mode');
  if (MODES.includes(mode)) out.mode = mode;
  if (p.get('alts') === '1') out.alts = true;
  return out;
}

export function formatHash(s) {
  const p = new URLSearchParams();
  for (const k of ['network', 'from', 'to']) if (s[k]) p.set(k, s[k]);
  if (s.mode && s.mode !== 'shortest') p.set('mode', s.mode);
  if (s.alts) p.set('alts', '1');
  return `#${p}`;
}

function clean(r) {
  if (!r || typeof r !== 'object' || !r.from || !r.to) return null;
  const c = {
    network: clip(r.network), mode: r.mode,
    from: { id: clip(r.from.id), name: clip(r.from.name) }, to: { id: clip(r.to.id), name: clip(r.to.name) },
    savedAt: Number.isFinite(r.savedAt) ? r.savedAt : 0,
  };
  return c.network && MODES.includes(c.mode) && c.from.id && c.from.name && c.to.id && c.to.name ? c : null;
}
const keyOf = (r) => `${r.network}|${r.from.id}|${r.to.id}|${r.mode}`;

/** Saved routes and recent searches kept in the browser's own storage only. Works (as empty) when storage is blocked. */
export function createRouteStore(storage, now = Date.now) {
  const read = (k) => {
    try {
      const v = JSON.parse(storage.getItem(k) ?? '[]');
      return Array.isArray(v) ? v.map(clean).filter(Boolean).slice(0, LIMITS[k]) : [];
    } catch { return []; }
  };
  const write = (k, list) => { try { storage.setItem(k, JSON.stringify(list.slice(0, LIMITS[k]))); return true; } catch { return false; } };
  const add = (k, r) => {
    const c = clean({ ...r, savedAt: now() });
    return c ? write(k, [c, ...read(k).filter((x) => keyOf(x) !== keyOf(c))]) : false;
  };
  return {
    saved: () => read(SAVED),
    recent: () => read(RECENT),
    save: (r) => add(SAVED, r),
    remember: (r) => add(RECENT, r),
    isSaved: (r) => { const c = clean(r); return c ? read(SAVED).some((x) => keyOf(x) === keyOf(c)) : false; },
    unsave: (r) => { const c = clean(r); return c ? write(SAVED, read(SAVED).filter((x) => keyOf(x) !== keyOf(c))) : false; },
    clear: () => { try { storage.removeItem(SAVED); storage.removeItem(RECENT); return true; } catch { return false; } },
  };
}
