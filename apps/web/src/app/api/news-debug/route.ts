import { NextResponse } from 'next/server';
import { fetchCaribbeanHeadlines } from '@/lib/news-feeds';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const started = Date.now();
  const articles = await fetchCaribbeanHeadlines();
  const byOutlet: Record<string, number> = {};
  for (const article of articles) byOutlet[article.outlet] = (byOutlet[article.outlet] ?? 0) + 1;
  return NextResponse.json({ ok: true, ms: Date.now() - started, total: articles.length, byOutlet });
}
