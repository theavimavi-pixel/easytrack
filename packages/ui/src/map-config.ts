// MapLibre vector-tile / PMTiles policy.
// Rule (Step 4): use OpenStreetMap-based vector tiles from a commercial provider or self-hosted PMTiles
// with attribution — NEVER the OpenStreetMap community tile servers.

export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';

const FORBIDDEN_TILE_HOSTS = [
  'tile.openstreetmap.org',
  'a.tile.openstreetmap.org',
  'b.tile.openstreetmap.org',
  'c.tile.openstreetmap.org',
  'tile.osm.org',
  'tile.openstreetmap.fr',
  'tile.opentopomap.org',
] as const;

export type MapTileConfig =
  | { kind: 'commercial_style'; styleUrl: string; attribution: string }
  | { kind: 'pmtiles'; pmtilesUrl: string; attribution: string }
  | { kind: 'schematic_fallback'; attribution: string; reason: string };

function isForbiddenHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  return FORBIDDEN_TILE_HOSTS.some((bad) => h === bad || h.endsWith(`.${bad}`));
}

export function validateTileUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) throw new Error('empty_tile_url');
  // Allow relative self-hosted PMTiles paths (e.g. /tiles/india.pmtiles)
  if (trimmed.startsWith('/')) {
    if (!trimmed.endsWith('.pmtiles')) throw new Error('relative_url_must_be_pmtiles');
    return trimmed;
  }
  const normalized = trimmed.startsWith('pmtiles://') ? trimmed.slice('pmtiles://'.length) : trimmed;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('invalid_tile_url');
  }
  if (parsed.protocol !== 'https:') throw new Error('tile_url_must_be_https');
  if (isForbiddenHost(parsed.hostname)) throw new Error('community_tile_server_forbidden');
  return trimmed;
}

export function resolveMapConfig(opts: {
  styleUrl?: string | null;
  pmtilesUrl?: string | null;
  attribution?: string | null;
}): MapTileConfig {
  const attribution = (opts.attribution ?? OSM_ATTRIBUTION).trim();
  if (!attribution.toLowerCase().includes('openstreetmap')) {
    throw new Error('osm_attribution_required');
  }
  if (opts.pmtilesUrl && opts.pmtilesUrl.trim()) {
    const valid = validateTileUrl(opts.pmtilesUrl);
    return { kind: 'pmtiles', pmtilesUrl: valid, attribution };
  }
  if (opts.styleUrl && opts.styleUrl.trim()) {
    const valid = validateTileUrl(opts.styleUrl);
    return { kind: 'commercial_style', styleUrl: valid, attribution };
  }
  return {
    kind: 'schematic_fallback',
    attribution,
    reason: 'No commercial vector style URL or self-hosted PMTiles URL configured.',
  };
}
