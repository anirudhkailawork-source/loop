import { Studio } from '@/components/studio/studio';
import { Gate } from '@/components/forms';
import { sql } from '@/server/db';
export const metadata = { title: 'You were asked for a video', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [r] =
    await sql`select r.title,r.message,u.name from loop.requests r join loop.users u on u.id=r.owner_id where r.token=${token} and r.closed_at is null and r.expires_at>now()`;
  if (!r)
    return (
      <Gate line="All done here">
        <div className="box">
          <h1>This request is closed</h1>
          <p>Ask the person who sent it for a new link.</p>
        </div>
      </Gate>
    );
  return <Studio request={{ token, title: r.title, message: r.message, from: r.name }} />;
}
