import 'server-only';
import { z } from 'zod';
import { Fail, uuid, videoFor } from '../access';
import { sql } from '../db';
import { body, me, text, type Routes } from '../http';
import { QUESTION } from '../shapes';
import { emptyTrash, posterPath } from '../storage';
import { trashAsset } from '../uploads';

const folderOk = async (f: string | null | undefined, workspace: string) => {
  if (f) {
    const [r] = await sql`select 1 from loop.folders where id=${uuid(f)} and workspace_id=${workspace}`;
    if (!r) throw new Fail(404, 'Folder not found');
  }
};

/** What only the owner of a video can do to it. */
export const videos: Routes = {
  'PATCH videos/:id': async c => {
    const user = await me();
    const video = await videoFor(c.params.id, user, 'edit');
    const input = await body(
      c,
      z
        .object({
          title: text(160),
          description: text(4000, 0),
          visibility: z.enum(['private', 'workspace']),
          folder_id: z.string().nullable(),
          wanted: z.number().int().min(1).max(1000),
        })
        .partial(),
    );
    await folderOk(input.folder_id, video.workspace_id);
    if (Object.keys(input).length)
      await sql`update loop.videos set ${sql(input as Record<string, string>)},updated_at=now() where id=${video.id}`;
  },
  'DELETE videos/:id': async c => {
    const user = await me();
    const video = await videoFor(c.params.id, user, 'edit');
    await sql.begin(async tx => {
      for (const asset of await tx`select id from loop.assets where video_id=${video.id}`) {
        await tx`insert into loop.trash(path) values(${posterPath(video.id, asset.id)}) on conflict do nothing`;
        await trashAsset(tx, asset.id);
      }
      await tx`delete from loop.videos where id=${video.id}`;
    });
    await emptyTrash().catch(e => console.error('trash', e));
  },
  'POST videos/:id/close': async c => {
    const user = await me();
    const video = await videoFor(c.params.id, user, 'edit');
    const input = await body(c, z.object({ outcome: text(1000).nullable() }));
    await sql`update loop.videos set outcome=${input.outcome},closed_at=${input.outcome ? new Date() : null} where id=${video.id}`;
  },
  'POST videos/:id/asks': async c => {
    const user = await me();
    const video = await videoFor(c.params.id, user, 'edit');
    const input = await body(c, QUESTION);
    const [asset] =
      await sql`insert into loop.asks(video_id,at_ms,kind,prompt,options) values(${video.id},${Math.min(input.at_ms, video.duration_ms)},${input.kind},${input.prompt},${sql.json(input.options)}) returning id`;
    return asset;
  },
  'DELETE videos/:id/asks/:ask': async c => {
    const user = await me();
    const video = await videoFor(c.params.id, user, 'edit');
    await sql`delete from loop.asks where id=${uuid(c.params.ask)} and video_id=${video.id}`;
  },
};
