import type { MetadataRoute } from 'next';
import {
  OFFICIAL_METRO_NETWORKS,
  POPULAR_CORRIDORS_BY_NETWORK,
} from '../../../packages/metro/data/catalogue.ts';

const SITE_URL = 'https://easytracknow.in';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${SITE_URL}/metro`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${SITE_URL}/buses`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${SITE_URL}/trip-planner`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/flights`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${SITE_URL}/rail`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${SITE_URL}/hotels`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${SITE_URL}/vacations`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/live`, lastModified: now, changeFrequency: 'hourly', priority: 0.85 },
  ];

  const metroNetworkPages: MetadataRoute.Sitemap = OFFICIAL_METRO_NETWORKS.map((net) => ({
    url: `${SITE_URL}/metro?network=${encodeURIComponent(net.id)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.9,
  }));

  const popularRoutePages: MetadataRoute.Sitemap = OFFICIAL_METRO_NETWORKS.flatMap((net) =>
    (POPULAR_CORRIDORS_BY_NETWORK[net.id] ?? []).map((c) => ({
      url: `${SITE_URL}/metro/${encodeURIComponent(net.id)}/route?from=${encodeURIComponent(c.from)}&amp;to=${encodeURIComponent(c.to)}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  );

  const stationPages: MetadataRoute.Sitemap = OFFICIAL_METRO_NETWORKS.flatMap((net) =>
    net.stations.map((st) => ({
      url: `${SITE_URL}/metro/${encodeURIComponent(net.id)}/${encodeURIComponent(st.id)}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  );

  return [...staticPages, ...metroNetworkPages, ...popularRoutePages, ...stationPages];
}
