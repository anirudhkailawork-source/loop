import { Gate, Join } from '@/components/forms';
import { signedIn } from '@/server/pages';
import { sql } from '@/server/db';
export const metadata = { title: 'Join a workspace', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await signedIn(`/join/${token}`);
  const [w] = await sql`select name from loop.workspaces where invite_token=${token}`;
  return (
    <Gate
      line={
        <>
          Better
          <br />
          together
        </>
      }
    >
      {w ? (
        <Join token={token} name={w.name} />
      ) : (
        <div className="box">
          <h1>This invite has ended</h1>
          <p>Ask a workspace admin for a new one.</p>
        </div>
      )}
    </Gate>
  );
}
