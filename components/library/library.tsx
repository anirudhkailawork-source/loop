'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { backup, type Unsent } from '@/lib/backup';
import { call } from '@/lib/call';
import type { VideoSummary, Workspace } from '@/lib/types';
import { Ic, Logo, useAct } from '../bits';
import { Menu } from '../menu';
import { Face } from '../watch/face';
import { Icon } from '../watch/icon';
import { Forms, type FormName } from './forms';
import { People } from './people';
import { Requests } from './requests';
import { VideoCard } from './video-card';

type View = 'videos' | 'requests' | 'people';
const VIEWS: Record<View, string> = { videos: 'Videos', requests: 'Requests', people: 'People' };
const FILTERS: Record<string, { name: string; has: (v: VideoSummary) => boolean }> = {
  all: { name: 'All', has: () => true },
  owed: { name: 'Waiting on you', has: v => !v.mine && v.owed > 0 && !v.closed_at },
  open: { name: 'Waiting on others', has: v => v.mine && v.asks > 0 && !v.closed_at },
  closed: { name: 'Decided', has: v => !!v.closed_at },
};
const REFRESH_MS = 20000;

export function Library({ first }: { first: Workspace }) {
  const [d, setData] = useState(first);
  const [view, setView] = useState<View>('videos');
  const [filter, setFilter] = useState('all');
  const [folder, setFolder] = useState('');
  const [find, setFind] = useState('');
  const [form, setForm] = useState<FormName | null>(null);
  const [unsent, setUnsent] = useState<Unsent[]>([]);
  const [saving, setSaving] = useState<{ id: string; p: number } | null>(null);
  const { busy, error, act } = useAct();

  const base = `workspaces/${d.space.id}`;
  const admin = d.role !== 'member';
  const me = d.members.find(m => m.id === d.me)?.name ?? 'You';
  const refresh = async () => setData(await call<Workspace>(base));
  const change = (path: string, method: string, body?: object) =>
    act(async () => {
      await call(path, method, body);
      await refresh();
    });

  useEffect(() => {
    void backup.list().then(setUnsent);
    const timer = setInterval(() => {
      if (!document.hidden)
        call<Workspace>(base)
          .then(setData)
          .catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [base]);

  const shown = useMemo(() => {
    const words = find.toLowerCase();
    return d.videos.filter(
      v =>
        FILTERS[filter].has(v) &&
        (!folder || v.folder_id === folder) &&
        `${v.title} ${v.words || ''} ${v.owner}`.toLowerCase().includes(words),
    );
  }, [d, filter, folder, find]);

  /** Sends what is still on this computer, then rebuilds a proper file from it. */
  const rescue = (v: VideoSummary) =>
    act(async () => {
      setSaving({ id: v.id, p: 0 });
      try {
        const kept = unsent.find(u => u.video === v.id);
        for (const piece of kept ? await backup.pieces(kept.asset) : []) {
          const r = await fetch(`/api/assets/${kept!.asset}/parts/${piece.i}?k=${kept!.key}`, {
            method: 'PUT',
            body: piece.data as BodyInit,
          });
          if (r.status === 409 || r.status === 401) break; // already complete
          if (!r.ok) throw new Error('The saved pieces could not be sent. Please try again.');
        }
        const { rebuild } = await import('@/lib/edit');
        await rebuild(v.id, {}, p => setSaving({ id: v.id, p }), kept?.extra || {});
        if (kept) await backup.clear(kept.asset);
        setUnsent(await backup.list());
        await refresh();
      } finally {
        setSaving(null);
      }
    });

  const record = `/record?w=${d.space.id}`;
  const count = (k: string) => d.videos.filter(FILTERS[k].has).length;

  return (
    <div className="theatre library">
      <header className="top between">
        <div className="row">
          <Logo />
          <nav className="pills" aria-label="Library">
            {(Object.keys(VIEWS) as View[]).map(k => (
              <button key={k} aria-current={view === k ? 'page' : undefined} onClick={() => setView(k)}>
                {VIEWS[k]}
              </button>
            ))}
          </nav>
        </div>
        <div className="row">
          <Menu
            label="Account"
            face={
              <>
                <Face name={me} size={34} />
                <span>{me}</span>
              </>
            }
          >
            {d.spaces
              .filter(s => s.id !== d.space.id)
              .map(s => (
                <a key={s.id} href={`/w/${s.id}`}>
                  Go to {s.name}
                </a>
              ))}
            {admin && <button onClick={() => setForm('name')}>Rename workspace</button>}
            <button onClick={() => setForm('space')}>New workspace</button>
            <button onClick={() => setForm('folder')}>New folder</button>
            <Link href="/account">Account settings</Link>
            <button
              onClick={() =>
                act(async () => {
                  await call('auth/logout', 'POST', {});
                  location.href = '/';
                })
              }
            >
              Sign out
            </button>
          </Menu>
          <Link className="btn rec" href={record}>
            <Ic n="rec" />
            Record
          </Link>
        </div>
      </header>

      <main>
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
        {view === 'requests' && (
          <Requests list={d.requests} onAsk={() => setForm('ask')} onClose={id => change(`requests/${id}/close`, 'POST', {})} />
        )}
        {view === 'people' && <People d={d} admin={admin} busy={busy} change={change} />}
        {view === 'videos' &&
          (d.videos.length === 0 ? (
            <FirstTime href={record} onAsk={() => setForm('ask')} />
          ) : (
            <>
              <section className="banner">
                <div>
                  <h1 className="big">{headline(count('owed'), count('open'))}</h1>
                  <button className="btn" onClick={() => setForm('ask')}>
                    Ask someone for a video
                  </button>
                </div>
                <label className="search">
                  <Icon name="search" />
                  <input
                    type="search"
                    placeholder="Search titles and speech"
                    aria-label="Search"
                    value={find}
                    onChange={e => setFind(e.target.value)}
                  />
                </label>
              </section>
              <section className="panel">
                <div className="tabs">
                  {Object.entries(FILTERS)
                    .filter(([k]) => k === 'all' || count(k) > 0)
                    .map(([k, f]) => (
                      <button
                        key={k}
                        aria-pressed={filter === k && !folder}
                        onClick={() => {
                          setFilter(k);
                          setFolder('');
                        }}
                      >
                        {f.name}
                        <span className="num">{count(k)}</span>
                      </button>
                    ))}
                  {d.folders.map(f => (
                    <button
                      key={f.id}
                      aria-pressed={folder === f.id}
                      onClick={() => {
                        setFolder(f.id);
                        setFilter('all');
                      }}
                    >
                      {f.name}
                    </button>
                  ))}
                  {folder && admin && (
                    <button
                      className="tab-end"
                      onClick={() => {
                        if (confirm('Delete this folder? The videos stay.'))
                          void change(`folders/${folder}`, 'DELETE').then(() => setFolder(''));
                      }}
                    >
                      Delete folder
                    </button>
                  )}
                </div>
                {shown.length === 0 && <p className="dim">Nothing here matches.</p>}
                <div className="grid">
                  {shown.map(v => (
                    <VideoCard
                      key={v.id}
                      v={v}
                      busy={busy}
                      progress={saving?.id === v.id ? saving!.p : null}
                      canRescue={v.pieces > 0 || unsent.some(u => u.video === v.id)}
                      onRescue={() => rescue(v)}
                      onDelete={() => change(`videos/${v.id}`, 'DELETE')}
                    />
                  ))}
                </div>
              </section>
            </>
          ))}
      </main>
      <Forms name={form} base={base} spaceName={d.space.name} onClose={() => setForm(null)} onDone={refresh} />
    </div>
  );
}

function headline(owed: number, open: number) {
  if (owed) return owed === 1 ? 'One video needs your answer' : `${owed} videos need your answer`;
  if (open) return open === 1 ? 'One loop is still open' : `${open} loops are still open`;
  return 'Every loop is closed';
}

function FirstTime({ href, onAsk }: { href: string; onAsk: () => void }) {
  return (
    <section className="first-time world">
      <h1 className="big">
        Send a video.
        <br />
        Get an <em>answer.</em>
      </h1>
      <div className="row">
        <Link className="btn large" href={href}>
          <Ic n="rec" />
          Record your first video
        </Link>
        <button className="btn large glass" onClick={onAsk}>
          Ask someone for one
        </button>
      </div>
    </section>
  );
}
