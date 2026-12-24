// Pure helpers for the metro page (no DOM), so they can be unit-tested in Node.

/** Plot stations that have coordinates into a viewBox. North is up. Stations without coordinates are listed in `missing`. */
export function projectStations(stations, size = 400, pad = 20) {
  const pos = stations.filter((s) => s.lat !== null && s.lon !== null);
  const missing = stations.filter((s) => s.lat === null || s.lon === null).map((s) => s.id);
  if (pos.length === 0) return { width: size, height: size, xy: new Map(), missing };
  const lats = pos.map((s) => s.lat);
  const lons = pos.map((s) => s.lon);
  const lat0 = Math.min(...lats), lat1 = Math.max(...lats), lon0 = Math.min(...lons), lon1 = Math.max(...lons);
  const k = Math.cos((((lat0 + lat1) / 2) * Math.PI) / 180); // shrink longitude so the plot is not stretched
  const spanX = Math.max((lon1 - lon0) * k, 1e-6);
  const spanY = Math.max(lat1 - lat0, 1e-6);
  const scale = (size - 2 * pad) / Math.max(spanX, spanY);
  const xy = new Map(pos.map((s) => [s.id, [pad + (s.lon - lon0) * k * scale, pad + (lat1 - s.lat) * scale]]));
  return { width: Math.round(spanX * scale + 2 * pad), height: Math.round(spanY * scale + 2 * pad), xy, missing };
}

/** Consecutive station pairs of a route (as returned by the API), tagged with their line. */
export function routeEdges(route) {
  const out = [];
  for (const leg of route.legs) {
    for (let i = 0; i < leg.stations.length - 1; i++) out.push({ lineId: leg.line.id, a: leg.stations[i].id, b: leg.stations[i + 1].id });
  }
  return out;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function formatSummary(r) {
  return [
    plural(r.stops, 'stop', 'stops'),
    r.interchanges === 0 ? 'no change' : plural(r.interchanges, 'change', 'changes'),
    r.distanceKm === null ? 'distance not published' : `${r.distanceKm.toFixed(1)} km`,
  ].join(' · ');
}

export const formatTime = (r) => (r.durationMin === null ? 'Journey time: not available yet' : `Journey time: about ${Math.round(r.durationMin)} min`);

export function formatFare(f) {
  switch (f.status) {
    case 'VERIFIED': return `Fare: ₹${f.amount}`;
    case 'UNVERIFIED_ESTIMATE': return `Fare: about ₹${f.amount} (unverified estimate)`;
    case 'WITHHELD_UNVERIFIED': return 'Fare: not verified yet';
    default: return `Fare: unavailable${f.reason ? ` (${f.reason})` : ''}`;
  }
}
