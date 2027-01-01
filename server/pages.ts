import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { currentUser } from './auth';
import { Fail } from './access';
import { awake } from './db';
export async function signedIn(next: string) {
  await awake();
  const u = await currentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}
export async function orMissing<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof Fail) notFound();
    throw e;
  }
}
/** Dates become text, exactly as the API sends them, so pages and later refreshes always match. */
export const plain = <T>(x: unknown) => JSON.parse(JSON.stringify(x)) as T;
