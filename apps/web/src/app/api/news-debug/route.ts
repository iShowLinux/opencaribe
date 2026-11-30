import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TARGETS: Array<[string, string]> = [
  ['google', 'https://news.google.com/rss/search?q=Jamaica&hl=en-US&gl=US&ceid=US:en'],
  ['nyt', 'https://rss.nytimes.com/services/xml/rss/nyt/Americas.xml'],
  ['caribjournal', 'https://caribjournal.com/feed/'],
  ['example', 'https://example.com/'],
];

export async function GET(): Promise<NextResponse> {
  const results: Array<{ name: string; ok: boolean; status?: number; error?: string; ms: number }> = [];
  for (const [name, url] of TARGETS) {
    const started = Date.now();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(9000) });
      await response.arrayBuffer();
      results.push({ name, ok: true, status: response.status, ms: Date.now() - started });
    } catch (error) {
      results.push({ name, ok: false, error: error instanceof Error ? error.message : String(error), ms: Date.now() - started });
    }
  }
  return NextResponse.json({ v: 4, results });
}
