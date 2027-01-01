import { Studio } from '@/components/studio/studio';
import { signedIn, orMissing } from '@/server/pages';
import { sql } from '@/server/db';
import { videoFor } from '@/server/access';
export const metadata = { title: 'Record' };
export default async function Page({ searchParams }: { searchParams: Promise<{ w?: string; again?: string; for?: string }> }) {
  const q = await searchParams;
  const u = await signedIn(q.for ? `/record?for=${encodeURIComponent(q.for)}` : '/record');
  const v = q.again ? await orMissing(videoFor(q.again, u, 'edit')) : null;
  const spaces =
    await sql`select w.id,w.name from loop.workspaces w join loop.members m on m.workspace_id=w.id where m.user_id=${u.id} order by m.created_at`;
  return (
    <Studio
      workspace={v?.workspace_id ?? spaces.find(s => s.id === q.w)?.id ?? spaces[0]?.id}
      again={v ? { id: v.id, title: v.title } : null}
      use={q.for}
    />
  );
}
