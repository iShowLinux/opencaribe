import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@opencaribe/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ ok: true, database: isDatabaseConfigured(), time: new Date().toISOString() });
}
