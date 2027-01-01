import 'server-only';
import { z } from 'zod';
import { Fail, limit } from '../access';
import { checkPassword, endSession, hashPassword, sha, startSession } from '../auth';
import { local, sql } from '../db';
import { body, ip, me, text, type Routes } from '../http';
import { emptyTrash, posterPath } from '../storage';
import { trashAsset } from '../uploads';

const credentials = z.object({
  email: z
    .email()
    .max(200)
    .transform(s => s.toLowerCase()),
  password: z.string().min(10, 'use at least 10 characters').max(200),
});

/** Signing up, in and out, and changing or deleting an account. */
export const accounts: Routes = {
  'POST auth/signup': async c => {
    const input = await body(c, credentials.extend({ name: text(60) }));
    await limit(`signup:${ip(c)}`, local ? 1000 : 40, 3600); // a whole office can share one address
    const hash = await hashPassword(input.password);
    const user = await sql.begin(async tx => {
      const [user] =
        await tx`insert into loop.users(email,name,password) values(${input.email},${input.name},${hash}) on conflict(email) do nothing returning id`;
      if (!user) throw new Fail(409, 'That email already has an account. Sign in instead.');
      const [w] =
        await tx`insert into loop.workspaces(name,owner_id) values(${`${input.name.split(' ')[0]}'s workspace`},${user.id}) returning id`;
      await tx`insert into loop.members values(${w.id},${user.id},'owner')`;
      return user;
    });
    await startSession(user.id);
  },
  'POST auth/login': async c => {
    const input = await body(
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
    await limit(`login:${sha(input.email).slice(0, 24)}`, 10, 900);
    const [user] = await sql`select id,password from loop.users where email=${input.email}`;
    if (!(await checkPassword(input.password, user?.password))) throw new Fail(401, 'Email or password is wrong');
    await startSession(user.id);
  },
  'POST auth/logout': async () => {
    await endSession();
  },
  'POST auth/password': async c => {
    const user = await me();
    const input = await body(
      c,
      z.object({ current: z.string().max(200), next: z.string().min(10, 'use at least 10 characters').max(200) }),
    );
    await limit(`pw:${user.id}`, 8, 900);
    const [row] = await sql`select password from loop.users where id=${user.id}`;
    if (!(await checkPassword(input.current, row.password))) throw new Fail(401, 'Your current password is wrong');
    const hash = await hashPassword(input.next);
    await sql`update loop.users set password=${hash} where id=${user.id}`;
    await sql`delete from loop.sessions where user_id=${user.id}`;
    await startSession(user.id);
  },
  'PATCH account': async c => {
    const user = await me();
    const input = await body(c, z.object({ name: text(60) }));
    await sql`update loop.users set name=${input.name} where id=${user.id}`;
  },
  'DELETE account': async c => {
    const user = await me();
    const input = await body(c, z.object({ password: z.string().max(200) }));
    await limit(`pw:${user.id}`, 8, 900);
    const [row] = await sql`select password from loop.users where id=${user.id}`;
    if (!(await checkPassword(input.password, row?.password))) throw new Fail(401, 'Your password is wrong');
    await sql.begin(async tx => {
      // Locked first, so nobody can join a workspace while it is being removed.
      await tx`select id from loop.workspaces where owner_id=${user.id} for update`;
      const [others] =
        await tx`select w.name from loop.workspaces w join loop.members m on m.workspace_id=w.id where w.owner_id=${user.id} and m.user_id<>${user.id} limit 1`;
      if (others) throw new Fail(409, `Other people still use ${others.name}. Remove them from it first, then delete your account.`);
      for (const a of await tx`select s.id,s.video_id from loop.assets s join loop.videos v on v.id=s.video_id join loop.workspaces w on w.id=v.workspace_id where v.owner_id=${user.id} or w.owner_id=${user.id}`) {
        await tx`insert into loop.trash(path) values(${posterPath(a.video_id, a.id)}) on conflict do nothing`;
        await trashAsset(tx, a.id);
      }
      await tx`delete from loop.users where id=${user.id}`;
    });
    await endSession();
    await emptyTrash().catch(e => console.error('trash', e));
  },
};
