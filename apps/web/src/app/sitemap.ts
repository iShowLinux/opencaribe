import type { MetadataRoute } from 'next';
import { COUNTRY_CODES } from '@opencaribe/configuration';
import { isDatabaseConfigured } from '@opencaribe/database';
import { listListingsByStatus } from '@/lib/listings-store';

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? 'https://opencaribe.vercel.app';

const STATIC_ROUTES = [
  '/',
  '/browse',
  '/post',
  '/search',
  '/account',
  '/login',
  '/register',
  '/messages',
  '/chat',
  '/community',
  '/news',
  '/headlines',
  '/payments',
  '/shipping',
  '/info/about',
  '/info/safety',
  '/info/guidelines',
  '/info/privacy',
  '/info/terms',
  '/info/opensource',
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((pathname) => ({
    url: `${BASE}${pathname}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: pathname === '/' ? 1 : 0.7,
  }));

  const marketEntries: MetadataRoute.Sitemap = COUNTRY_CODES.map((code) => ({
    url: `${BASE}/${code.toLowerCase()}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.8,
  }));

  let listingEntries: MetadataRoute.Sitemap = [];
  if (isDatabaseConfigured()) {
    try {
      const listings = await listListingsByStatus('active');
      listingEntries = listings.slice(0, 2000).map((listing) => ({
        url: `${BASE}/${listing.countryCode.toLowerCase()}/l/${listing.id}`,
        lastModified: now,
        changeFrequency: 'daily' as const,
        priority: 0.6,
      }));
    } catch {
      // Database unavailable: ship the static sitemap only.
    }
  }

  return [...staticEntries, ...marketEntries, ...listingEntries];
}
