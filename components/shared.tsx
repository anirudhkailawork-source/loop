'use client';
import { useCallback, useEffect, useState } from 'react';
import { call } from '@/lib/call';
import { Logo, useAct } from './bits';
import { Outcome, Owed, Player, Side, useWatch, type Data } from './watch';
export function Shared({ token, embed }: { token: string; embed: boolean }) {
  const [s, set] = useState<{ k: string; data: Data } | null>(null), [need, setNeed] = useState(''), [askName, setAskName] = useState(false), [error, setError] = useState(''), { busy, act, error: formError } = useAct();
  const open = useCallback(async (b: object) => { const r = await call(`s/${token}/open`, 'POST', b); if (r.need) { setNeed(r.need); setAskName(!!r.ask_name); return; } const data = await call<Data>(`watch/${r.video}?k=${r.key}`); set({ k: r.key, data }); if (!embed) document.title = `${data.video.title} | Loop`; }, [token, embed]);
  useEffect(() => { let on = true; const t = setTimeout(() => { if (on) open({}).catch(e => setError(e.message)); }, 0); return () => { on = false; clearTimeout(t); }; }, [open]);
  useEffect(() => { if (need !== 'wait') return; const t = setInterval(() => { open({}).catch(e => { setError(e.message); setNeed(''); }); }, 6000); return () => clearInterval(t); }, [need, open]);
  if (s) return embed ? <Embedded k={s.k} data={s.data} /> : <Watching k={s.k} data={s.data} />;
  return <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}><div className="stack" style={{ width: 'min(400px,100%)' }}><Logo href="/" />
    {error ? <><h1 className="big" style={{ fontSize: 44 }}>You can’t watch this</h1><p>{error}</p><p className="dim">Ask the person who sent it for a new link.</p></> : need === 'wait' ? <><h1 className="big" style={{ fontSize: 44 }}>Almost ready</h1><p>This video is still being recorded or saved. It opens here by itself.</p></> : need ? <form className="stack" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget), b: any = {}; for (const [k, v] of f) if (v) b[k] = v; void act(() => open(b)); }}><h1 className="big" style={{ fontSize: 44 }}>{need === 'password' ? 'This one is locked' : 'Who is watching?'}</h1>
      {need === 'password' && <label className="f">Password<input name="password" type="password" required autoFocus /></label>}{askName && <label className="f">Your name<input name="name" required maxLength={60} autoFocus={need === 'name'} /></label>}{askName && <p className="small dim">The sender will see your name and how much you watched.</p>}{formError && <p className="err" role="alert">{formError}</p>}<button className="btn rec" disabled={busy}>Watch</button></form> : <p className="dim">Opening…</p>}</div></main>;
}
function Embedded({ k, data }: { k: string; data: Data }) { const w = useWatch(data, k); return <Player w={w} canAnswer />; }
function Watching({ k, data }: { k: string; data: Data }) {
  const w = useWatch(data, k), v = w.data.video;
  return <><header className="top between"><Logo href="/" /><span className="small dim">The sender can see that you watched</span></header><main className="wrap"><div className="watch"><div className="stack"><Outcome v={v} /><Owed w={w} /><Player w={w} canAnswer /><div className="row between"><h1 style={{ fontSize: 26, lineHeight: 1.2 }}>{v.title}</h1>{w.data.can_download && <a className="btn sm" href={`/api/watch/${v.id}/download?k=${k}`}>Download</a>}</div>{v.description && <p style={{ whiteSpace: 'pre-wrap' }}>{v.description}</p>}</div><aside className="panel"><Side w={w} /></aside></div></main></>;
}
