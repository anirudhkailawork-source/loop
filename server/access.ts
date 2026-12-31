import 'server-only';
import { sql } from './db';
import type { User } from './auth';
export class Fail extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const uuid = (s: unknown): string => {
  if (typeof s !== 'string' || !UUID.test(s)) throw new Fail(404, 'Not found');
  return s;
};
export type Line = { at: number; end: number; text: string };
export type Video = {
  id: string;
  workspace_id: string;
  owner_id: string;
  folder_id: string | null;
  title: string;
  description: string;
  status: 'recording' | 'ready';
  visibility: 'private' | 'workspace';
  asset_id: string | null;
  duration_ms: number;
  width: number;
  height: number;
  has_poster: boolean;
  transcript: Line[];
  quiet: { at: number; end: number }[];
  version: number;
  guest_name: string | null;
  wanted: number;
  outcome: string | null;
  closed_at: Date | null;
  created_at: Date;
  updated_at: Date;
};
export type Link = {
  id: string;
  video_id: string;
  token: string;
  label: string;
  password: string | null;
  expires_at: Date | null;
  max_views: number | null;
  ask_name: boolean;
  allow_comments: boolean;
  allow_download: boolean;
  revoked_at: Date | null;
  created_at: Date;
};

export async function roleIn(workspace: string, user: User) {
  const [m] = await sql`select role from loop.members where workspace_id=${uuid(workspace)} and user_id=${user.id}`;
  if (!m) throw new Fail(404, 'Not found');
  return m.role as 'owner' | 'admin' | 'member';
}
export async function adminOf(workspace: string, user: User) {
  const r = await roleIn(workspace, user);
  if (r === 'member') throw new Fail(403, 'Only workspace admins can do this');
  return r;
}
/** The one rule for signed-in people: you own it, or it is shared with a workspace you are in. Owners must still be members. */
export async function videoFor(id: string, user: User, need: 'view' | 'edit'): Promise<Video> {
  const [v] = await sql<
    Video[]
  >`select v.* from loop.videos v join loop.members m on m.workspace_id=v.workspace_id and m.user_id=${user.id} where v.id=${uuid(id)} and (v.owner_id=${user.id} or v.visibility='workspace')`;
  if (!v) throw new Fail(404, 'Not found');
  if (need === 'edit' && v.owner_id !== user.id) throw new Fail(403, 'Only the owner can change this video');
  return v;
}
export function linkProblem(l: Link | undefined): string | null {
  if (!l) return 'This link does not exist.';
  if (l.revoked_at) return 'This link was turned off by its owner.';
  if (l.expires_at && l.expires_at.getTime() <= Date.now()) return 'This link has expired.';
  return null;
}
export async function linkByToken(token: string): Promise<Link | undefined> {
  const [l] = await sql<Link[]>`select * from loop.links where token=${token}`;
  return l;
}
/** Checked on every request, not only when the page opens, so turning a link off also stops a video that is already playing. */
export async function viewSession(viewId: string): Promise<{ view: string; video: Video; link: Link }> {
  const [w] = await sql`select id,link_id,video_id from loop.views where id=${uuid(viewId)} and link_id is not null`;
  if (!w) throw new Fail(404, 'Not found');
  const [link] = await sql<Link[]>`select * from loop.links where id=${w.link_id}`;
  const p = linkProblem(link);
  if (p) throw new Fail(410, p);
  const [video] = await sql<Video[]>`select * from loop.videos where id=${w.video_id}`;
  return { view: w.id, video, link };
}
export async function limit(key: string, max: number, seconds: number) {
  const [r] =
    await sql`insert into loop.rate as r(key,hits,resets_at) values(${key},1,now()+make_interval(secs=>${seconds})) on conflict(key) do update set hits=case when r.resets_at<now() then 1 else r.hits+1 end, resets_at=case when r.resets_at<now() then excluded.resets_at else r.resets_at end returning hits`;
  if (r.hits > max) throw new Fail(429, 'Too many attempts. Please wait a little and try again.');
}
