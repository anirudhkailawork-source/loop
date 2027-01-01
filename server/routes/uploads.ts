import 'server-only';
import type { TransactionSql } from 'postgres';
import { z } from 'zod';
import { Fail, limit, roleIn, videoFor, type Video } from '../access';
import { keepInside, withoutSilenced } from '@/lib/cut';
import { sql } from '../db';
import { body, me, ms, raw, text, type Routes } from '../http';
import { QUESTION } from '../shapes';
import { emptyTrash, partPath, posterPath, put } from '../storage';
import { newVideo, PART, QUOTA, trashAsset, uploadFor, uploadKey } from '../uploads';

const LINE = z.object({ at: ms, end: ms, text: z.string().max(600) });

const SPAN = z.object({ start: ms, end: ms });
/** What the browser says about a recording once its last piece is sent. */
const FINISHED = z.object({
  size: z.number().int().positive(),
  duration_ms: ms,
  width: z.number().int().min(2).max(8192),
  height: z.number().int().min(2).max(8192),
  poster: z.boolean().default(false),
  chapters: z
    .array(z.object({ at_ms: ms, title: text(120) }))
    .max(200)
    .optional(),
  asks: z.array(QUESTION).max(30).optional(),
  transcript: z.array(LINE).max(5000).optional(),
  quiet: z
    .array(z.object({ at: ms, end: ms }))
    .max(1000)
    .optional(),
  fresh: z.boolean().default(false),
  trim: SPAN.optional(),
  mutes: z.array(SPAN).max(50).optional(),
});

const pieceNumber = (s: string) => {
  if (!/^\d{1,5}$/.test(s)) throw new Fail(404, 'Not found');
  return Number(s);
};

/** An edit or a new take: the old version is deleted for good, along with anything the edit removed. Links and discussion stay. */
async function replaceVersion(tx: TransactionSql, video: Video, asset: string, input: z.infer<typeof FINISHED>) {
  const kept = input.trim ?? { start: 0, end: video.duration_ms };
  const transcript = input.fresh ? [] : keepInside(withoutSilenced(video.transcript, input.mutes ?? []), kept);
  const quiet = input.fresh ? [] : keepInside(video.quiet, kept);
  await tx`update loop.videos set transcript=${tx.json(transcript)},quiet=${tx.json(quiet)},version=version+${input.fresh ? 1 : 0} where id=${video.id}`;
  if (input.fresh) {
    await tx`delete from loop.chapters where video_id=${video.id}`;
    await tx`update loop.comments set resolved_at=coalesce(resolved_at,now()) where video_id=${video.id}`;
  }
  await tx`delete from loop.chapters where video_id=${video.id} and (at_ms<${kept.start} or at_ms>${kept.end})`;
  await tx`update loop.chapters set at_ms=at_ms-${kept.start} where video_id=${video.id}`;
  await tx`update loop.asks set at_ms=greatest(0,least(at_ms,${kept.end})-${kept.start}) where video_id=${video.id}`;
  await tx`update loop.comments set at_ms=greatest(0,least(at_ms,${kept.end})-${kept.start}) where video_id=${video.id}`;
  if (video.has_poster && video.asset_id)
    await tx`insert into loop.trash(path) values(${posterPath(video.id, video.asset_id)}) on conflict do nothing`;
  await tx`update loop.videos set asset_id=${asset} where id=${video.id}`;
  if (video.asset_id) await trashAsset(tx, video.asset_id);
}

