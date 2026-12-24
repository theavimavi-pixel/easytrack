import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OSM_ATTRIBUTION, resolveMapConfig, validateTileUrl } from '../src/map-config.ts';

test('MapLibre policy: refuses OpenStreetMap community tile servers and insecure HTTP URLs', () => {
  assert.throws(() => validateTileUrl('https://tile.openstreetmap.org/{z}/{x}/{y}.png'), /community_tile_server_forbidden/);
  assert.throws(() => validateTileUrl('https://a.tile.openstreetmap.org/12/1/2.png'), /community_tile_server_forbidden/);
  assert.throws(() => validateTileUrl('https://tile.opentopomap.org/12/1/2.png'), /community_tile_server_forbidden/);
  assert.throws(() => validateTileUrl('http://tiles.example.com/style.json'), /tile_url_must_be_https/);
});

test('MapLibre policy: accepts commercial HTTPS vector styles and self-hosted PMTiles with OSM attribution', () => {
  const commercial = resolveMapConfig({ styleUrl: 'https://api.protomaps.com/styles/v4/light/en.json' });
  assert.deepEqual(commercial, {
    kind: 'commercial_style',
    styleUrl: 'https://api.protomaps.com/styles/v4/light/en.json',
    attribution: OSM_ATTRIBUTION,
  });

  const selfHosted = resolveMapConfig({ pmtilesUrl: '/tiles/india.pmtiles' });
  assert.deepEqual(selfHosted, {
    kind: 'pmtiles',
    pmtilesUrl: '/tiles/india.pmtiles',
    attribution: OSM_ATTRIBUTION,
  });

  const remotePm = resolveMapConfig({ pmtilesUrl: 'pmtiles://https://cdn.easytracknow.in/india.pmtiles' });
  assert.equal(remotePm.kind, 'pmtiles');
});

test('MapLibre policy: requires OpenStreetMap attribution and falls back cleanly when unconfigured', () => {
  assert.throws(() => resolveMapConfig({ styleUrl: 'https://tiles.example.com/style.json', attribution: 'Custom' }), /osm_attribution_required/);
  const fallback = resolveMapConfig({});
  assert.equal(fallback.kind, 'schematic_fallback');
  assert.equal(fallback.attribution, OSM_ATTRIBUTION);
});
