import 'server-only';
import type { TransactionSql } from 'postgres';
import { Fail, uuid } from './access';
import { sign, token, verify } from './auth';
import { sql } from './db';
import type { Context } from './http';

export const PART = 4 * 1024 * 1024;
export const QUOTA = Number(process.env.QUOTA_MB || 250) * 1024 * 1024;
const UPLOAD_SECONDS = 12 * 3600;

export const uploadKey = (asset: string) => sign('upload', asset, UPLOAD_SECONDS);

/** A new, empty video with its first version and its main link. */
export async function newVideo(o: { workspace: string; owner: string; title: string; request?: string; guest?: string }) {
  return sql.begin(async tx => {
    const [v] =
      await tx`insert into loop.videos(workspace_id,owner_id,title,request_id,guest_name) values(${o.workspace},${o.owner},${o.title},${o.request ?? null},${o.guest ?? null}) returning id`;
    const [a] = await tx`insert into loop.assets(video_id) values(${v.id}) returning id`;
    await tx`update loop.videos set asset_id=${a.id} where id=${v.id}`;
    const [l] = await tx`insert into loop.links(video_id,token,label) values(${v.id},${token()},'Main link') returning token`;
    return { video: v.id as string, asset: a.id as string, key: uploadKey(a.id), link: l.token as string };
  });
}
/** The version this upload key belongs to. */
export async function uploadFor(c: Context, open = true) {
  const id = uuid(c.params.asset);
  if (verify('upload', c.url.searchParams.get('k')) !== id) throw new Fail(401, 'This upload key is not valid');
  const [a] =
    await sql`select a.id,a.status,a.video_id,v.owner_id,v.asset_id from loop.assets a join loop.videos v on v.id=a.video_id where a.id=${id}`;
  if (!a) throw new Fail(404, 'Not found');
  if (open && a.status !== 'open') throw new Fail(409, 'This upload is already finished');
  return a as unknown as { id: string; status: string; video_id: string; owner_id: string; asset_id: string };
}
/** Puts every file of a version in the trash, inside the same transaction that stops using it. */
export async function trashAsset(tx: TransactionSql, asset: string) {
  await tx`insert into loop.trash(path) select 'parts/'||asset_id||'/'||idx from loop.parts where asset_id=${asset} on conflict do nothing`;
  await tx`delete from loop.assets where id=${asset}`;
}
