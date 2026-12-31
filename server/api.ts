import 'server-only';
import { z } from 'zod';
import type { TransactionSql } from 'postgres';
import { local, sql } from './db';
import { checkPassword, currentUser, endSession, hashPassword, sha, sign, startSession, token, verify, type User } from './auth';
import {
  adminOf,
  Fail,
  limit,
  linkByToken,
  linkProblem,
  roleIn,
  uuid,
  videoFor,
  viewSession,
  type Line,
  type Link,
  type Video,
} from './access';
import { emptyTrash, get, partPath, posterPath, put } from './storage';

const PART = 4 * 1024 * 1024,
  QUOTA = Number(process.env.QUOTA_MB || 250) * 1048576,
  UPLOAD_HOURS = 12;
type Ctx = { req: Request; url: URL; p: string[] };
type Handler = (c: Ctx) => Promise<Response | object | void>;
const text = (max: number, min = 1) => z.string().trim().min(min).max(max);
const ms = z.number().int().min(0).max(86_400_000);
async function body<T extends z.ZodType>(c: Ctx, shape: T): Promise<z.infer<T>> {
  const r = shape.safeParse(await c.req.json().catch(() => null));
  if (!r.success) {
    const i = r.error.issues[0];
    throw new Fail(400, `${i.path.join('.') || 'request'}: ${i.message}`);
  }
  return r.data;
}
async function raw(c: Ctx, max: number) {
  if (Number(c.req.headers.get('content-length') || 0) > max) throw new Fail(413, 'Too large');
  const b = new Uint8Array(await c.req.arrayBuffer());
  if (!b.length || b.length > max) throw new Fail(413, 'Too large or empty');
  return b;
}
const me = async (): Promise<User> => {
  const u = await currentUser();
  if (!u) throw new Fail(401, 'Please sign in');
  return u;
};
const ip = (c: Ctx) =>
  sha(
    `${process.env.APP_SECRET}|${c.req.headers.get('x-real-ip') || c.req.headers.get('x-forwarded-for')?.split(',')[0] || 'local'}`,
  ).slice(0, 24);
const credentials = z.object({
  email: z
    .email()
    .max(200)
    .transform(s => s.toLowerCase()),
  password: z.string().min(10, 'use at least 10 characters').max(200),
});

/** Who is watching: someone with a share link (signed key) or a signed-in person who may see the video. */
type Watch = { video: Video; view: string | null; user: User | null; link: Link | null; owner: boolean; comment: boolean };
async function watching(c: Ctx): Promise<Watch> {
  const id = uuid(c.p[0]),
    key = c.url.searchParams.get('k');
  if (key) {
    const v = verify('view', key);
    if (!v) throw new Fail(401, 'This viewing session has ended. Open the link again.');
    const s = await viewSession(v);
    if (s.video.id !== id || s.video.status !== 'ready') throw new Fail(404, 'Not found');
    return { video: s.video, view: s.view, link: s.link, user: await currentUser(), owner: false, comment: s.link.allow_comments };
  }
  const user = await me(),
    video = await videoFor(id, user, 'view'),
    owner = video.owner_id === user.id;
  let view: string | null = null;
  const vid = c.url.searchParams.get('view');
  if (vid) {
    const [w] = await sql`select id from loop.views where id=${uuid(vid)} and video_id=${id} and user_id=${user.id} and link_id is null`;
    view = w?.id ?? null;
  }
  return { video, view, user, link: null, owner, comment: true };
}
async function authorOf(w: Watch) {
  if (w.user && !w.link) return w.user.name;
  const [v] = await sql`select viewer from loop.views where id=${w.view}`;
  return (v?.viewer as string) || w.user?.name || 'Guest';
}

const QUESTION = z
  .object({ at_ms: ms, kind: z.enum(['approve', 'choice', 'text']), prompt: text(300), options: z.array(text(80)).max(6).default([]) })
  .refine(a => a.kind !== 'choice' || a.options.length >= 2, 'add at least two options');
const LINE = z.object({ at: ms, end: ms, text: z.string().max(600) });

async function newVideo(o: { workspace: string; owner: string; title: string; request?: string; guest?: string }) {
  return sql.begin(async tx => {
    const [v] =
      await tx`insert into loop.videos(workspace_id,owner_id,title,request_id,guest_name) values(${o.workspace},${o.owner},${o.title},${o.request ?? null},${o.guest ?? null}) returning id`;
    const [a] = await tx`insert into loop.assets(video_id) values(${v.id}) returning id`;
    await tx`update loop.videos set asset_id=${a.id} where id=${v.id}`;
    const [l] = await tx`insert into loop.links(video_id,token,label) values(${v.id},${token()},'Main link') returning token`;
    return { video: v.id as string, asset: a.id as string, key: sign('upload', a.id, UPLOAD_HOURS * 3600), link: l.token as string };
  });
}
async function uploadFor(c: Ctx, open = true) {
  const id = uuid(c.p[0]);
  if (verify('upload', c.url.searchParams.get('k')) !== id) throw new Fail(401, 'This upload key is not valid');
  const [a] =
    await sql`select a.id,a.status,a.video_id,v.owner_id,v.asset_id from loop.assets a join loop.videos v on v.id=a.video_id where a.id=${id}`;
  if (!a) throw new Fail(404, 'Not found');
  if (open && a.status !== 'open') throw new Fail(409, 'This upload is already finished');
  return a as unknown as { id: string; status: string; video_id: string; owner_id: string; asset_id: string };
}
/** Puts every file of a version in the trash, inside the same transaction that stops using it. */
async function trashAsset(tx: TransactionSql, asset: string) {
  await tx`insert into loop.trash(path) select 'parts/'||asset_id||'/'||idx from loop.parts where asset_id=${asset} on conflict do nothing`;
  await tx`delete from loop.assets where id=${asset}`;
}

