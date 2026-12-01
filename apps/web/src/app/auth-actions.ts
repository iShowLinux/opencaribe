'use server';

import { cookies } from 'next/headers';
import { isValidLocale } from '@opencaribe/localization';
import { destroySession, SESSION_COOKIE } from '@/lib/store';
import { loginCredential, registerCredential } from '@/lib/auth-service';

export interface AuthState {
  status: 'idle' | 'error' | 'success';
  message?: string;
}

async function locale(): Promise<'en' | 'es'> {
  const store = await cookies();
  const raw = store.get('NEXT_LOCALE')?.value ?? 'en';
  return isValidLocale(raw) ? raw : 'en';
}

async function startSession(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 60 * 60,
  });
}

function messageFor(lang: 'en' | 'es', reason: 'invalid' | 'taken' | 'banned'): string {
  if (lang === 'es') {
    if (reason === 'taken') return 'Ese correo ya está registrado. Prueba iniciar sesión.';
    if (reason === 'banned') return 'Esta cuenta está suspendida.';
    return 'Revisa los datos del formulario.';
  }
  if (reason === 'taken') return 'That email is already registered. Try signing in instead.';
  if (reason === 'banned') return 'This account is suspended.';
  return 'Please check the form fields.';
}

export async function registerAction(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const lang = await locale();
  const result = await registerCredential({
    name: String(formData.get('name') ?? ''),
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  });
  if (!result.ok) return { status: 'error', message: messageFor(lang, result.reason) };
  await startSession(result.token);
  return { status: 'success' };
}

export async function loginAction(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const lang = await locale();
  const result = await loginCredential({
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  });
  if (!result.ok) return { status: 'error', message: messageFor(lang, result.reason) };
  await startSession(result.token);
  return { status: 'success' };
}

export async function forgotAction(): Promise<AuthState> {
  const lang = await locale();
  return {
    status: 'success',
    message:
      lang === 'es'
        ? 'Si la cuenta existe, se enviará un enlace de recuperación (disponible cuando el correo esté configurado).'
        : 'If the account exists, a reset link will be sent (once email delivery is configured).',
  };
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  await destroySession(store.get(SESSION_COOKIE)?.value);
  store.delete(SESSION_COOKIE);
}
