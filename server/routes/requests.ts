import 'server-only';
import { z } from 'zod';
import { Fail, limit, roleIn, uuid } from '../access';
import { token } from '../auth';
import { local, sql } from '../db';
import { body, ip, me, text, type Routes } from '../http';
import { newVideo } from '../uploads';

/** Asking someone for a video, and the video they record without an account. */
export const requests: Routes = {
  'POST workspaces/:workspace/requests': async c => {
    const user = await me();
    await roleIn(c.params.workspace, user);
    await limit(`req:${user.id}`, 50, 86400);
    const input = await body(
      c,
      z.object({ title: text(120), message: text(1000, 0).default(''), days: z.number().int().min(1).max(90).default(14) }),
    );
    const [request] =
      await sql`insert into loop.requests(token,workspace_id,owner_id,title,message,expires_at) values(${token()},${c.params.workspace},${user.id},${input.title},${input.message},now()+make_interval(days=>${input.days})) returning id,token`;
    return request;
  },
  'POST requests/:request/close': async c => {
    const user = await me();
    const request = await sql`update loop.requests set closed_at=now() where id=${uuid(c.params.request)} and owner_id=${user.id}`;
    if (!request.count) throw new Fail(404, 'Not found');
  },
  'POST r/:token/videos': async c => {
    await limit(`guest:${ip(c)}`, local ? 1000 : 10, 3600);
    const input = await body(c, z.object({ name: text(60) }));
    const [request] =
      await sql`select r.* from loop.requests r join loop.members m on m.workspace_id=r.workspace_id and m.user_id=r.owner_id where r.token=${c.params.token} and r.closed_at is null and r.expires_at>now()`;
    if (!request) throw new Fail(410, 'This request is closed');
    const { video, asset, key } = await newVideo({
      workspace: request.workspace_id,
      owner: request.owner_id,
      title: `${request.title} (${input.name})`.slice(0, 160),
      request: request.id,
      guest: input.name,
    });
    return { video, asset, key };
  },
};
