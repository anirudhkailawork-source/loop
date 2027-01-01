import 'server-only';
import { createHash, createHmac, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { local, sql } from './db';
const scrypt = (p: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) =>
    _scrypt(p.normalize('NFKC'), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 << 20 }, (e, k) => (e ? no(e) : ok(k))),
  );
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
export const token = (n = 18) => randomBytes(n).toString('base64url');
export async function hashPassword(p: string) {
  const s = randomBytes(16);
  return `${s.toString('base64url')}.${(await scrypt(p, s)).toString('base64url')}`;
}
const DUMMY = `${'A'.repeat(22)}.${'A'.repeat(43)}`;
/** Always does the full work, so a missing account takes as long as a wrong password. */
export async function checkPassword(p: string, stored: string | null | undefined) {
  const [s, h] = (stored || DUMMY).split('.');
  const k = await scrypt(p, Buffer.from(s, 'base64url'));
  return timingSafeEqual(k, Buffer.from(h, 'base64url')) && !!stored;
}
function secret() {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 32) throw new Error('APP_SECRET must be at least 32 characters');
  return s;
}
/** Signed, expiring keys for uploading and watching. The purpose is part of the signature, so one kind can't be used as another. */
export function sign(purpose: string, id: string, seconds: number) {
  const body = `${id}.${Math.floor(Date.now() / 1000) + seconds}`;
  return `${body}.${createHmac('sha256', secret()).update(`${purpose}|${body}`).digest('base64url')}`;
}
export function verify(purpose: string, key: string | null): string | null {
  const [id, exp, mac] = (key || '').split('.');
  if (!id || !exp || !mac) return null;
  const want = createHmac('sha256', secret()).update(`${purpose}|${id}.${exp}`).digest();
  const got = Buffer.from(mac, 'base64url');
  return got.length === want.length && timingSafeEqual(got, want) && Number(exp) > Date.now() / 1000 ? id : null;
}
export type User = { id: string; name: string; email: string };
const COOKIE = local ? 'loop' : '__Host-loop';
const DAYS = 30;
export async function startSession(userId: string) {
  const t = token(32);
  await sql`insert into loop.sessions(id,user_id,expires_at) values(${sha(t)},${userId},now()+make_interval(days=>${DAYS}))`;
  (await cookies()).set(COOKIE, t, { httpOnly: true, sameSite: 'lax', secure: !local, path: '/', maxAge: DAYS * 86400 });
}
export async function endSession() {
  const c = await cookies();
  const t = c.get(COOKIE)?.value;
  if (t) await sql`delete from loop.sessions where id=${sha(t)}`;
  c.set(COOKIE, '', { httpOnly: true, sameSite: 'lax', secure: !local, path: '/', maxAge: 0 });
}
export const currentUser = cache(async (): Promise<User | null> => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [u] = await sql<
    User[]
  >`select u.id,u.name,u.email from loop.sessions s join loop.users u on u.id=s.user_id where s.id=${sha(t)} and s.expires_at>now()`;
  return u ?? null;
});
