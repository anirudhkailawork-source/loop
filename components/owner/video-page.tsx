'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { call } from '@/lib/call';
import type { Cover } from '@/lib/edit';
import { Copy, Logo } from '../bits';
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
import type { Insights, Watched } from '@/lib/types';
import { useWatch } from '../watch/use-watch';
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
  const token = useMainLink(v.id, owner);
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
    ) : ready && token ? (
      <LinkReady
        token={token}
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

/** The first link that still works. */
function useMainLink(id: string, owner: boolean) {
  const [token, setToken] = useState('');
  useEffect(() => {
    if (owner)
      void call<Insights>(`videos/${id}/insights`)
        .then(d => setToken(d.links.find(l => !l.revoked_at)?.token ?? ''))
        .catch(() => {});
  }, [id, owner]);
  return token;
}

/** Right after recording there is one thing to do: send it. */
function LinkReady({ token, onWatch }: { token: string; onWatch: () => void }) {
  return (
    <div className="ask world link-ready">
      <h2 className="big">
        Your link
        <br />
        is <em>ready.</em>
      </h2>
      <div className="link-line">
        <input readOnly aria-label="Link" value={shareLink(token)} onFocus={e => e.target.select()} />
        <Copy text={() => shareLink(token)} className="btn ink">
          Copy link
        </Copy>
      </div>
      <button className="ask-later" onClick={onWatch}>
        Watch it first
      </button>
    </div>
  );
}