/** Recording: a video arrives in pieces, and a finished upload replaces the version before it. */
export const uploads: Routes = {
  'POST videos': async c => {
    const user = await me();
    const input = await body(c, z.object({ workspace: z.string(), title: text(160) }));
    await roleIn(input.workspace, user);
    await limit(`new:${user.id}`, 60, 3600);
    return newVideo({ workspace: input.workspace, owner: user.id, title: input.title });
  },
  'PUT assets/:asset/parts/:index': async c => {
    const upload = await uploadFor(c);
    const index = pieceNumber(c.params.index);
    const bytes = await raw(c, PART);
    if (index === 0 && !(bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3))
      throw new Fail(415, 'This is not a Loop recording');
    const [stored] = await sql`select count(*)::int n from loop.parts where asset_id=${upload.id}`;
    if (index > stored.n) throw new Fail(409, 'A piece is missing before this one');
    const [used] =
      await sql`select coalesce(sum(p.size),0)::bigint n from loop.parts p join loop.assets s on s.id=p.asset_id join loop.videos v on v.id=s.video_id where v.owner_id=${upload.owner_id}`;
    if (Number(used.n) + bytes.length > QUOTA) throw new Fail(507, 'Your storage is full. Delete some videos and try again.');
    await put(partPath(upload.id, index), bytes, 'video/webm');
    await sql`insert into loop.parts values(${upload.id},${index},${bytes.length}) on conflict(asset_id,idx) do update set size=excluded.size`;
    await sql`update loop.assets set last_part_at=now() where id=${upload.id}`;
  },
  'PUT assets/:asset/poster': async c => {
    const upload = await uploadFor(c);
    const bytes = await raw(c, 600_000);
    if (!(bytes[0] === 0xff && bytes[1] === 0xd8)) throw new Fail(415, 'The preview must be a JPEG');
    await put(posterPath(upload.video_id, upload.id), bytes, 'image/jpeg');
  },
  'POST assets/:asset/finish': async c => {
    const upload = await uploadFor(c, false);
    if (upload.status === 'done') return; // a repeat of a request whose reply got lost
    const input = await body(c, FINISHED);
    await sql.begin(async tx => {
      const [lock] = await tx`select status from loop.assets where id=${upload.id} for update`;
      if (!lock) throw new Fail(404, 'Not found');
      if (lock.status !== 'open') return;
      const [received] = await tx`select coalesce(sum(size),0)::bigint n from loop.parts where asset_id=${upload.id}`;
      if (Number(received.n) !== input.size) throw new Fail(409, 'The upload is not complete yet');
      const [video] = await tx<Video[]>`select * from loop.videos where id=${upload.video_id} for update`;
      await tx`update loop.assets set status='done' where id=${upload.id}`;
      if (video.asset_id !== upload.id) await replaceVersion(tx, video, upload.id, input);
      for (const x of input.chapters || [])
        await tx`insert into loop.chapters(video_id,at_ms,title) values(${video.id},${x.at_ms},${x.title})`;
      for (const x of input.asks || [])
        await tx`insert into loop.asks(video_id,at_ms,kind,prompt,options) values(${video.id},${x.at_ms},${x.kind},${x.prompt},${tx.json(x.options)})`;
      if (input.transcript) await tx`update loop.videos set transcript=${tx.json(input.transcript)} where id=${video.id}`;
      if (input.quiet) await tx`update loop.videos set quiet=${tx.json(input.quiet)} where id=${video.id}`;
      await tx`update loop.videos set status='ready',duration_ms=${input.duration_ms},width=${input.width},height=${input.height},has_poster=${input.poster},updated_at=now() where id=${video.id}`;
    });
    await emptyTrash().catch(e => console.error('trash', e));
  },
  'POST videos/:id/edit': async c => {
    const user = await me();
    const video = await videoFor(c.params.id, user, 'edit');
    await limit(`edit:${user.id}`, 40, 3600);
    const id = await sql.begin(async tx => {
      for (const unfinished of await tx`select id from loop.assets where video_id=${video.id} and status='open' and id<>${video.asset_id}`)
        await trashAsset(tx, unfinished.id);
      const [upload] = await tx`insert into loop.assets(video_id) values(${video.id}) returning id`;
      return upload.id as string;
    });
    return { asset: id, key: uploadKey(id) };
  },
};
