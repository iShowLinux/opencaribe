import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const url = 'https://news.google.com/rss/search?q=Jamaica&hl=en-US&gl=US&ceid=US:en';
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; OpenCaribe/1.0)', accept: 'application/rss+xml, application/xml, text/xml, */*' },
    });
    const text = await response.text();
    return NextResponse.json({ ok: true, status: response.status, len: text.length, items: (text.match(/<item>/g) || []).length });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
}
