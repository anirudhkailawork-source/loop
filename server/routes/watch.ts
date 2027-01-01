import 'server-only';
import { z } from 'zod';
import { Fail, limit, uuid, videoFor } from '../access';
import { sql } from '../db';
import { body, me, ms, text, type Routes } from '../http';
import { media } from '../media';
import { get, posterPath } from '../storage';
import { authorOf, details, watching } from '../watching';

/** Watching, answering and commenting. Share links and workspace members use the same routes. */
export const watch: Routes = {
  'GET watch/:id': async c => details(await watching(c)),
  'GET watch/:id/media': async c => {
    const visit = await watching(c);
    if (visit.video.status !== 'ready' && !visit.owner) throw new Fail(404, 'Not found');
    return media(c, visit.video);
  },
  'GET watch/:id/download': async c => {
    const visit = await watching(c);
    if (!visit.owner && !visit.link?.allow_download) throw new Fail(403, 'Downloading is turned off');
    return media(c, visit.video, true);
  },
  'GET watch/:id/poster': async c => {
    const visit = await watching(c);
    if (!visit.video.has_poster) throw new Fail(404, 'Not found');
    return new Response((await get(posterPath(visit.video.id, visit.video.asset_id!))) as BodyInit, {
      headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store' },
    });
  },
  'POST watch/:id/progress': async c => {
    const visit = await watching(c);
    const input = await body(c, z.object({ watched: z.string().regex(/^[01]{100}$/) }));
    if (visit.view)
      await sql`update loop.views set watched=(watched::bit(100) | ${input.watched}::text::bit(100))::text,last_seen=now() where id=${visit.view}`;
  },
  'POST watch/:id/answers': async c => {
    const visit = await watching(c);
    if (!visit.view) throw new Fail(400, 'You cannot answer your own question');
    if (visit.video.closed_at) throw new Fail(409, 'This loop is already closed');
    const input = await body(
      c,
      z.object({ ask: z.string(), choice: z.string().max(80).nullable().default(null), body: text(2000, 0).default('') }),
    );
    await limit(`ans:${visit.view}`, 120, 3600);
    const [question] = await sql`select * from loop.asks where id=${uuid(input.ask)} and video_id=${visit.video.id}`;
    if (!question) throw new Fail(404, 'Not found');
    const allowed =
      question.kind === 'approve' ? ['Approved', 'Changes needed'] : question.kind === 'choice' ? (question.options as string[]) : [];
    if (question.kind === 'text' ? !input.body : !allowed.includes(input.choice || ''))
      throw new Fail(400, 'Please choose or write an answer');
    const name = await authorOf(visit);
    await sql`insert into loop.answers(ask_id,view_id,user_id,author,choice,body) values(${question.id},${visit.view},${visit.user?.id ?? null},${name},${question.kind === 'text' ? null : input.choice},${input.body}) on conflict(ask_id,view_id) do update set choice=excluded.choice,body=excluded.body,created_at=now()`;
  },
  'POST watch/:id/comments': async c => {
    const visit = await watching(c);
    if (!visit.comment) throw new Fail(403, 'Comments are turned off for this link');
    await limit(`cmt:${visit.user?.id ?? visit.view}`, 40, 600);
    const input = await body(
      c,
      z.object({
        id: z.uuid().optional(),
        body: text(2000),
        at_ms: ms,
        parent: z.string().nullable().default(null),
        name: text(60).optional(),
      }),
    );
    if (input.name && visit.view && !visit.user) await sql`update loop.views set viewer=${input.name} where id=${visit.view} and viewer=''`; // a guest gives a name once, with the first comment
    if (input.parent) {
      const [comment] =
        await sql`select 1 from loop.comments where id=${uuid(input.parent)} and video_id=${visit.video.id} and parent_id is null`;
      if (!comment) throw new Fail(404, 'Not found');
    }
    const name = await authorOf(visit);
    await sql`insert into loop.comments(id,video_id,parent_id,user_id,author,body,at_ms) values(${input.id ?? crypto.randomUUID()},${visit.video.id},${input.parent},${visit.user?.id ?? null},${name},${input.body},${Math.min(input.at_ms, visit.video.duration_ms)}) on conflict(id) do nothing`;
  },
  'PATCH comments/:comment': async c => {
    const user = await me();
    const [comment] = await sql`select video_id from loop.comments where id=${uuid(c.params.comment)}`;
    if (!comment) throw new Fail(404, 'Not found');
    await videoFor(comment.video_id, user, 'edit');
    const input = await body(c, z.object({ resolved: z.boolean() }));
    await sql`update loop.comments set resolved_at=${input.resolved ? new Date() : null} where id=${c.params.comment}`;
  },
  'DELETE comments/:comment': async c => {
    const user = await me();
    const [comment] = await sql`select video_id,user_id from loop.comments where id=${uuid(c.params.comment)}`;
    if (!comment) throw new Fail(404, 'Not found');
    const video = await videoFor(comment.video_id, user, 'view');
    if (comment.user_id !== user.id && video.owner_id !== user.id) throw new Fail(403, 'You can only delete your own comments');
    await sql`delete from loop.comments where id=${c.params.comment}`;
  },
};
