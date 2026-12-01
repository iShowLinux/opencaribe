import { createSession, createUser, setUserRole, verifyUser } from '@/lib/store';
import { isAdminEmail } from '@/lib/admin';

export type AuthResult =
  | { ok: true; token: string; userId: string }
  | { ok: false; reason: 'invalid' | 'taken' | 'banned' };

export function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function validCredentials(name: string, email: string, password: string, requireName: boolean): boolean {
  if (requireName && (name.length < 2 || name.length > 80)) return false;
  if (!validEmail(email)) return false;
  if (password.length < 10 || password.length > 200) return false;
  return true;
}

/** Shared credential registration so the server action and the HTML fallback route agree. */
export async function registerCredential(input: { name: string; email: string; password: string }): Promise<AuthResult> {
  const name = input.name.trim();
  const email = input.email.trim();
  const password = input.password;
  if (!validCredentials(name, email, password, true)) return { ok: false, reason: 'invalid' };
  try {
    const user = await createUser({ name, email, password });
    if (isAdminEmail(email)) await setUserRole(user.id, 'admin');
    const session = await createSession(user.id);
    return { ok: true, token: session.token, userId: user.id };
  } catch (error) {
    return { ok: false, reason: error instanceof Error && error.message === 'EMAIL_TAKEN' ? 'taken' : 'invalid' };
  }
}

/** Shared credential login; banned accounts and admin promotion handled here. */
export async function loginCredential(input: { email: string; password: string }): Promise<AuthResult> {
  const email = input.email.trim();
  if (!validEmail(email) || input.password.length === 0) return { ok: false, reason: 'invalid' };
  const user = await verifyUser(email, input.password);
  if (!user) return { ok: false, reason: 'invalid' };
  if (user.banned) return { ok: false, reason: 'banned' };
  if (isAdminEmail(email) && user.role !== 'admin') await setUserRole(user.id, 'admin');
  const session = await createSession(user.id);
  return { ok: true, token: session.token, userId: user.id };
}
