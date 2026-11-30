import { NextResponse } from 'next/server';
import { refreshHeadlines } from '@/lib/headlines';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  try {
    const count = await refreshHeadlines();
    return NextResponse.json({ ok: true, count });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : String(error), stack: error instanceof Error ? error.stack : '' });
  }
}
