import 'server-only';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { local, sql } from './db';
const BUCKET = 'videos';
const ROOT = join(process.cwd(), '.data/files');
const url = (p: string) => `${process.env.SUPABASE_URL}/storage/v1/object/${BUCKET}/${p}`;
const auth = () => ({ authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}`, apikey: process.env.SUPABASE_SERVICE_KEY! });
export const partPath = (asset: string, i: number) => `parts/${asset}/${i}`;
export const posterPath = (video: string, asset: string) => `posters/${video}-${asset}`;

/** A sleeping server can wake up holding a dead line to storage. Notice it soon and try once more on a new one; both reads and writes are safe to repeat. */
async function steady(address: string, init: RequestInit) {
  try {
    return await fetch(address, { ...init, signal: AbortSignal.timeout(8_000) });
  } catch {
    return fetch(address, { ...init, signal: AbortSignal.timeout(20_000) });
  }
}

export async function put(path: string, body: Uint8Array, type: string) {
  if (local) {
    const f = join(ROOT, path);
    await mkdir(dirname(f), { recursive: true });
    return writeFile(f, body);
  }
  const r = await steady(url(path), {
    method: 'POST',
    headers: { ...auth(), 'content-type': type, 'x-upsert': 'true', 'cache-control': 'no-store' },
    body: body as BodyInit,
  });
  if (!r.ok) throw new Error(`storage write failed: ${r.status}`);
}
export async function get(path: string, from?: number, to?: number): Promise<Uint8Array> {
  if (local) {
    const b = await readFile(join(ROOT, path));
    return from === undefined ? b : b.subarray(from, to! + 1);
  }
  const r = await steady(url(path), {
    headers: { ...auth(), ...(from === undefined ? {} : { range: `bytes=${from}-${to}` }) },
    cache: 'no-store',
  });
  if (!r.ok) throw new Error(`storage read failed: ${r.status}`);
  const b = new Uint8Array(await r.arrayBuffer());
  return from !== undefined && r.status === 200 ? b.subarray(from, to! + 1) : b; // storage ignored the range
}
async function drop(paths: string[]) {
  if (local) {
    await Promise.all(paths.map(p => rm(join(ROOT, p), { force: true })));
    return;
  }
  const r = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${BUCKET}`, {
    method: 'DELETE',
    headers: { ...auth(), 'content-type': 'application/json' },
    body: JSON.stringify({ prefixes: paths }),
  });
  if (!r.ok) throw new Error(`storage delete failed: ${r.status}`);
}
/** A path leaves the trash table only once its file is really gone, so a failed delete is retried next time. */
export async function emptyTrash() {
  const rows = await sql`select path from loop.trash order by created_at limit 500`;
  if (!rows.length) return;
  const paths = rows.map(r => r.path as string);
  await drop(paths);
  await sql`delete from loop.trash where path in ${sql(paths)}`;
}
