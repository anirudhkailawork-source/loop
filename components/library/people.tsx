import type { Member, Role, Workspace } from '@/lib/types';
import { Copy } from '../bits';
import { Face } from '../watch/face';

const ROLES: Record<Role, string> = { owner: 'Owner', admin: 'Admin', member: 'Member' };
type Props = { d: Workspace; admin: boolean; busy: boolean; change: (path: string, method: string, body?: object) => Promise<boolean> };

/** Who shares this workspace, and the link that lets others in. */
export function People({ d, admin, busy, change }: Props) {
  const base = `workspaces/${d.space.id}`;
  const remove = (m: Member) => {
    const self = m.id === d.me;
    if (
      !confirm(
        self
          ? 'Leave this workspace? Your share links here will stop working.'
          : `Remove ${m.name}? Their share links here will stop working.`,
      )
    )
      return;
    void change(`${base}/members/${m.id}`, 'DELETE').then(ok => {
      if (ok && self) location.href = '/home';
    });
  };
  return (
    <section className="panel">
      <div className="row between">
        <h1>{d.space.name}</h1>
        {admin &&
          (d.space.invite ? (
            <div className="row">
              <button className="btn plain" disabled={busy} onClick={() => void change(`${base}/invite`, 'POST', { on: false })}>
                Turn off invite
              </button>
              <Copy text={() => `${location.origin}/join/${d.space.invite}`} className="btn ink">
                Copy invite link
              </Copy>
            </div>
          ) : (
            <button className="btn ink" disabled={busy} onClick={() => void change(`${base}/invite`, 'POST', { on: true })}>
              Create invite link
            </button>
          ))}
      </div>
      <div className="people">
        {d.members.map((m: Member) => (
          <article key={m.id}>
            <Face name={m.name} size={48} />
            <p>
              <b>{m.name}</b>
              <span className="dim">{ROLES[m.role]}</span>
            </p>
            {m.role !== 'owner' && (
              <div>
                {d.role === 'owner' && (
                  <button
                    className="btn sm"
                    disabled={busy}
                    onClick={() => void change(`${base}/members/${m.id}`, 'PATCH', { role: m.role === 'admin' ? 'member' : 'admin' })}
                  >
                    {m.role === 'admin' ? 'Make member' : 'Make admin'}
                  </button>
                )}
                {(m.id === d.me || admin) && (
                  <button className="btn sm plain" disabled={busy} onClick={() => remove(m)}>
                    {m.id === d.me ? 'Leave' : 'Remove'}
                  </button>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
      {d.used > 0.7 && <p className="dim">{Math.round(d.used * 100)}% of your storage is used. Delete videos you no longer need.</p>}
    </section>
  );
}
