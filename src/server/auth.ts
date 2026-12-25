// One password, set as ADMIN_PASSWORD. The browser gets a signed cookie, never the password.
import 'server-only';
import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { connection } from 'next/server';

const COOKIE = 'dashboard';
const DAYS = 14;
export const SHORTEST = 12;

const password = process.env.ADMIN_PASSWORD ?? '';
export const passwordState = !password ? 'missing' : password.length < SHORTEST ? 'short' : 'ready';

let key: Buffer | undefined;
/** Slow on purpose, so that a stolen cookie does not help to guess the password. */
const secret = () => (key ??= scryptSync(password, 'portfolio-dashboard', 32));
const sign = (text: string) => createHmac('sha256', secret()).update(text).digest();
const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

export async function isSignedIn() {
  await connection();
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value || passwordState !== 'ready') return false;
  const [until, signature = ''] = value.split('.');
  return Number(until) > Date.now() && same(Buffer.from(signature, 'base64url'), sign(until));
}

/** Every dashboard action starts with this. */
export async function requireSignIn() {
  if (!(await isSignedIn())) throw new Error('Sign in again.');
}

// a few tries, then a pause. Kept in memory, so it counts per server
const TRIES = 6;
const PAUSE = 15 * 60_000;
const failed = new Map<string, { count: number; since: number }>();

export async function signInWith(given: string): Promise<string> {
  if (passwordState !== 'ready') return 'The dashboard has no password yet.';
  const from = (await headers()).get('x-forwarded-for')?.split(',')[0].trim() ?? 'here';
  const now = Date.now();
  for (const [who, f] of failed) if (now - f.since > PAUSE) failed.delete(who);
  const before = failed.get(from) ?? { count: 0, since: now };
  if (before.count >= TRIES) return 'Too many tries. Wait 15 minutes and try again.';
  if (!same(sign(given), sign(password))) {
    failed.set(from, { count: before.count + 1, since: now });
    await new Promise((done) => setTimeout(done, 700));
    return 'That is not the password.';
  }
  failed.delete(from);
  const until = String(now + DAYS * 86_400_000);
  (await cookies()).set(COOKIE, `${until}.${sign(until).toString('base64url')}`, {
    httpOnly: true,
    secure: (await headers()).get('x-forwarded-proto') === 'https',
    sameSite: 'strict',
    path: '/admin',
    maxAge: DAYS * 86_400,
  });
  return '';
}

export const forget = async () => (await cookies()).delete({ name: COOKIE, path: '/admin' });
