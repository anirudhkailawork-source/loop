import 'server-only';
import { z } from 'zod';
import { Fail } from './access';
import { currentUser, sha, type User } from './auth';

export type Context = { req: Request; url: URL; params: Record<string, string> };
/** A handler returns data, a ready response, or nothing when "it worked" says enough. */
export type Handler = (c: Context) => Promise<Response | object | void>;
/** Routes read like the requests they answer: 'POST videos/:id/close'. */
export type Routes = Record<string, Handler>;

export const text = (max: number, min = 1) => z.string().trim().min(min).max(max);
export const ms = z.number().int().min(0).max(86_400_000);
export async function body<T extends z.ZodType>(c: Context, shape: T): Promise<z.infer<T>> {
  const r = shape.safeParse(await c.req.json().catch(() => null));
  if (!r.success) {
    const i = r.error.issues[0];
    throw new Fail(400, `${i.path.join('.') || 'request'}: ${i.message}`);
  }
  return r.data;
}
export async function raw(c: Context, max: number) {
  if (Number(c.req.headers.get('content-length') || 0) > max) throw new Fail(413, 'Too large');
  const b = new Uint8Array(await c.req.arrayBuffer());
  if (!b.length || b.length > max) throw new Fail(413, 'Too large or empty');
  return b;
}
/** The signed-in person, or a clear refusal. */
export const me = async (): Promise<User> => {
  const u = await currentUser();
  if (!u) throw new Fail(401, 'Please sign in');
  return u;
};
/** A visitor's address, only ever kept as a keyed hash. */
export const ip = (c: Context) =>
  sha(
    `${process.env.APP_SECRET}|${c.req.headers.get('x-real-ip') || c.req.headers.get('x-forwarded-for')?.split(',')[0] || 'local'}`,
  ).slice(0, 24);
