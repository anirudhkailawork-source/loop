import 'server-only';
import { z } from 'zod';
import { adminOf, Fail, limit, roleIn, uuid } from '../access';
import { token } from '../auth';
import { sql } from '../db';
import { body, me, text, type Routes } from '../http';
import { library } from '../library';

/** Workspaces, the people in them, and their folders. */
export const workspaces: Routes = {
  'GET workspaces/:workspace': async c => library(c.params.workspace, await me()),
  'POST workspaces': async c => {
    const user = await me();
    const input = await body(c, z.object({ name: text(60) }));
    await limit(`ws:${user.id}`, 10, 86400);
    return sql.begin(async tx => {
      const [space] = await tx`insert into loop.workspaces(name,owner_id) values(${input.name},${user.id}) returning id`;
      await tx`insert into loop.members values(${space.id},${user.id},'owner')`;
      return { id: space.id };
    });
  },
  'PATCH workspaces/:workspace': async c => {
    const user = await me();
    await adminOf(c.params.workspace, user);
    const input = await body(c, z.object({ name: text(60) }));
    await sql`update loop.workspaces set name=${input.name} where id=${c.params.workspace}`;
  },
  'POST workspaces/:workspace/invite': async c => {
    const user = await me();
    await adminOf(c.params.workspace, user);
    const input = await body(c, z.object({ on: z.boolean() }));
    const invite = input.on ? token() : null;
    await sql`update loop.workspaces set invite_token=${invite} where id=${c.params.workspace}`;
    return { invite };
  },
  'POST join/:token': async c => {
    const user = await me();
    await limit(`join:${user.id}`, 30, 3600);
    const [space] = await sql`select id from loop.workspaces where invite_token=${c.params.token}`;
    if (!space) throw new Fail(404, 'This invite is no longer valid');
    await sql`insert into loop.members values(${space.id},${user.id},'member') on conflict do nothing`;
    return { id: space.id };
  },
  'PATCH workspaces/:workspace/members/:member': async c => {
    const user = await me();
    if ((await roleIn(c.params.workspace, user)) !== 'owner') throw new Fail(403, 'Only the workspace owner can change roles');
    const input = await body(c, z.object({ role: z.enum(['admin', 'member']) }));
    await sql`update loop.members set role=${input.role} where workspace_id=${c.params.workspace} and user_id=${uuid(c.params.member)} and role<>'owner'`;
  },
  'DELETE workspaces/:workspace/members/:member': async c => {
    const user = await me();
    const target = uuid(c.params.member);
    const role = await roleIn(c.params.workspace, user);
    const [person] = await sql`select role from loop.members where workspace_id=${c.params.workspace} and user_id=${target}`;
    if (!person) throw new Fail(404, 'Not found');
    if (person.role === 'owner') throw new Fail(400, 'The owner cannot be removed');
    if (target !== user.id && (role === 'member' || (person.role === 'admin' && role !== 'owner')))
      throw new Fail(403, 'You cannot remove this person');
    await sql.begin(async tx => {
      // their share links stop working too: a removed person must not keep a way in
      await tx`update loop.links set revoked_at=now() where revoked_at is null and video_id in (select id from loop.videos where workspace_id=${c.params.workspace} and owner_id=${target})`;
      await tx`update loop.requests set closed_at=now() where closed_at is null and workspace_id=${c.params.workspace} and owner_id=${target}`;
      await tx`delete from loop.members where workspace_id=${c.params.workspace} and user_id=${target}`;
    });
  },
  'POST workspaces/:workspace/folders': async c => {
    const user = await me();
    await roleIn(c.params.workspace, user);
    const input = await body(c, z.object({ name: text(60) }));
    const [folder] = await sql`insert into loop.folders(workspace_id,name) values(${c.params.workspace},${input.name}) returning id,name`;
    return folder;
  },
  'DELETE folders/:folder': async c => {
    const user = await me();
    const [folder] = await sql`select workspace_id from loop.folders where id=${uuid(c.params.folder)}`;
    if (!folder) throw new Fail(404, 'Not found');
    await adminOf(folder.workspace_id, user);
    await sql`delete from loop.folders where id=${c.params.folder}`;
  },
};
