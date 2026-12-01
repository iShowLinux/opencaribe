import { NextResponse } from 'next/server';
import { loginCredential } from '@/lib/auth-service';
import { SESSION_COOKIE } from '@/lib/store';

export const runtime = 'nodejs';

/** HTML fallback for sign-in; mirrors the register route. */
export async function POST(request: Request): Promise<NextResponse> {
  const form = await request.formData();
  const result = await loginCredential({
    email: String(form.get('email') ?? ''),
    password: String(form.get('password') ?? ''),
  });

  if (!result.ok) {
    return NextResponse.redirect(new URL(`/login?error=${result.reason}`, request.url), 303);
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
