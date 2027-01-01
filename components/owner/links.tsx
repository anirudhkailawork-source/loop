'use client';
import { useCallback, useEffect, useState } from 'react';
import { call } from '@/lib/call';
import type { Insights, ShareLink } from '@/lib/types';
import { Copy, Dialog, useAct } from '../bits';
import { LinkForm } from './link-form';
import type { W } from '../watch/use-watch';

/** Every link to this video, how often it was opened, and its rules. */
export function Links({ w }: { w: W }) {
  const v = w.data.video;
  const [d, set] = useState<Insights | null>(null);
  const [edit, setEdit] = useState<ShareLink | 'new' | null>(null);
  const { busy, error, setError, act } = useAct();
  const load = useCallback(() => call<Insights>(`videos/${v.id}/insights`).then(set), [v.id]);
  useEffect(() => {
    load().catch(e => setError(e.message));
    const t = setInterval(() => void load().catch(() => {}), 10000);
    return () => clearInterval(t);
  }, [load, setError]);
  if (!d) return <p className="dim">{error || 'Loading…'}</p>;
  const url = (l: ShareLink) => `${location.origin}/s/${l.token}`;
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
      {d.links.map(l => {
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
            <div className="row link-tools">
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
      <button className="btn" onClick={() => setEdit('new')}>
        New link for someone
      </button>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'New link' : 'Link rules'}>
        {edit && (
          <LinkForm
            link={edit}
            video={v.id}
            onSaved={async () => {
              setEdit(null);
              await load();
            }}
          />
        )}
      </Dialog>
    </div>
  );
}
