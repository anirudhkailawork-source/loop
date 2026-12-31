import { redirect } from 'next/navigation';
import { signedIn } from '@/server/pages';
import { sql } from '@/server/db';
export default async function Page() {
  const u = await signedIn('/home');
  const [w] = await sql`select workspace_id id from loop.members where user_id=${u.id} order by created_at limit 1`;
  redirect(w ? `/w/${w.id}` : '/login');
}
