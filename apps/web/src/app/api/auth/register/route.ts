import { NextResponse } from 'next/server';
import { registerCredential } from '@/lib/auth-service';
import { SESSION_COOKIE } from '@/lib/store';

export const runtime = 'nodejs';

/**
 * HTML fallback for registration. The client normally submits through the
 * server action; this keeps sign-up working when the JS bundle is stale or
 * unavailable (a native form POST would otherwise 400).
 */
export async function POST(request: Request): Promise<NextResponse> {
  const form = await request.formData();
  const result = await registerCredential({
    name: String(form.get('name') ?? ''),
    email: String(form.get('email') ?? ''),
    password: String(form.get('password') ?? ''),
  });

  if (!result.ok) {
    return NextResponse.redirect(new URL(`/register?error=${result.reason}`, request.url), 303);
  }

  const response = NextResponse.redirect(new URL('/', request.url), 303);
  response.cookies.set(SESSION_COOKIE, result.token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 60 * 60,
  });
  return response;
}
