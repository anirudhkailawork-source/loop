import 'server-only';
import { readRange } from '@/lib/byte-range';
import { Fail, type Video } from './access';
import { sql } from './db';
import type { Context } from './http';
import { get, partPath } from './storage';

/** The most one answer carries. Short answers mean access is checked again every few seconds of video. */
const MAX_ANSWER = 4 * 1024 * 1024;

/** Joins the stored pieces into one file and answers byte ranges, as players ask for them. */
export async function media(c: Context, video: Video, download = false) {
  const parts = await sql<{ idx: number; size: number }[]>`select idx,size from loop.parts where asset_id=${video.asset_id} order by idx`;
  const total = parts.reduce((n, p) => n + p.size, 0);
  if (!total) throw new Fail(404, 'No video yet');
  const range = download ? null : readRange(c.req.headers.get('range'), total, MAX_ANSWER);
  if (range === 'outside') return new Response(null, { status: 416, headers: { 'content-range': `bytes */${total}` } });
  const { from, to } = range ?? { from: 0, to: total - 1 };
  const jobs: { path: string; a: number; b: number }[] = [];
  let at = 0;
  for (const p of parts) {
    const a = Math.max(from, at);
    const b = Math.min(to, at + p.size - 1);
    if (a <= b) jobs.push({ path: partPath(video.asset_id!, p.idx), a: a - at, b: b - at });
    at += p.size;
  }
  let i = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(ctl) {
      const j = jobs[i++];
      if (!j) return ctl.close();
      ctl.enqueue(await get(j.path, j.a, j.b));
    },
  });
  return new Response(stream, {
    status: range ? 206 : 200,
    headers: {
      'content-type': 'video/webm',
      'content-length': String(to - from + 1),
      'accept-ranges': 'bytes',
      'cache-control': 'private, no-store',
      ...(range ? { 'content-range': `bytes ${from}-${to}/${total}` } : {}),
      ...(download
        ? { 'content-disposition': `attachment; filename="${video.title.replace(/[^\w \-]+/g, '').trim() || 'loop'}.webm"` }
        : {}),
    },
  });
}