async function media(c: Ctx, video: Video, download = false) {
  const parts = await sql<{ idx: number; size: number }[]>`select idx,size from loop.parts where asset_id=${video.asset_id} order by idx`;
  const total = parts.reduce((n, p) => n + p.size, 0);
  if (!total) throw new Fail(404, 'No video yet');
  const m = /^bytes=(\d*)-(\d*)$/.exec(c.req.headers.get('range') || '');
  let from = 0,
    to = total - 1,
    partial = false;
  if (m && (m[1] || m[2]) && !download) {
    partial = true;
    if (m[1]) {
      from = Number(m[1]);
      to = Math.min(m[2] ? Number(m[2]) : total - 1, total - 1);
    } else from = Math.max(0, total - Number(m[2]));
    if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${total}` } });
    to = Math.min(to, from + PART - 1); // short answers, so access is checked again every few seconds of video
  }
  const jobs: { path: string; a: number; b: number }[] = [];
  let at = 0;
  for (const p of parts) {
    const a = Math.max(from, at),
      b = Math.min(to, at + p.size - 1);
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
    status: partial ? 206 : 200,
    headers: {
      'content-type': 'video/webm',
      'content-length': String(to - from + 1),
      'accept-ranges': 'bytes',
      'cache-control': 'private, no-store',
      ...(partial ? { 'content-range': `bytes ${from}-${to}/${total}` } : {}),
      ...(download
        ? { 'content-disposition': `attachment; filename="${video.title.replace(/[^\w \-]+/g, '').trim() || 'loop'}.webm"` }
        : {}),
    },
  });
}
const stamp = (n: number) => new Date(n).toISOString().slice(11, 23);

export async function details(w: Watch) {
  const id = w.video.id,
    mine = w.view;
  const asks = await sql`select id,at_ms,kind,prompt,options from loop.asks where video_id=${id} order by at_ms`;
  const answers = w.owner
    ? await sql`select a.ask_id,a.author,a.choice,a.body,a.created_at from loop.answers a join loop.asks q on q.id=a.ask_id where q.video_id=${id} order by a.created_at`
    : await sql`select ask_id,author,choice,body,created_at from loop.answers where view_id=${mine} or (${w.link ? null : (w.user?.id ?? null)}::uuid is not null and user_id=${w.user?.id ?? null} and ask_id in (select id from loop.asks where video_id=${id}))`;
  const comments =
    w.comment || w.owner
      ? await sql`select id,parent_id,author,body,at_ms,resolved_at,created_at,(user_id is not null and user_id=${w.user?.id ?? null}) as mine from loop.comments where video_id=${id} order by created_at`
      : [];
  const reactions = await sql`select emoji,at_ms from loop.reactions where video_id=${id} order by at_ms limit 500`;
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
    reactions,
    chapters,
  };
}
const publicLink = (l: Link) => ({
  id: l.id,
  token: l.token,
  label: l.label,
  locked: !!l.password,
  expires_at: l.expires_at,
  max_views: l.max_views,
  ask_name: l.ask_name,
  allow_comments: l.allow_comments,
  allow_download: l.allow_download,
  revoked_at: l.revoked_at,
  created_at: l.created_at,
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
const folderOk = async (f: string | null | undefined, workspace: string) => {
  if (f) {
    const [r] = await sql`select 1 from loop.folders where id=${uuid(f)} and workspace_id=${workspace}`;
    if (!r) throw new Fail(404, 'Folder not found');
  }
};

const R: [string, RegExp, Handler][] = [
  // ---- accounts
  [
    'POST',
    /^auth\/signup$/,
    async c => {
      const b = await body(c, credentials.extend({ name: text(60) }));
      await limit(`signup:${ip(c)}`, local ? 1000 : 40, 3600); // a whole office can share one address
      const pw = await hashPassword(b.password);
      const u = await sql.begin(async tx => {
        const [u] =
          await tx`insert into loop.users(email,name,password) values(${b.email},${b.name},${pw}) on conflict(email) do nothing returning id`;
        if (!u) throw new Fail(409, 'That email already has an account. Sign in instead.');
        const [w] =
          await tx`insert into loop.workspaces(name,owner_id) values(${`${b.name.split(' ')[0]}'s workspace`},${u.id}) returning id`;
        await tx`insert into loop.members values(${w.id},${u.id},'owner')`;
        return u;
      });
      await startSession(u.id);
    },
  ],
  [
    'POST',
    /^auth\/login$/,
    async c => {
      const b = await body(
        c,
        z.object({
          email: z
            .string()
            .max(200)
            .transform(s => s.trim().toLowerCase()),
          password: z.string().max(200),
        }),
      );
      await limit(`login:${ip(c)}`, 30, 900);
      await limit(`login:${sha(b.email).slice(0, 24)}`, 10, 900);
      const [u] = await sql`select id,password from loop.users where email=${b.email}`;
      if (!(await checkPassword(b.password, u?.password))) throw new Fail(401, 'Email or password is wrong');
      await startSession(u.id);
    },
  ],
  [
    'POST',
    /^auth\/logout$/,
    async () => {
      await endSession();
    },
  ],
  [
    'POST',
    /^auth\/password$/,
    async c => {
      const u = await me(),
        b = await body(c, z.object({ current: z.string().max(200), next: z.string().min(10, 'use at least 10 characters').max(200) }));
      await limit(`pw:${u.id}`, 8, 900);
      const [r] = await sql`select password from loop.users where id=${u.id}`;
      if (!(await checkPassword(b.current, r.password))) throw new Fail(401, 'Your current password is wrong');
      const pw = await hashPassword(b.next);
      await sql`update loop.users set password=${pw} where id=${u.id}`;
      await sql`delete from loop.sessions where user_id=${u.id}`;
      await startSession(u.id);
    },
  ],
  [
    'PATCH',
    /^account$/,
    async c => {
      const u = await me(),
        b = await body(c, z.object({ name: text(60) }));
      await sql`update loop.users set name=${b.name} where id=${u.id}`;
    },
  ],
  [
    'DELETE',
    /^account$/,
    async c => {
      const u = await me(),
        b = await body(c, z.object({ password: z.string().max(200) }));
      await limit(`pw:${u.id}`, 8, 900);
      const [r] = await sql`select password from loop.users where id=${u.id}`;
      if (!(await checkPassword(b.password, r?.password))) throw new Fail(401, 'Your password is wrong');
      await sql.begin(async tx => {
        // Locked first, so nobody can join a workspace while it is being removed.
        await tx`select id from loop.workspaces where owner_id=${u.id} for update`;
        const [others] =
          await tx`select w.name from loop.workspaces w join loop.members m on m.workspace_id=w.id where w.owner_id=${u.id} and m.user_id<>${u.id} limit 1`;
        if (others) throw new Fail(409, `Other people still use ${others.name}. Remove them from it first, then delete your account.`);
        for (const a of await tx`select s.id,s.video_id from loop.assets s join loop.videos v on v.id=s.video_id join loop.workspaces w on w.id=v.workspace_id where v.owner_id=${u.id} or w.owner_id=${u.id}`) {
          await tx`insert into loop.trash(path) values(${`${posterPath(a.video_id)}-${a.id}`}) on conflict do nothing`;
          await trashAsset(tx, a.id);
        }
        await tx`delete from loop.users where id=${u.id}`;
      });
      await endSession();
      await emptyTrash().catch(e => console.error('trash', e));
    },
  ],
  // ---- workspaces
  ['GET', /^workspaces\/([^/]+)$/, async c => library(c.p[0], await me())],
  [
    'POST',
    /^workspaces$/,
    async c => {
      const u = await me(),
        b = await body(c, z.object({ name: text(60) }));
      await limit(`ws:${u.id}`, 10, 86400);
      return sql.begin(async tx => {
        const [w] = await tx`insert into loop.workspaces(name,owner_id) values(${b.name},${u.id}) returning id`;
        await tx`insert into loop.members values(${w.id},${u.id},'owner')`;
        return { id: w.id };
      });
    },
  ],
  [
    'PATCH',
    /^workspaces\/([^/]+)$/,
    async c => {
      const u = await me();
      await adminOf(c.p[0], u);
      const b = await body(c, z.object({ name: text(60) }));
      await sql`update loop.workspaces set name=${b.name} where id=${c.p[0]}`;
    },
  ],
  [
    'POST',
    /^workspaces\/([^/]+)\/invite$/,
    async c => {
      const u = await me();
      await adminOf(c.p[0], u);
      const b = await body(c, z.object({ on: z.boolean() })),
        t = b.on ? token() : null;
      await sql`update loop.workspaces set invite_token=${t} where id=${c.p[0]}`;
      return { invite: t };
    },
  ],
  [
    'POST',
    /^join\/([\w-]+)$/,
    async c => {
      const u = await me();
      await limit(`join:${u.id}`, 30, 3600);
      const [w] = await sql`select id from loop.workspaces where invite_token=${c.p[0]}`;
      if (!w) throw new Fail(404, 'This invite is no longer valid');
      await sql`insert into loop.members values(${w.id},${u.id},'member') on conflict do nothing`;
      return { id: w.id };
    },
  ],
  [
    'PATCH',
    /^workspaces\/([^/]+)\/members\/([^/]+)$/,
    async c => {
      const u = await me();
      if ((await roleIn(c.p[0], u)) !== 'owner') throw new Fail(403, 'Only the workspace owner can change roles');
      const b = await body(c, z.object({ role: z.enum(['admin', 'member']) }));
      await sql`update loop.members set role=${b.role} where workspace_id=${c.p[0]} and user_id=${uuid(c.p[1])} and role<>'owner'`;
    },
  ],
  [
    'DELETE',
    /^workspaces\/([^/]+)\/members\/([^/]+)$/,
    async c => {
      const u = await me(),
        target = uuid(c.p[1]),
        role = await roleIn(c.p[0], u);
      const [t] = await sql`select role from loop.members where workspace_id=${c.p[0]} and user_id=${target}`;
      if (!t) throw new Fail(404, 'Not found');
      if (t.role === 'owner') throw new Fail(400, 'The owner cannot be removed');
      if (target !== u.id && (role === 'member' || (t.role === 'admin' && role !== 'owner')))
        throw new Fail(403, 'You cannot remove this person');
      await sql.begin(async tx => {
        // their share links stop working too: a removed person must not keep a way in
        await tx`update loop.links set revoked_at=now() where revoked_at is null and video_id in (select id from loop.videos where workspace_id=${c.p[0]} and owner_id=${target})`;
        await tx`update loop.requests set closed_at=now() where closed_at is null and workspace_id=${c.p[0]} and owner_id=${target}`;
        await tx`delete from loop.members where workspace_id=${c.p[0]} and user_id=${target}`;
      });
    },
  ],
  [
    'POST',
    /^workspaces\/([^/]+)\/folders$/,
    async c => {
      const u = await me();
      await roleIn(c.p[0], u);
      const b = await body(c, z.object({ name: text(60) }));
      const [f] = await sql`insert into loop.folders(workspace_id,name) values(${c.p[0]},${b.name}) returning id,name`;
      return f;
    },
  ],
  [
    'DELETE',
    /^folders\/([^/]+)$/,
    async c => {
      const u = await me();
      const [f] = await sql`select workspace_id from loop.folders where id=${uuid(c.p[0])}`;
      if (!f) throw new Fail(404, 'Not found');
      await adminOf(f.workspace_id, u);
      await sql`delete from loop.folders where id=${c.p[0]}`;
    },
  ],
  // ---- asking someone for a video
  [
    'POST',
    /^workspaces\/([^/]+)\/requests$/,
    async c => {
      const u = await me();
      await roleIn(c.p[0], u);
      await limit(`req:${u.id}`, 50, 86400);
      const b = await body(
        c,
        z.object({ title: text(120), message: text(1000, 0).default(''), days: z.number().int().min(1).max(90).default(14) }),
      );
      const [r] =
        await sql`insert into loop.requests(token,workspace_id,owner_id,title,message,expires_at) values(${token()},${c.p[0]},${u.id},${b.title},${b.message},now()+make_interval(days=>${b.days})) returning id,token`;
      return r;
    },
  ],
  [
    'POST',
    /^requests\/([^/]+)\/close$/,
    async c => {
      const u = await me();
      const r = await sql`update loop.requests set closed_at=now() where id=${uuid(c.p[0])} and owner_id=${u.id}`;
      if (!r.count) throw new Fail(404, 'Not found');
    },
  ],
  [
    'POST',
    /^r\/([\w-]+)\/videos$/,
    async c => {
      await limit(`guest:${ip(c)}`, local ? 1000 : 10, 3600);
      const b = await body(c, z.object({ name: text(60) }));
      const [r] =
        await sql`select r.* from loop.requests r join loop.members m on m.workspace_id=r.workspace_id and m.user_id=r.owner_id where r.token=${c.p[0]} and r.closed_at is null and r.expires_at>now()`;
      if (!r) throw new Fail(410, 'This request is closed');
      const { video, asset, key } = await newVideo({
        workspace: r.workspace_id,
        owner: r.owner_id,
        title: `${r.title} (${b.name})`.slice(0, 160),
        request: r.id,
        guest: b.name,
      });
      return { video, asset, key };
    },
  ],
  // ---- recording and uploading
  [
    'POST',
    /^videos$/,
    async c => {
      const u = await me();
      const b = await body(c, z.object({ workspace: z.string(), title: text(160) }));
      await roleIn(b.workspace, u);
      await limit(`new:${u.id}`, 60, 3600);
      return newVideo({ workspace: b.workspace, owner: u.id, title: b.title });
    },
  ],
  [
    'PUT',
    /^assets\/([^/]+)\/parts\/(\d{1,5})$/,
    async c => {
      const a = await uploadFor(c),
        i = Number(c.p[1]),
        b = await raw(c, PART);
      if (i === 0 && !(b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3))
        throw new Fail(415, 'This is not a Loop recording');
      const [n] = await sql`select count(*)::int n from loop.parts where asset_id=${a.id}`;
      if (i > n.n) throw new Fail(409, 'A piece is missing before this one');
      const [q] =
        await sql`select coalesce(sum(p.size),0)::bigint n from loop.parts p join loop.assets s on s.id=p.asset_id join loop.videos v on v.id=s.video_id where v.owner_id=${a.owner_id}`;
      if (Number(q.n) + b.length > QUOTA) throw new Fail(507, 'Your storage is full. Delete some videos and try again.');
      await put(partPath(a.id, i), b, 'video/webm');
      await sql`insert into loop.parts values(${a.id},${i},${b.length}) on conflict(asset_id,idx) do update set size=excluded.size`;
      await sql`update loop.assets set last_part_at=now() where id=${a.id}`;
    },
  ],
  [
    'PUT',
    /^assets\/([^/]+)\/poster$/,
    async c => {
      const a = await uploadFor(c),
        b = await raw(c, 600_000);
      if (!(b[0] === 0xff && b[1] === 0xd8)) throw new Fail(415, 'The preview must be a JPEG');
      await put(`${posterPath(a.video_id)}-${a.id}`, b, 'image/jpeg');
    },
  ],
  [
    'POST',
    /^assets\/([^/]+)\/finish$/,
    async c => {
      const a = await uploadFor(c, false);
      if (a.status === 'done') return; // a repeat of a request whose reply got lost
      const b = await body(
        c,
        z.object({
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
          trim: z.object({ start: ms, end: ms }).optional(),
          mutes: z
            .array(z.object({ start: ms, end: ms }))
            .max(50)
            .optional(),
        }),
      );
      await sql.begin(async tx => {
        const [lock] = await tx`select status from loop.assets where id=${a.id} for update`;
        if (!lock) throw new Fail(404, 'Not found');
        if (lock.status !== 'open') return;
        const [t] = await tx`select coalesce(sum(size),0)::bigint n from loop.parts where asset_id=${a.id}`;
        if (Number(t.n) !== b.size) throw new Fail(409, 'The upload is not complete yet');
        const [v] = await tx<Video[]>`select * from loop.videos where id=${a.video_id} for update`;
        await tx`update loop.assets set status='done' where id=${a.id}`;
        if (v.asset_id !== a.id) {
          // an edit: the old version is deleted for good, along with anything the edit removed
          const s = b.trim?.start ?? 0,
            e = b.trim?.end ?? v.duration_ms,
            hit = (l: Line) => (b.mutes || []).some(m => l.at < m.end && l.end > m.start);
          const lines = v.transcript.filter(l => l.at >= s && l.end <= e && !hit(l)).map(l => ({ ...l, at: l.at - s, end: l.end - s }));
          const quiet = v.quiet.filter(l => l.at >= s && l.end <= e).map(l => ({ at: l.at - s, end: l.end - s }));
          await tx`update loop.videos set transcript=${tx.json(b.fresh ? [] : lines)},quiet=${tx.json(b.fresh ? [] : quiet)},version=version+${b.fresh ? 1 : 0} where id=${v.id}`;
          if (b.fresh) {
            await tx`delete from loop.chapters where video_id=${v.id}`;
            await tx`delete from loop.reactions where video_id=${v.id}`;
            await tx`update loop.comments set resolved_at=coalesce(resolved_at,now()) where video_id=${v.id}`;
          } // a new take keeps its links and discussion
          await tx`delete from loop.chapters where video_id=${v.id} and (at_ms<${s} or at_ms>${e})`;
          await tx`update loop.chapters set at_ms=at_ms-${s} where video_id=${v.id}`;
          await tx`delete from loop.reactions where video_id=${v.id} and (at_ms<${s} or at_ms>${e})`;
          await tx`update loop.reactions set at_ms=at_ms-${s} where video_id=${v.id}`;
          await tx`update loop.asks set at_ms=greatest(0,least(at_ms,${e})-${s}) where video_id=${v.id}`;
          await tx`update loop.comments set at_ms=greatest(0,least(at_ms,${e})-${s}) where video_id=${v.id}`;
          if (v.has_poster) await tx`insert into loop.trash(path) values(${`${posterPath(v.id)}-${v.asset_id}`}) on conflict do nothing`;
          await tx`update loop.videos set asset_id=${a.id} where id=${v.id}`;
          if (v.asset_id) await trashAsset(tx, v.asset_id);
        }
        for (const x of b.chapters || []) await tx`insert into loop.chapters(video_id,at_ms,title) values(${v.id},${x.at_ms},${x.title})`;
        for (const x of b.asks || [])
          await tx`insert into loop.asks(video_id,at_ms,kind,prompt,options) values(${v.id},${x.at_ms},${x.kind},${x.prompt},${tx.json(x.options)})`;
        if (b.transcript) await tx`update loop.videos set transcript=${tx.json(b.transcript)} where id=${v.id}`;
        if (b.quiet) await tx`update loop.videos set quiet=${tx.json(b.quiet)} where id=${v.id}`;
        await tx`update loop.videos set status='ready',duration_ms=${b.duration_ms},width=${b.width},height=${b.height},has_poster=${b.poster},updated_at=now() where id=${v.id}`;
      });
      await emptyTrash().catch(e => console.error('trash', e));
    },
  ],
  [
    'POST',
    /^videos\/([^/]+)\/edit$/,
    async c => {
      const u = await me(),
        v = await videoFor(c.p[0], u, 'edit');
      await limit(`edit:${u.id}`, 40, 3600);
      const id = await sql.begin(async tx => {
        for (const o of await tx`select id from loop.assets where video_id=${v.id} and status='open' and id<>${v.asset_id}`)
          await trashAsset(tx, o.id);
        const [a] = await tx`insert into loop.assets(video_id) values(${v.id}) returning id`;
        return a.id as string;
      });
      return { asset: id, key: sign('upload', id, UPLOAD_HOURS * 3600) };
    },
  ],
  // ---- managing a video
  [
    'PATCH',
    /^videos\/([^/]+)$/,
    async c => {
      const u = await me(),
        v = await videoFor(c.p[0], u, 'edit');
      const b = await body(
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
      await folderOk(b.folder_id, v.workspace_id);
      if (Object.keys(b).length) await sql`update loop.videos set ${sql(b as Record<string, string>)},updated_at=now() where id=${v.id}`;
    },
  ],
  [
    'DELETE',
    /^videos\/([^/]+)$/,
    async c => {
      const u = await me(),
        v = await videoFor(c.p[0], u, 'edit');
      await sql.begin(async tx => {
        for (const a of await tx`select id from loop.assets where video_id=${v.id}`) {
          await tx`insert into loop.trash(path) values(${`${posterPath(v.id)}-${a.id}`}) on conflict do nothing`;
          await trashAsset(tx, a.id);
        }
        await tx`delete from loop.videos where id=${v.id}`;
      });
      await emptyTrash().catch(e => console.error('trash', e));
    },
  ],
  [
    'POST',
    /^videos\/([^/]+)\/close$/,
    async c => {
      const u = await me(),
        v = await videoFor(c.p[0], u, 'edit'),
        b = await body(c, z.object({ outcome: text(1000).nullable() }));
      await sql`update loop.videos set outcome=${b.outcome},closed_at=${b.outcome ? new Date() : null} where id=${v.id}`;
    },
  ],
  [
    'POST',
    /^videos\/([^/]+)\/asks$/,
    async c => {
      const u = await me(),
        v = await videoFor(c.p[0], u, 'edit'),
        b = await body(c, QUESTION);
      const [a] =
        await sql`insert into loop.asks(video_id,at_ms,kind,prompt,options) values(${v.id},${Math.min(b.at_ms, v.duration_ms)},${b.kind},${b.prompt},${sql.json(b.options)}) returning id`;
      return a;
    },
  ],
  [
    'DELETE',
    /^videos\/([^/]+)\/asks\/([^/]+)$/,
    async c => {
      const u = await me(),
        v = await videoFor(c.p[0], u, 'edit');
      await sql`delete from loop.asks where id=${uuid(c.p[1])} and video_id=${v.id}`;
    },
  ],
  [
    'POST',
    /^videos\/([^/]+)\/links$/,
    async c => {
      const u = await me(),
        v = await videoFor(c.p[0], u, 'edit'),
        b = await body(c, LINK.extend({ label: text(60) }));
      await limit(`link:${u.id}`, 200, 86400);
      const pw = b.password ? await hashPassword(b.password) : null;
      const [l] = await sql<
        Link[]
      >`insert into loop.links(video_id,token,label,password,expires_at,max_views,ask_name,allow_comments,allow_download) values(${v.id},${token()},${b.label},${pw},${b.expires_at ?? null},${b.max_views ?? null},${b.ask_name ?? false},${b.allow_comments ?? true},${b.allow_download ?? false}) returning *`;
      return publicLink(l);
    },
  ],
  [
    'PATCH',
    /^links\/([^/]+)$/,
    async c => {
      const u = await me();
      const [l] = await sql<Link[]>`select * from loop.links where id=${uuid(c.p[0])}`;
      if (!l) throw new Fail(404, 'Not found');
      await videoFor(l.video_id, u, 'edit');
      const { password, revoked, ...rest } = await body(c, LINK),
        set: Record<string, unknown> = { ...rest };
      if (password !== undefined) set.password = password ? await hashPassword(password) : null;
      if (revoked !== undefined) set.revoked_at = revoked ? new Date() : null;
      if (Object.keys(set).length) await sql`update loop.links set ${sql(set as Record<string, string>)} where id=${l.id}`;
      if (password) await sql`update loop.views set link_id=null where link_id=${l.id}`; // a new password ends sessions opened with the old one
    },
  ],
  [
    'GET',
    /^videos\/([^/]+)\/insights$/,
    async c => {
      const u = await me(),
        v = await videoFor(c.p[0], u, 'edit');
      const links = await sql<Link[]>`select * from loop.links where video_id=${v.id} order by created_at`;
      const views =
        await sql`select w.id,w.viewer,w.watched,w.created_at,w.last_seen,l.label from loop.views w left join loop.links l on l.id=w.link_id where w.video_id=${v.id} order by w.created_at desc limit 300`;
      const counts = await sql`select link_id,count(*)::int n from loop.views where video_id=${v.id} group by 1`;
      return {
        links: links.map(l => ({ ...publicLink(l), views: counts.find(x => x.link_id === l.id)?.n ?? 0 })),
        views: views.map(w => ({ ...w, percent: (w.watched as string).split('1').length - 1 })),
        curve: Array.from({ length: 100 }, (_, i) => views.filter(w => w.watched[i] === '1').length),
      };
    },
  ],
  // ---- opening a share link
  [
    'POST',
    /^s\/([\w-]+)\/open$/,
    async c => {
      const b = await body(c, z.object({ password: z.string().max(100).optional(), name: text(60, 0).optional() }));
      await limit(`open:${ip(c)}`, 120, 600);
      const l = await linkByToken(c.p[0]),
        p = linkProblem(l);
      if (!l || p) throw new Fail(410, p!);
      if (l.password) {
        if (!b.password) return { need: 'password', ask_name: l.ask_name };
        await limit(`unlock:${l.id}:${ip(c)}`, 8, 900);
        if (!(await checkPassword(b.password, l.password))) throw new Fail(401, 'That password is not right');
      }
      const u = await currentUser();
      if (l.ask_name && !b.name && !u) return { need: 'name', ask_name: true };
      const [v] = await sql<Video[]>`select * from loop.videos where id=${l.video_id}`;
      if (v.status !== 'ready') return { need: 'wait' };
      const view = await sql.begin(async tx => {
        // locking the link makes a view limit exact, even if many people open it at once
        const [k] = await tx<Link[]>`select * from loop.links where id=${l.id} for update`;
        if (k.max_views) {
          const [n] = await tx`select count(*)::int n from loop.views where link_id=${l.id}`;
          if (n.n >= k.max_views) throw new Fail(410, 'This link has reached its view limit.');
        }
        const [w] =
          await tx`insert into loop.views(video_id,link_id,user_id,viewer) values(${v.id},${l.id},${u?.id ?? null},${b.name || u?.name || ''}) returning id`;
        return w.id as string;
      });
      return { video: v.id, key: sign('view', view, 6 * 3600) };
    },
  ],
  [
    'POST',
    /^videos\/([^/]+)\/open$/,
    async c => {
      const u = await me(),
        v = await videoFor(c.p[0], u, 'view');
      if (v.owner_id === u.id) return { view: null };
      const [w] = await sql`insert into loop.views(video_id,user_id,viewer) values(${v.id},${u.id},${u.name}) returning id`;
      return { view: w.id };
    },
  ],
  // ---- watching (share links and workspace members use the same routes)
  ['GET', /^watch\/([^/]+)$/, async c => details(await watching(c))],
  [
    'GET',
    /^watch\/([^/]+)\/media$/,
    async c => {
      const w = await watching(c);
      if (w.video.status !== 'ready' && !w.owner) throw new Fail(404, 'Not found');
      return media(c, w.video);
    },
  ],
  [
    'GET',
    /^watch\/([^/]+)\/download$/,
    async c => {
      const w = await watching(c);
      if (!w.owner && !w.link?.allow_download) throw new Fail(403, 'Downloading is turned off');
      return media(c, w.video, true);
    },
  ],
  [
    'GET',
    /^watch\/([^/]+)\/poster$/,
    async c => {
      const w = await watching(c);
      if (!w.video.has_poster) throw new Fail(404, 'Not found');
      return new Response((await get(`${posterPath(w.video.id)}-${w.video.asset_id}`)) as BodyInit, {
        headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store' },
      });
    },
  ],
  [
    'GET',
    /^watch\/([^/]+)\/captions$/,
    async c => {
      const w = await watching(c);
      return new Response(
        'WEBVTT\n\n' +
          w.video.transcript
            .map(
              l =>
                `${stamp(l.at)} --> ${stamp(Math.max(l.end, l.at + 500))}\n${l.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\s+/g, ' ')}\n`,
            )
            .join('\n'),
        { headers: { 'content-type': 'text/vtt; charset=utf-8', 'cache-control': 'private, no-store' } },
      );
    },
  ],
  [
    'POST',
    /^watch\/([^/]+)\/progress$/,
    async c => {
      const w = await watching(c),
        b = await body(c, z.object({ watched: z.string().regex(/^[01]{100}$/) }));
      if (w.view)
        await sql`update loop.views set watched=(watched::bit(100) | ${b.watched}::text::bit(100))::text,last_seen=now() where id=${w.view}`;
    },
  ],
  [
    'POST',
    /^watch\/([^/]+)\/answers$/,
    async c => {
      const w = await watching(c);
      if (!w.view) throw new Fail(400, 'You cannot answer your own question');
      if (w.video.closed_at) throw new Fail(409, 'This loop is already closed');
      const b = await body(
        c,
        z.object({ ask: z.string(), choice: z.string().max(80).nullable().default(null), body: text(2000, 0).default('') }),
      );
      await limit(`ans:${w.view}`, 120, 3600);
      const [q] = await sql`select * from loop.asks where id=${uuid(b.ask)} and video_id=${w.video.id}`;
      if (!q) throw new Fail(404, 'Not found');
      const allowed = q.kind === 'approve' ? ['Approved', 'Changes needed'] : q.kind === 'choice' ? (q.options as string[]) : [];
      if (q.kind === 'text' ? !b.body : !allowed.includes(b.choice || '')) throw new Fail(400, 'Please choose or write an answer');
      const name = await authorOf(w);
      await sql`insert into loop.answers(ask_id,view_id,user_id,author,choice,body) values(${q.id},${w.view},${w.user?.id ?? null},${name},${q.kind === 'text' ? null : b.choice},${b.body}) on conflict(ask_id,view_id) do update set choice=excluded.choice,body=excluded.body,created_at=now()`;
    },
  ],
  [
    'POST',
    /^watch\/([^/]+)\/comments$/,
    async c => {
      const w = await watching(c);
      if (!w.comment) throw new Fail(403, 'Comments are turned off for this link');
      await limit(`cmt:${w.user?.id ?? w.view}`, 40, 600);
      const b = await body(
        c,
        z.object({ body: text(2000), at_ms: ms, parent: z.string().nullable().default(null), name: text(60).optional() }),
      );
      if (b.name && w.view && !w.user) await sql`update loop.views set viewer=${b.name} where id=${w.view} and viewer=''`; // a guest gives a name once, with the first comment
      if (b.parent) {
        const [x] = await sql`select 1 from loop.comments where id=${uuid(b.parent)} and video_id=${w.video.id} and parent_id is null`;
        if (!x) throw new Fail(404, 'Not found');
      }
      const name = await authorOf(w);
      await sql`insert into loop.comments(video_id,parent_id,user_id,author,body,at_ms) values(${w.video.id},${b.parent},${w.user?.id ?? null},${name},${b.body},${Math.min(b.at_ms, w.video.duration_ms)})`;
    },
  ],
  [
    'POST',
    /^watch\/([^/]+)\/reactions$/,
    async c => {
      const w = await watching(c),
        b = await body(c, z.object({ emoji: z.enum(['👍', '❤️', '😂', '🎉', '🤔', '👀']), at_ms: ms }));
      await limit(`rx:${w.user?.id ?? w.view}`, 60, 600);
      await sql`insert into loop.reactions(video_id,emoji,at_ms) values(${w.video.id},${b.emoji},${Math.min(b.at_ms, w.video.duration_ms)})`;
    },
  ],
  [
    'PATCH',
    /^comments\/([^/]+)$/,
    async c => {
      const u = await me();
      const [x] = await sql`select video_id from loop.comments where id=${uuid(c.p[0])}`;
      if (!x) throw new Fail(404, 'Not found');
      await videoFor(x.video_id, u, 'edit');
      const b = await body(c, z.object({ resolved: z.boolean() }));
      await sql`update loop.comments set resolved_at=${b.resolved ? new Date() : null} where id=${c.p[0]}`;
    },
  ],
  [
    'DELETE',
    /^comments\/([^/]+)$/,
    async c => {
      const u = await me();
      const [x] = await sql`select video_id,user_id from loop.comments where id=${uuid(c.p[0])}`;
      if (!x) throw new Fail(404, 'Not found');
      const v = await videoFor(x.video_id, u, 'view');
      if (x.user_id !== u.id && v.owner_id !== u.id) throw new Fail(403, 'You can only delete your own comments');
      await sql`delete from loop.comments where id=${c.p[0]}`;
    },
  ],
];

export async function library(workspace: string, user: User) {
  const role = await roleIn(workspace, user);
  const videos =
    await sql`select v.id,v.title,v.status,v.visibility,v.folder_id,v.duration_ms,v.has_poster,v.updated_at,v.created_at,v.closed_at,v.wanted,v.guest_name,v.owner_id=${user.id} as mine,u.name as owner,
    (select string_agg(x->>'text',' ') from jsonb_array_elements(v.transcript) x) as words,
    (select count(*)::int from loop.asks where video_id=v.id) as asks,
    (select count(distinct a.view_id)::int from loop.answers a join loop.asks q on q.id=a.ask_id where q.video_id=v.id) as answered,
    (select count(*)::int from loop.asks q where q.video_id=v.id and not exists(select 1 from loop.answers a where a.ask_id=q.id and a.user_id=${user.id})) as owed,
    case when v.owner_id=${user.id} then (select count(*)::int from loop.views where video_id=v.id) end as views,
    (select count(*)::int from loop.comments where video_id=v.id) as comments,
    (select last_part_at<now()-interval '45 seconds' from loop.assets where id=v.asset_id) as stalled,
    (select count(*)::int from loop.parts where asset_id=v.asset_id) as pieces
    from loop.videos v join loop.users u on u.id=v.owner_id where v.workspace_id=${workspace} and (v.owner_id=${user.id} or (v.visibility='workspace' and v.status='ready')) order by v.created_at desc limit 500`;
  const [space] = await sql`select id,name,invite_token from loop.workspaces where id=${workspace}`;
  const members =
    await sql`select u.id,u.name,u.email,m.role from loop.members m join loop.users u on u.id=m.user_id where m.workspace_id=${workspace} order by m.created_at`;
  const requests =
    await sql`select r.id,r.token,r.title,r.expires_at,(select count(*)::int from loop.videos where request_id=r.id and status='ready') as replies from loop.requests r where r.workspace_id=${workspace} and r.owner_id=${user.id} and r.closed_at is null and r.expires_at>now() order by r.created_at desc`;
  const [used] =
    await sql`select coalesce(sum(p.size),0)::float8 n from loop.parts p join loop.assets s on s.id=p.asset_id join loop.videos v on v.id=s.video_id where v.owner_id=${user.id}`;
  return {
    role,
    me: user.id,
    space: { id: space.id, name: space.name, invite: role === 'member' ? null : space.invite_token },
    videos,
    members,
    requests,
    folders: await sql`select id,name from loop.folders where workspace_id=${workspace} order by name`,
    spaces:
      await sql`select w.id,w.name from loop.workspaces w join loop.members m on m.workspace_id=w.id where m.user_id=${user.id} order by m.created_at`,
    used: used.n / QUOTA,
  };
}
export async function handle(req: Request, path: string[]) {
  const url = new URL(req.url),
    p = path.join('/');
  try {
    if (req.method !== 'GET') {
      // a page on another site must not be able to act as you
      const o = req.headers.get('origin');
      if (!o || new URL(o).host !== (req.headers.get('x-forwarded-host') || req.headers.get('host')))
        throw new Fail(403, 'Request came from another site');
    }
    let known = false;
    for (const [m, re, fn] of R) {
      const hit = re.exec(p);
      if (!hit) continue;
      known = true;
      if (m !== req.method) continue;
      const out = await fn({ req, url, p: hit.slice(1) });
      return out instanceof Response ? out : Response.json(out ?? { ok: true }, { headers: { 'cache-control': 'no-store' } });
    }
    throw new Fail(known ? 405 : 404, 'Not found');
  } catch (e) {
    if (e instanceof Fail) return Response.json({ error: e.message }, { status: e.status, headers: { 'cache-control': 'no-store' } });
    console.error(req.method, p.replace(/^(s|r|join)\/[^/]+/, '$1/…'), e);
    return Response.json({ error: 'Something went wrong on our side. Please try again.' }, { status: 500 });
  }
}
