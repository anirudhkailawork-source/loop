import 'server-only';
import { z } from 'zod';
import { Fail, limit, linkByToken, linkProblem, uuid, videoFor, type Link, type Video } from '../access';
import { checkPassword, currentUser, hashPassword, sign, token } from '../auth';
import { sql } from '../db';
import { body, ip, me, text, type Routes } from '../http';

/** What the owner sees of a link. The password itself is never sent back. */
const publicLink = (link: Link) => ({
  id: link.id,
  token: link.token,
  label: link.label,
  locked: !!link.password,
  expires_at: link.expires_at,
  max_views: link.max_views,
  ask_name: link.ask_name,
  allow_comments: link.allow_comments,
  allow_download: link.allow_download,
  revoked_at: link.revoked_at,
  created_at: link.created_at,
});
const LINK = z
  .object({
    label: text(60),
    password: z.string().min(6).max(100).nullable(),
    expires_at: z.iso.datetime().nullable(),
    max_views: z.number().int().min(1).max(100000).nullable(),
    ask_name: z.boolean(),
    allow_comments: z.boolean(),
    allow_download: z.boolean(),
    revoked: z.boolean(),
  })
  .partial();
/** Share links: making them, their rules, opening them, and who watched. */
export const links: Routes = {
  'POST videos/:id/links': async c => {
    const user = await me();
    const video = await videoFor(c.params.id, user, 'edit');
    const input = await body(c, LINK.extend({ label: text(60) }));
    await limit(`link:${user.id}`, 200, 86400);
    const hash = input.password ? await hashPassword(input.password) : null;
    const [link] = await sql<
      Link[]
    >`insert into loop.links(video_id,token,label,password,expires_at,max_views,ask_name,allow_comments,allow_download) values(${video.id},${token()},${input.label},${hash},${input.expires_at ?? null},${input.max_views ?? null},${input.ask_name ?? false},${input.allow_comments ?? true},${input.allow_download ?? false}) returning *`;
    return publicLink(link);
  },
  'PATCH links/:link': async c => {
    const user = await me();
    const [link] = await sql<Link[]>`select * from loop.links where id=${uuid(c.params.link)}`;
    if (!link) throw new Fail(404, 'Not found');
    await videoFor(link.video_id, user, 'edit');
    const { password, revoked, ...rest } = await body(c, LINK);
    const set: Record<string, unknown> = { ...rest };
    if (password !== undefined) set.password = password ? await hashPassword(password) : null;
    if (revoked !== undefined) set.revoked_at = revoked ? new Date() : null;
    if (Object.keys(set).length) await sql`update loop.links set ${sql(set as Record<string, string>)} where id=${link.id}`;
    if (password) await sql`update loop.views set link_id=null where link_id=${link.id}`; // a new password ends sessions opened with the old one
  },
  'GET videos/:id/insights': async c => {
    const user = await me();
    const video = await videoFor(c.params.id, user, 'edit');
    const links = await sql<Link[]>`select * from loop.links where video_id=${video.id} order by created_at`;
    const views =
      await sql`select w.id,w.viewer,w.watched,w.created_at,w.last_seen,l.label from loop.views w left join loop.links l on l.id=w.link_id where w.video_id=${video.id} order by w.created_at desc limit 300`;
    const counts = await sql`select link_id,count(*)::int n from loop.views where video_id=${video.id} group by 1`;
    return {
      links: links.map(link => ({ ...publicLink(link), views: counts.find(x => x.link_id === link.id)?.n ?? 0 })),
      views: views.map(w => ({ ...w, percent: (w.watched as string).split('1').length - 1 })),
      curve: Array.from({ length: 100 }, (_, i) => views.filter(w => w.watched[i] === '1').length),
    };
  },
  'POST s/:token/open': async c => {
    const input = await body(c, z.object({ password: z.string().max(100).optional(), name: text(60, 0).optional() }));
    await limit(`open:${ip(c)}`, 120, 600);
    const link = await linkByToken(c.params.token);
    const problem = linkProblem(link);
    if (!link || problem) throw new Fail(410, problem!);
    if (link.password) {
      if (!input.password) return { need: 'password', ask_name: link.ask_name };
      await limit(`unlock:${link.id}:${ip(c)}`, 8, 900);
      if (!(await checkPassword(input.password, link.password))) throw new Fail(401, 'That password is not right');
    }
    const user = await currentUser();
    if (link.ask_name && !input.name && !user) return { need: 'name', ask_name: true };
    const [video] = await sql<Video[]>`select * from loop.videos where id=${link.video_id}`;
    if (video.status !== 'ready') return { need: 'wait' };
    const view = await sql.begin(async tx => {
      // locking the link makes a view limit exact, even if many people open it at once
      const [locked] = await tx<Link[]>`select * from loop.links where id=${link.id} for update`;
      if (locked.max_views) {
        const [opened] = await tx`select count(*)::int n from loop.views where link_id=${link.id}`;
        if (opened.n >= locked.max_views) throw new Fail(410, 'This link has reached its view limit.');
      }
      const [w] =
        await tx`insert into loop.views(video_id,link_id,user_id,viewer) values(${video.id},${link.id},${user?.id ?? null},${input.name || user?.name || ''}) returning id`;
      return w.id as string;
    });
    return { video: video.id, key: sign('view', view, 6 * 3600) };
  },
  'POST videos/:id/open': async c => {
    const user = await me();
    const video = await videoFor(c.params.id, user, 'view');
    if (video.owner_id === user.id) return { view: null };
    const [w] = await sql`insert into loop.views(video_id,user_id,viewer) values(${video.id},${user.id},${user.name}) returning id`;
    return { view: w.id };
  },
};
