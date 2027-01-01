'use client';
import { call } from '@/lib/call';
import type { ShareLink } from '@/lib/types';
import { useAct } from '../bits';

const localISO = (d: string) => {
  const x = new Date(d);
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
/** The rules of one link, new or existing. */
export function LinkForm({ link, video, onSaved }: { link: ShareLink | 'new'; video: string; onSaved: () => Promise<void> }) {
  const { busy, error, act } = useAct();
  const old = link === 'new' ? null : link;
  return (
    <form
      className="stack"
      onSubmit={e => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const pw = f.get('password') as string;
        const ex = f.get('expires') as string;
        const mx = f.get('max') as string;
        const on = (k: string) => f.get(k) === 'on';
        void act(async () => {
          const b: Record<string, unknown> = {
            label: f.get('label'),
            expires_at: ex ? new Date(ex).toISOString() : null,
            max_views: mx ? Number(mx) : null,
            ask_name: on('ask_name'),
            allow_comments: on('allow_comments'),
            allow_download: on('allow_download'),
          };
          if (pw) b.password = pw;
          else if (on('unlock')) b.password = null;
          await call(old ? `links/${old.id}` : `videos/${video}/links`, old ? 'PATCH' : 'POST', b);
          await onSaved();
        });
      }}
    >
      <label className="f">
        Who is it for?
        <input name="label" required maxLength={60} defaultValue={old?.label} placeholder="Acme, design review" autoFocus />
      </label>
      <label className="f">
        {old?.locked ? 'New password (leave empty to keep the old one)' : 'Password (optional)'}
        <input name="password" type="password" minLength={6} maxLength={100} autoComplete="new-password" />
      </label>
      {old?.locked && (
        <label className="c">
          <input type="checkbox" name="unlock" />
          Remove the password
        </label>
      )}
      <label className="f">
        Stops working on (optional)
        <input name="expires" type="datetime-local" defaultValue={old?.expires_at ? localISO(old.expires_at) : ''} />
      </label>
      <label className="f">
        Most views allowed (optional)
        <input name="max" type="number" min={1} max={100000} defaultValue={old?.max_views ?? ''} />
      </label>
      <label className="c">
        <input type="checkbox" name="ask_name" defaultChecked={old?.ask_name} />
        Ask for a name before watching
      </label>
      <label className="c">
        <input type="checkbox" name="allow_comments" defaultChecked={old?.allow_comments ?? true} />
        Allow comments
      </label>
      <label className="c">
        <input type="checkbox" name="allow_download" defaultChecked={old?.allow_download} />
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
  );
}
