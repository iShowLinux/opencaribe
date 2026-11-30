import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const url = 'https://rss.nytimes.com/services/xml/rss/nyt/Americas.xml';
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    const xml = await response.text();
    const blocks = xml.split('<item>').slice(1).map((part) => part.split('</item>')[0]);
    const first = blocks[0] ?? '';
    const title = (first.split('<title>')[1] ?? '').split('</title>')[0] ?? '';
    return NextResponse.json({ v: 7, status: response.status, len: xml.length, items: blocks.length, title });
  } catch (error) {
    return NextResponse.json({ v: 7, error: error instanceof Error ? error.message : String(error) });
  }
}
