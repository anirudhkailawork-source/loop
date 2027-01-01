'use client';
import { useCallback, useEffect, useState } from 'react';
import { call } from '@/lib/call';
import type { Insights, ShareLink } from '@/lib/types';
import { Copy, useAct } from '../bits';
import type { W } from '../watch/use-watch';

export const shareLink = (token: string) => `${location.origin}/s/${token}`;

const expired = (l: ShareLink) => !!l.expires_at && new Date(l.expires_at) < new Date();
const works = (l: ShareLink) => !l.revoked_at && !expired(l);

/**
 * Who can watch. Public while any link works. Private turns off every link, so an older one cannot let anybody in.
 * `changing` is true while the links are edited in their own panel: it looks again afterwards.
 */
export function useSharing(w: W, changing: boolean) {
  const { video: v, owner } = w.data;
  const [links, setLinks] = useState<ShareLink[]>([]);
  const load = useCallback(() => call<Insights>(`videos/${v.id}/insights`).then(d => setLinks(d.links)), [v.id]);
  useEffect(() => {
    if (owner && !changing) void load().catch(() => {});
  }, [owner, changing, load]);
  const link = links.find(works) ?? links[0];
  const setPublic = async (on: boolean) => {
    if (on) await call(`links/${link.id}`, 'PATCH', { revoked: false, ...(expired(link) && { expires_at: null }) });
    else {
      await Promise.all(links.filter(l => !l.revoked_at).map(l => call(`links/${l.id}`, 'PATCH', { revoked: true })));
      if (v.visibility === 'workspace') {
        await call(`videos/${v.id}`, 'PATCH', { visibility: 'private' });
        await w.refresh();
      }
    }
    await load();
  };
  return { link, open: !!link && works(link), setPublic };
}
type Sharing = ReturnType<typeof useSharing>;

/** The switch between private and public. */
export function WhoSees({ sharing: { open, setPublic } }: { sharing: Sharing }) {
  const { busy, error, act } = useAct();
  return (
    <>
      <div className="slide" data-at={open ? 2 : 1} role="group" aria-label="Who can watch">
        <button aria-pressed={!open} disabled={busy} onClick={() => void act(() => setPublic(false))}>
          Private
        </button>
        <button aria-pressed={open} disabled={busy} onClick={() => void act(() => setPublic(true))}>
          Public
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

/** Right after recording: decide who may see it, then send it. */
export function LinkReady({ sharing, onWatch }: { sharing: Sharing; onWatch: () => void }) {
  const { link, open } = sharing;
  return (
    <div className="ask world link-ready">
      <h2 className="big">
        {open ? 'Your link' : 'Only you'}
        <br />
        {open ? (
          <>
            is <em>ready.</em>
          </>
        ) : (
          <em>can see it.</em>
        )}
      </h2>
      <WhoSees sharing={sharing} />
      <p>{open ? 'Anyone with the link can watch.' : 'The link is off. You can change this at any time.'}</p>
      <div className="slide link-ready-do">
        <button onClick={onWatch}>Preview</button>
        {open && (
          <>
            <a href={shareLink(link.token)} target="_blank" rel="noreferrer">
              Open
            </a>
            <Copy text={() => shareLink(link.token)} className="">
              Copy link
            </Copy>
          </>
        )}
      </div>
    </div>
  );
}
