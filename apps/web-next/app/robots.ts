import type { MetadataRoute } from 'next';

const SITE_URL = 'https://easytracknow.in';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/status'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
