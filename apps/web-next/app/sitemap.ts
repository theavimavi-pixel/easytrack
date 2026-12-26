import type { MetadataRoute } from 'next';
import {
  OFFICIAL_METRO_NETWORKS,
  POPULAR_CORRIDORS_BY_NETWORK,
} from '../../../packages/metro/data/catalogue.ts';

const SITE_URL = 'https://easytracknow.in';

const POPULAR_TRAIN_NUMBERS = [
  '12951', '12952', '12035', '12036', '12919', '12920',
  '12301', '12302', '12002', '22436', '12009', '12423',
  '12627', '12259', '12801', '12903', '12137', '12723',
  '20501', '22439',
] as const;

const POPULAR_STAY_CITIES = ['Goa', 'Kochi', 'Jaipur', 'New Delhi', 'Dubai', 'Singapore'] as const;
const POPULAR_VACATION_CITIES = ['Goa', 'Kochi', 'Jaipur', 'Manali', 'Dubai', 'Bali'] as const;
const POPULAR_BUS_CORRIDORS = [
  ['Delhi', 'Jaipur'],
  ['Delhi', 'Manali'],
  ['Bengaluru', 'Hyderabad'],
  ['Mumbai', 'Pune'],
  ['Chennai', 'Bengaluru'],
  ['Kochi', 'Munnar'],
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${SITE_URL}/metro`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${SITE_URL}/buses`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${SITE_URL}/trip-planner`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/flights`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${SITE_URL}/rail`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/hotels`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${SITE_URL}/vacations`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/live`, lastModified: now, changeFrequency: 'hourly', priority: 0.85 },
    { url: `${SITE_URL}/status`, lastModified: now, changeFrequency: 'daily', priority: 0.6 },
    { url: `${SITE_URL}/disclosures`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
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

  const popularTrainPages: MetadataRoute.Sitemap = POPULAR_TRAIN_NUMBERS.map((trainNo) => ({
    url: `${SITE_URL}/rail?train=${trainNo}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.85,
  }));

  const popularBusPages: MetadataRoute.Sitemap = POPULAR_BUS_CORRIDORS.map(([from, to]) => ({
    url: `${SITE_URL}/buses?from=${encodeURIComponent(from)}&amp;to=${encodeURIComponent(to)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.78,
  }));

  const popularHotelPages: MetadataRoute.Sitemap = POPULAR_STAY_CITIES.map((city) => ({
    url: `${SITE_URL}/hotels?to=${encodeURIComponent(city)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.75,
  }));

  const popularVacationPages: MetadataRoute.Sitemap = POPULAR_VACATION_CITIES.map((city) => ({
    url: `${SITE_URL}/vacations?to=${encodeURIComponent(city)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.75,
  }));

  const stationPages: MetadataRoute.Sitemap = OFFICIAL_METRO_NETWORKS.flatMap((net) =>
    net.stations.map((st) => ({
      url: `${SITE_URL}/metro/${encodeURIComponent(net.id)}/${encodeURIComponent(st.id)}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  );

  return [
    ...staticPages,
    ...metroNetworkPages,
    ...popularRoutePages,
    ...popularTrainPages,
    ...popularBusPages,
    ...popularHotelPages,
    ...popularVacationPages,
    ...stationPages,
  ];
}
