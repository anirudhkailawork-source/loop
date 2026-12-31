'use client';
import { useEffect, useState } from 'react';
import { call } from '@/lib/call';
import { Copy, Dialog, useAct } from '../bits';
import type { W } from '../watch/use-watch';

const localISO = (d: string) => {
  const x = new Date(d);
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export function Links({ w }: { w: W }) {
  const v = w.data.video,
    [d, set] = useState<any>(null),
    [edit, setEdit] = useState<any>(null),
    { busy, error, act } = useAct(),
    load = () => call(`videos/${v.id}/insights`).then(set);
  useEffect(() => {
    void act(load);
    const t = setInterval(() => void load().catch(() => {}), 10000);
    return () => clearInterval(t);
  }, [v.id]);
  if (!d) return <p className="dim">{error || 'Loading…'}</p>;
  const url = (l: any) => `${location.origin}/s/${l.token}`;
  return (
    <div className="stack">
      <label className="c card">
        <input
          type="checkbox"
          checked={v.visibility === 'workspace'}
          onChange={e =>
            act(async () => {
              await call(`videos/${v.id}`, 'PATCH', { visibility: e.target.checked ? 'workspace' : 'private' });
              await w.refresh();
            })
          }
        />
        <span>Everyone in my workspace can watch</span>
      </label>
      {d.links.map((l: any) => {
        const off = l.revoked_at || (l.expires_at && new Date(l.expires_at) < new Date());
        return (
          <div className="card stack tight" key={l.id} style={off ? { opacity: 0.65 } : undefined}>
            <div className="row between">
              <h3>{l.label}</h3>
              <span className="small dim num">
                {l.views}
                {l.max_views ? ` of ${l.max_views}` : ''} {l.views === 1 ? 'view' : 'views'}
              </span>
            </div>
            <p className="small dim">
              {[
                l.revoked_at
                  ? 'Turned off'
                  : off
                    ? 'Expired'
                    : l.expires_at
                      ? `Ends ${new Date(l.expires_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`
                      : 'No end date',
                l.locked && 'password',
                l.ask_name && 'asks for a name',
                !l.allow_comments && 'no comments',
                l.allow_download && 'can download',
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
            <div className="row">
              {!off && (
                <>
                  <Copy text={url(l)} className="btn sm ink">
                    Copy link
                  </Copy>
                  <Copy
                    text={`<iframe src="${location.origin}/embed/${l.token}" width="720" height="480" style="border:0" allow="fullscreen"></iframe>`}
                  >
                    Embed
                  </Copy>
                </>
              )}
              <button className="btn sm" onClick={() => setEdit(l)}>
                Rules
              </button>
              <button
                className="btn sm plain"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    await call(`links/${l.id}`, 'PATCH', { revoked: !l.revoked_at });
                    await load();
                  })
                }
              >
                {l.revoked_at ? 'Turn on' : 'Turn off'}
              </button>
            </div>
          </div>
        );
      })}
      <button className="btn" onClick={() => setEdit({ label: '', allow_comments: true })}>
        New link for someone
      </button>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Link rules' : 'New link'}>
        {edit && (
          <form
            className="stack"
            onSubmit={e => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                pw = f.get('password') as string,
                ex = f.get('expires') as string,
                mx = f.get('max') as string,
                on = (k: string) => f.get(k) === 'on';
              void act(async () => {
                const b: any = {
                  label: f.get('label'),
                  expires_at: ex ? new Date(ex).toISOString() : null,
                  max_views: mx ? Number(mx) : null,
                  ask_name: on('ask_name'),
                  allow_comments: on('allow_comments'),
                  allow_download: on('allow_download'),
                };
                if (pw) b.password = pw;
                else if (on('unlock')) b.password = null;
                await call(edit.id ? `links/${edit.id}` : `videos/${v.id}/links`, edit.id ? 'PATCH' : 'POST', b);
                setEdit(null);
                await load();
              });
            }}
          >
            <label className="f">
              Who is it for?
              <input name="label" required maxLength={60} defaultValue={edit.label} placeholder="Acme, design review" autoFocus />
            </label>
            <label className="f">
              {edit.locked ? 'New password (leave empty to keep the old one)' : 'Password (optional)'}
              <input name="password" type="password" minLength={6} maxLength={100} autoComplete="new-password" />
            </label>
            {edit.locked && (
              <label className="c">
                <input type="checkbox" name="unlock" />
                Remove the password
              </label>
            )}
            <label className="f">
              Stops working on (optional)
              <input name="expires" type="datetime-local" defaultValue={edit.expires_at ? localISO(edit.expires_at) : ''} />
            </label>
            <label className="f">
              Most views allowed (optional)
              <input name="max" type="number" min={1} max={100000} defaultValue={edit.max_views ?? ''} />
            </label>
            <label className="c">
              <input type="checkbox" name="ask_name" defaultChecked={edit.ask_name} />
              Ask for a name before watching
            </label>
            <label className="c">
              <input type="checkbox" name="allow_comments" defaultChecked={edit.allow_comments} />
              Allow comments
            </label>
            <label className="c">
              <input type="checkbox" name="allow_download" defaultChecked={edit.allow_download} />
              Allow download
            </label>
            {error && (
              <p className="err" role="alert">
                {error}
              </p>
            )}
            <button className="btn rec" disabled={busy}>
              Save
            </button>
          </form>
        )}
      </Dialog>
    </div>
  );
}
