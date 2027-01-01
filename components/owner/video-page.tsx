'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { call } from '@/lib/call';
import type { Cover } from '@/lib/edit';
import { Copy, Logo, useAct } from '../bits';
import { Answers } from './answers';
import { asText } from './as-text';
import { CoverDrawing } from './cover-drawing';
import { Edit } from './edit';
import { Links } from './links';
import { Names } from './names';
import { Views } from './views';
import { Menu } from '../menu';
import { Icon } from '../watch/icon';
import { Outcome } from '../watch/outcome';
import { Player } from '../watch/player';
import { Talk } from '../watch/talk';
import type { Insights, ShareLink, Watched } from '@/lib/types';
import { useWatch, type W } from '../watch/use-watch';
type Panel = 'share' | 'views' | 'edit';
const PANELS: Record<Panel, string> = { share: 'Links', views: 'Views', edit: 'Edit video' };

export function VideoPage({ first, space, fresh }: { first: Watched; space: string; fresh?: boolean }) {
  const [view, setView] = useState<string | null>(null);
  const w = useWatch(first, undefined, view);
  const { video: v, owner } = w.data;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [covers, setCovers] = useState<Cover[]>([]);
  const [ready, setReady] = useState(!!fresh);
  const sharing = useSharing(w, panel);
  const token = sharing.open ? sharing.link.token : '';
  const edit = () => {
    setPanel('edit');
    scrollTo({ top: 0, behavior: 'smooth' }); // you cannot cover what you cannot see
  };
  const now = () => (w.video.current?.currentTime || 0) * 1000;

  useEffect(() => {
    if (fresh) history.replaceState(null, '', location.pathname);
  }, [fresh]);
  useEffect(() => {
    document.title = `${v.title} | Loop`;
  }, [v.title]);
  useEffect(() => {
    if (!owner)
      void call<{ view: string | null }>(`videos/${v.id}/open`, 'POST', {})
        .then(r => setView(r.view))
        .catch(() => {});
  }, [owner, v.id]);

  const overlay =
    panel === 'edit' && (drawing || covers.length > 0) ? (
      <CoverDrawing
        w={w}
        covers={covers}
        drawing={drawing}
        now={now}
        onDraw={c => {
          setCovers([...covers, c]);
          setDrawing(false);
        }}
      />
    ) : ready && sharing.link ? (
      <LinkReady
        sharing={sharing}
        onWatch={() => {
          setReady(false);
          void w.video.current?.play().catch(() => {});
        }}
      />
    ) : null;

  return (
    <div className="theatre" data-panel={!!panel}>
      <header className="top between">
        <Logo href={`/w/${space}`} />
        <div className="row">
          {sharing.link && !ready && <WhoSees sharing={sharing} />}
          {token && !ready && (
            <Copy text={() => shareLink(token)} className="btn ink">
              <Icon name="link" size={18} />
              Copy link
            </Copy>
          )}
          <Menu label="More">
            {owner && <button onClick={() => setPanel('share')}>Links and rules</button>}
            {owner && <button onClick={() => setPanel('views')}>Who watched</button>}
            {owner && <button onClick={() => edit()}>Trim or cover</button>}
            {owner && <Link href={`/record?again=${v.id}`}>Record a new take</Link>}
            {w.data.can_download && <a href={`/api/watch/${v.id}/download`}>Download</a>}
            <Copy text={() => asText(w.data)} className="">
              Copy as text
            </Copy>
          </Menu>
        </div>
      </header>
      <main>
        <Player w={w} cover={!owner} canAnswer={!owner} registered={!!view} overlay={overlay} />
        <div className="below">
          <section>
            {owner ? (
              <Names key={v.updated_at} w={w} />
            ) : (
              <>
                <h1>{v.title}</h1>
                {v.description && <p className="about">{v.description}</p>}
              </>
            )}
            <Outcome v={v} />
            <Talk w={w} />
          </section>
          {owner && (
            <aside>
              <Answers w={w} now={now} />
            </aside>
          )}
        </div>
      </main>
      {panel && (
        <aside className="drawer" aria-label={PANELS[panel]}>
          <div className="row between">
            <h2>{PANELS[panel]}</h2>
            <button
              className="round"
              aria-label="Close"
              onClick={() => {
                setPanel(null);
                setDrawing(false);
              }}
            >
              <Icon name="close" />
            </button>
          </div>
          {panel === 'edit' ? (
            <Edit w={w} now={now} space={space} covers={covers} setCovers={setCovers} drawing={drawing} setDrawing={setDrawing} />
          ) : panel === 'share' ? (
            <Links w={w} />
          ) : (
            <Views id={v.id} length={v.duration_ms} />
          )}
        </aside>
      )}
    </div>
  );
}

const shareLink = (token: string) => `${location.origin}/s/${token}`;

const expired = (l: ShareLink) => !!l.expires_at && new Date(l.expires_at) < new Date();
const works = (l: ShareLink) => !l.revoked_at && !expired(l);

/** Who can watch. Public while any link works. Private turns off every link, so an older one cannot let anybody in. */
function useSharing(w: W, panel: Panel | null) {
  const { video: v, owner } = w.data;
  const [links, setLinks] = useState<ShareLink[]>([]);
  const load = useCallback(() => call<Insights>(`videos/${v.id}/insights`).then(d => setLinks(d.links)), [v.id]);
  useEffect(() => {
    if (owner && panel !== 'share') void load().catch(() => {}); // the links may have changed in that panel
  }, [owner, panel, load]);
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

function WhoSees({ sharing: { open, setPublic } }: { sharing: Sharing }) {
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
function LinkReady({ sharing, onWatch }: { sharing: Sharing; onWatch: () => void }) {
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
