import 'server-only';
import { Fail, uuid, videoFor, viewSession, type Link, type Video } from './access';
import { currentUser, verify, type User } from './auth';
import { sql } from './db';
import { me, type Context } from './http';

/** Who is watching: someone with a share link (signed key) or a signed-in person who may see the video. */
export type Watch = { video: Video; view: string | null; user: User | null; link: Link | null; owner: boolean; comment: boolean };
export async function watching(c: Context): Promise<Watch> {
  const id = uuid(c.params.id);
  const key = c.url.searchParams.get('k');
  if (key) {
    const v = verify('view', key);
    if (!v) throw new Fail(401, 'This viewing session has ended. Open the link again.');
    const s = await viewSession(v);
    if (s.video.id !== id || s.video.status !== 'ready') throw new Fail(404, 'Not found');
    return { video: s.video, view: s.view, link: s.link, user: await currentUser(), owner: false, comment: s.link.allow_comments };
  }
  const user = await me();
  const video = await videoFor(id, user, 'view');
  const owner = video.owner_id === user.id;
  let view: string | null = null;
  const vid = c.url.searchParams.get('view');
  if (vid) {
    const [w] = await sql`select id from loop.views where id=${uuid(vid)} and video_id=${id} and user_id=${user.id} and link_id is null`;
    view = w?.id ?? null;
  }
  return { video, view, user, link: null, owner, comment: true };
}
/** The name shown next to what this visitor writes. */
export async function authorOf(w: Watch) {
  if (w.user && !w.link) return w.user.name;
  const [v] = await sql`select viewer from loop.views where id=${w.view}`;
  return (v?.viewer as string) || w.user?.name || 'Guest';
}

/** Everything the watch page shows. A viewer gets only their own answers and no private fields. */
export async function details(w: Watch) {
  const id = w.video.id;
  const mine = w.view;
  const asks = await sql`select id,at_ms,kind,prompt,options from loop.asks where video_id=${id} order by at_ms`;
  const answers = w.owner
    ? await sql`select a.ask_id,coalesce(nullif(s.viewer,''),case when a.author='Guest' and l.label<>'Main link' then l.label end,a.author) as author,a.choice,a.body,a.created_at,dense_rank() over(order by coalesce(a.user_id,a.view_id))::int as person from loop.answers a join loop.asks q on q.id=a.ask_id join loop.views s on s.id=a.view_id left join loop.links l on l.id=s.link_id where q.video_id=${id} order by a.created_at`
    : await sql`select ask_id,author,choice,body,created_at from loop.answers where view_id=${mine} or (${w.link ? null : (w.user?.id ?? null)}::uuid is not null and user_id=${w.user?.id ?? null} and ask_id in (select id from loop.asks where video_id=${id}))`;
  const comments =
    w.comment || w.owner
      ? await sql`select id,parent_id,author,body,at_ms,resolved_at,created_at,(user_id is not null and user_id=${w.user?.id ?? null}) as mine from loop.comments where video_id=${id} order by created_at`
      : [];
  const chapters = await sql`select id,at_ms,title from loop.chapters where video_id=${id} order by at_ms`;
  const v = w.video;
  const [person] =
    await sql`select u.name as sender, (select viewer from loop.views where id=${mine}) as viewer from loop.users u where u.id=${v.owner_id}`;
  return {
    sender: v.guest_name || person?.sender || 'Someone',
    named: !!w.user || !!person?.viewer,
    video: {
      id,
      title: v.title,
      description: v.description,
      status: v.status,
      duration_ms: v.duration_ms,
      width: v.width,
      height: v.height,
      has_poster: v.has_poster,
      transcript: v.transcript,
      quiet: v.quiet,
      version: v.version,
      wanted: v.wanted,
      outcome: v.outcome,
      closed_at: v.closed_at,
      created_at: v.created_at,
      updated_at: v.updated_at,
      guest_name: v.guest_name,
      ...(w.owner ? { visibility: v.visibility, folder_id: v.folder_id, workspace_id: v.workspace_id } : {}),
    },
    owner: w.owner,
    can_comment: w.comment,
    can_download: w.owner || !!w.link?.allow_download,
    asks,
    answers,
    comments,
    chapters,
  };
}
