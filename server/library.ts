import 'server-only';
import { roleIn } from './access';
import type { User } from './auth';
import { sql } from './db';
import { QUOTA } from './uploads';

/** One workspace as this person may see it: their own videos, and those shared with everyone in it. */
export async function library(workspace: string, user: User) {
  const role = await roleIn(workspace, user);
  const videos =
    await sql`select v.id,v.title,v.status,v.visibility,v.folder_id,v.duration_ms,v.has_poster,v.updated_at,v.created_at,v.closed_at,v.wanted,v.guest_name,v.owner_id=${user.id} as mine,u.name as owner,
    (select string_agg(x->>'text',' ') from jsonb_array_elements(v.transcript) x) as words,
    (select count(*)::int from loop.asks where video_id=v.id) as asks,
    (select count(distinct coalesce(a.user_id,a.view_id))::int from loop.answers a join loop.asks q on q.id=a.ask_id where q.video_id=v.id) as answered,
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
