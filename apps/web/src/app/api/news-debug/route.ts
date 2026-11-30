import { NextResponse } from 'next/server';
import { FEEDS, fetchCaribbeanHeadlines } from '@/lib/news-feeds';
import { COUNTRY_CODES } from '@opencaribe/configuration';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const started = Date.now();
  const articles = await fetchCaribbeanHeadlines();
  const meta = ((globalThis as Record<string, unknown>).__headlineFeeds ?? {}) as { count: number; perFeed: Array<{ outlet: string; count: number }> };
  return NextResponse.json({ ok: true, v: 3, ms: Date.now() - started, feeds: FEEDS.length, countries: COUNTRY_CODES.length, total: articles.length, perFeed: meta.perFeed });
}
