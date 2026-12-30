'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ago, call, clock } from '@/lib/call';
import { useAct } from './bits';
import { PixelRing } from './hero';
const PATH = { play: 'M8 5.5v13l11-6.5z', pause: 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z', sound: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM15 8.5a5 5 0 0 1 0 7M17.6 6a8.4 8.4 0 0 1 0 12', quiet: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5m0-5-5 5', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5' };
const Sign = ({ n, size = 21 }: { n: keyof typeof PATH; size?: number }) => { const solid = n === 'play' || n === 'pause'; return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden fill={solid ? 'currentColor' : 'none'} stroke={solid ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={PATH[n]} /></svg>; };
/** The moment after an answer: the ring closes, then the video carries on. */
function Answered({ left, onEnd }: { left: number; onEnd: () => void }) {
  const [shut, setShut] = useState(false), end = useRef(onEnd); end.current = onEnd;
  useEffect(() => { const a = setTimeout(() => setShut(true), 60), b = setTimeout(() => end.current(), 1700); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  return <div className="askbox world sent" role="status"><div className="demo"><PixelRing done={shut} /><p className="big">{left ? 'Got it' : 'All answered'}</p></div></div>;
}
export type Ask = { id: string; at_ms: number; kind: 'approve' | 'choice' | 'text'; prompt: string; options: string[] };
export type Data = { video: any; owner: boolean; can_comment: boolean; can_download: boolean; asks: Ask[]; answers: any[]; comments: any[]; reactions: { emoji: string; at_ms: number }[]; chapters: { id: string; at_ms: number; title: string }[] };
const FACES = ['👍', '❤️', '😂', '🎉', '🤔', '👀'], SPEEDS = [1, 1.25, 1.5, 1.75, 2, 0.75];

export function useWatch(first: Data, k?: string, view?: string | null) {
  const [data, set] = useState(first), [gone, setGone] = useState(''), id = first.video.id;
  const q = useCallback((extra = '') => { const p = new URLSearchParams(extra); if (k) p.set('k', k); if (view) p.set('view', view); const s = p.toString(); return s ? `?${s}` : ''; }, [k, view]);
  const refresh = useCallback(async () => { try { set(await call<Data>(`watch/${id}${q()}`)); } catch (e: any) { if ([401, 404, 410].includes(e.status)) setGone(e.message); } }, [id, q]);
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) void refresh(); }, 15000); return () => clearInterval(t); }, [refresh]);
  return { data, gone, refresh, q, id, video: useRef<HTMLVideoElement>(null) };
}
export type W = ReturnType<typeof useWatch>;

export function Player({ w, canAnswer, overlay }: { w: W; canAnswer: boolean; overlay?: React.ReactNode }) {
  const { data, video, q, id, refresh, gone } = w, v = data.video, D = Math.max(1, v.duration_ms);
  const box = useRef<HTMLDivElement>(null), [t, setT] = useState(0), [on, setOn] = useState(false), [speed, setSpeed] = useState(1), [cc, setCc] = useState(false), [skip, setSkip] = useState(false), [vol, setVol] = useState(true), [ask, setAsk] = useState<Ask | null>(null), [floats, setFloats] = useState<{ n: number; e: string; x: number }[]>([]), [bad, setBad] = useState(false), [tries, setTries] = useState(0), [thanks, setThanks] = useState<number | null>(null);
  const seen = useRef<string[]>(Array(100).fill('0')), sent = useRef(''), later = useRef(new Set<string>()), last = useRef(0);
  const answered = useMemo(() => new Set(data.answers.map(a => a.ask_id)), [data.answers]);
  const live = useRef({ data, answered, skip }); live.current = { data, answered, skip };
  const src = `/api/watch/${id}/media${q(`v=${encodeURIComponent(v.updated_at)}${tries ? `&r=${tries}` : ''}`)}`; // a new address each time, so the browser cannot wait on the stuck request
  const wants = useRef(false), again = () => { const x = video.current; wants.current ||= !!x && !x.paused; setBad(false); setTries(n => n + 1); };
  useEffect(() => { // now and then a request hangs without an error: ask again after 5, 8 and 12 seconds, then say so
    const n = tries % 4, i = setTimeout(() => { const x = video.current; if (!x || x.readyState > 0 || x.networkState !== 2 /* some phones wait for a tap */) return; if (n < 3) again(); else setBad(true); }, [5000, 8000, 12000, 15000][n]);
    return () => clearTimeout(i);
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  const seek = (ms: number) => { const x = video.current; if (x) { x.currentTime = Math.min(ms, D - 50) / 1000; last.current = x.currentTime * 1000; setT(last.current); } };
  const toggle = () => { const x = video.current; if (!x || ask || thanks !== null) return; if (x.paused) void x.play().catch(() => {}); else x.pause(); };
  useEffect(() => { // runs on every frame so a question stops the video at the right moment
    let f = 0; const tick = () => { f = requestAnimationFrame(tick); const x = video.current; if (!x) return; const now = x.currentTime * 1000; if (x.paused && Math.abs(now - last.current) < 1) return; setT(now); const from = last.current; last.current = now; if (x.paused || x.seeking) return;
      seen.current[Math.min(99, Math.floor((now / D) * 100))] = '1'; const L = live.current;
      if (canAnswer && !L.data.video.closed_at && now >= from && now - from < 1500) { const hit = L.data.asks.find(a => !L.answered.has(a.id) && !later.current.has(a.id) && Math.min(a.at_ms, D - 120) >= from && Math.min(a.at_ms, D - 120) <= now + 20); if (hit) { x.pause(); setAsk(hit); return; } }
      if (L.skip) { const s = L.data.video.quiet.find((s: any) => now >= s.at && now < s.end - 300); if (s && !L.data.asks.some(a => a.at_ms > now && a.at_ms < s.end)) x.currentTime = s.end / 1000; }
    }; f = requestAnimationFrame(tick); return () => cancelAnimationFrame(f);
  }, [D, canAnswer, video]);
  useEffect(() => { const send = () => { const s = seen.current.join(''); if (data.owner || s === sent.current || !s.includes('1')) return; sent.current = s; void fetch(`/api/watch/${id}/progress${q()}`, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ watched: s }) }).catch(() => { sent.current = ''; }); }; const i = setInterval(send, 5000); addEventListener('pagehide', send); return () => { clearInterval(i); removeEventListener('pagehide', send); send(); }; }, [id, q, data.owner]);
  useEffect(() => { const key = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,textarea,select,button,a,dialog')) return; const x = video.current; if (!x) return; if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); } else if (e.key === 'ArrowRight') seek(x.currentTime * 1000 + 5000); else if (e.key === 'ArrowLeft') seek(x.currentTime * 1000 - 5000); else if (e.key === 'f') void full(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); });
  const full = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await box.current?.requestFullscreen(); } catch { /* not allowed here */ } };
  const drag = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.firstElementChild!.getBoundingClientRect(); seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * D); };
  const react = (e: string) => { const n = Math.random(); setFloats(f => [...f, { n, e, x: 20 + Math.random() * 60 }]); setTimeout(() => setFloats(f => f.filter(y => y.n !== n)), 1700); void call(`watch/${id}/reactions${q()}`, 'POST', { emoji: e, at_ms: Math.round(t) }).then(refresh).catch(() => {}); };
  const line = cc ? v.transcript.find((l: any) => t >= l.at && t <= l.end + 300) : null;
  return <div className="player" ref={box} style={{ '--ar': `${v.width || 16}/${v.height || 9}` } as any}>
    <video ref={video} src={src} poster={v.has_poster ? `/api/watch/${id}/poster${q(`v=${encodeURIComponent(v.updated_at)}`)}` : undefined} playsInline preload="metadata" muted={!vol} onClick={toggle} onPlay={() => { setOn(true); setBad(false); }} onPause={() => setOn(false)} onError={() => { setBad(true); void refresh(); }} onLoadedMetadata={e => { const x = e.currentTarget; x.playbackRate = speed; setBad(false); if (wants.current) { wants.current = false; void x.play().catch(() => {}); } }} />
    {line && <div className="capt"><span>{line.text}</span></div>}{floats.map(f => <span key={f.n} className="float" style={{ left: `${f.x}%` }}>{f.e}</span>)}
    {(gone || bad) && <div className="askbox"><div style={{ textAlign: 'center' }}><h2 className="big">{gone ? 'This video has stopped' : 'The video did not load'}</h2><p>{gone || 'Check your connection, then try again.'}</p>{!gone && <button className="btn sm" style={{ marginTop: 12, color: 'var(--ink)' }} onClick={() => { wants.current = false; setTries(n => n - (n % 4) + 4); setBad(false); }}>Try again</button>}</div></div>}
    {ask && !gone && <Question ask={ask} w={w} onDone={x => { later.current.add(ask.id); /* never ask twice, even before the saved answer comes back */ setAsk(null); const go = () => { setThanks(null); void video.current?.play().catch(() => {}); }; if (x === 'later') { go(); return; } setThanks(data.asks.filter(a => a.id !== ask.id && !answered.has(a.id)).length); void refresh(); }} />}{thanks !== null && !gone && <Answered left={thanks} onEnd={() => { setThanks(null); void video.current?.play().catch(() => {}); }} />}
    {!on && !ask && thanks === null && !gone && !bad && !overlay && <button className="bigplay" onClick={toggle} aria-label="Play video"><Sign n="play" size={38} /></button>}{overlay}
    <div className="line" onPointerDown={e => { if ((e.target as HTMLElement).closest('.m')) return; e.currentTarget.setPointerCapture(e.pointerId); drag(e); }} onPointerMove={e => { if (e.buttons && e.currentTarget.hasPointerCapture(e.pointerId)) drag(e); }}><div className="rail" role="slider" tabIndex={0} aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(D / 1000)} aria-valuenow={Math.round(t / 1000)} aria-valuetext={clock(t)} onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.stopPropagation(); seek(t + (e.key === 'ArrowRight' ? 5000 : -5000)); } }}><i style={{ width: `${Math.min(100, (t / D) * 100)}%` }} />{skip && v.quiet.map((s: any, i: number) => <u key={i} style={{ left: `${(s.at / D) * 100}%`, width: `${((s.end - s.at) / D) * 100}%` }} />)}
      {data.chapters.map(c => <button key={c.id} className="m ch" style={{ left: `${(c.at_ms / D) * 100}%` }} title={c.title} aria-label={`Chapter: ${c.title}`} onClick={() => seek(c.at_ms)} />)}{data.comments.filter(c => !c.parent_id).map(c => <button key={c.id} className="m co" style={{ left: `${(c.at_ms / D) * 100}%` }} aria-label={`Comment by ${c.author} at ${clock(c.at_ms)}`} onClick={() => seek(c.at_ms)} />)}
      {data.asks.map(a => <button key={a.id} className={`m ask ${answered.has(a.id) ? 'y' : ''}`} style={{ left: `${Math.min(99.5, (a.at_ms / D) * 100)}%` }} title={a.prompt} aria-label={`Question at ${clock(a.at_ms)}: ${a.prompt}`} onClick={() => { seek(a.at_ms); if (canAnswer && !v.closed_at) { video.current?.pause(); setAsk(a); } }} />)}</div></div>
    <div className="ctl"><button onClick={toggle} aria-label={on ? 'Pause' : 'Play'} data-play><Sign n={on ? 'pause' : 'play'} /></button><span className="num small" style={{ padding: '0 8px' }}>{clock(t)} / {clock(D)}</span><span className="grow" />
      {data.can_comment && FACES.map(e => <button key={e} onClick={() => react(e)} aria-label={`React ${e}`}>{e}</button>)}
      <button onClick={() => { const n = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; setSpeed(n); if (video.current) video.current.playbackRate = n; }} aria-label="Playback speed">{speed}×</button>
      {v.quiet.length > 0 && <button className={skip ? 'on' : ''} aria-pressed={skip} onClick={() => setSkip(!skip)}>Skip silences</button>}{v.transcript.length > 0 && <button className={cc ? 'on' : ''} aria-pressed={cc} onClick={() => setCc(!cc)}>Captions</button>}<button onClick={() => setVol(!vol)} aria-pressed={!vol} aria-label={vol ? 'Mute' : 'Unmute'}><Sign n={vol ? 'sound' : 'quiet'} /></button><button onClick={full} aria-label="Full screen"><Sign n="full" /></button></div></div>;
}

function Question({ ask, w, onDone }: { ask: Ask; w: W; onDone: (x: 'later' | 'done') => void }) {
  const old = w.data.answers.find(a => a.ask_id === ask.id), [pick, setPick] = useState<string>(old?.choice || ''), [body, setBody] = useState<string>(old?.body || ''), { busy, error, act } = useAct();
  const opts = ask.kind === 'approve' ? ['Approved', 'Changes needed'] : ask.kind === 'choice' ? ask.options : [];
  return <div className="askbox"><form className="world" onSubmit={e => { e.preventDefault(); void act(async () => { await call(`watch/${w.id}/answers${w.q()}`, 'POST', { ask: ask.id, choice: pick || null, body }); onDone('done'); }); }}>
    <div className="row"><span className="at">{clock(ask.at_ms)}</span><span className="small">Your answer is needed here</span></div><h3 className="big">{ask.prompt}</h3>
    {opts.length > 0 && <div className="row">{opts.map(o => <button type="button" key={o} className={`btn ${pick === o ? 'on' : ''}`} aria-pressed={pick === o} onClick={() => setPick(o)}>{o}</button>)}</div>}
    <label className="f">{ask.kind === 'text' ? 'Your answer' : 'Add a note (optional)'}<textarea value={body} maxLength={2000} onChange={e => setBody(e.target.value)} autoFocus={ask.kind === 'text'} /></label>{error && <p className="err" role="alert">{error}</p>}
    <div className="row between"><button type="button" className="btn plain" onClick={() => onDone('later')}>Answer later</button><button className="btn ink" disabled={busy || (opts.length ? !pick : !body.trim())}>{busy ? 'Sending…' : 'Send answer'}</button></div></form></div>;
}
const seekTo = (w: W, ms: number) => { const x = w.video.current; if (x) { x.currentTime = ms / 1000; x.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };

export function Side({ w }: { w: W }) {
  const { data } = w, has = data.video.transcript.length > 0, [tab, setTab] = useState(data.can_comment ? 'talk' : 'text'), [find, setFind] = useState('');
  const lines = data.video.transcript.filter((l: any) => l.text.toLowerCase().includes(find.toLowerCase()));
  return <div className="stack"><div className="tabs" role="tablist">{[...(data.can_comment ? [['talk', `Comments ${data.comments.length || ''}`]] : []), ['text', 'Transcript'], ...(data.chapters.length ? [['steps', 'Chapters']] : [])].map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={`btn sm ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{n}</button>)}</div>
    {tab === 'talk' && <Talk w={w} />}
    {tab === 'text' && (has ? <div className="stack tight"><input placeholder="Search what was said" aria-label="Search transcript" value={find} onChange={e => setFind(e.target.value)} />{lines.map((l: any, i: number) => <div className="lineT" key={i}><button className="at" onClick={() => seekTo(w, l.at)}>{clock(l.at)}</button><p>{l.text}</p></div>)}{!lines.length && <p className="dim">No match.</p>}</div> : <p className="dim">This video has no transcript. The person recording can turn it on before they start.</p>)}
    {tab === 'steps' && <div className="stack tight">{data.chapters.map(c => <div className="lineT" key={c.id}><button className="at" onClick={() => seekTo(w, c.at_ms)}>{clock(c.at_ms)}</button><p>{c.title}</p></div>)}</div>}</div>;
}
function Talk({ w }: { w: W }) {
  const { data, refresh } = w, [reply, setReply] = useState<any>(null), [body, setBody] = useState(''), { busy, error, act } = useAct();
  const send = (e: React.FormEvent) => { e.preventDefault(); void act(async () => { await call(`watch/${w.id}/comments${w.q()}`, 'POST', { body, at_ms: Math.round(reply ? reply.at_ms : (w.video.current?.currentTime || 0) * 1000), parent: reply?.id ?? null }); setBody(''); setReply(null); await refresh(); }); };
  const one = (c: any) => <div key={c.id}><div className="row small"><b>{c.author}</b><span className="dim">{ago(c.created_at)}</span>{!c.parent_id && <button className="at" onClick={() => seekTo(w, c.at_ms)}>{clock(c.at_ms)}</button>}{c.resolved_at && <span className="ok">Resolved</span>}</div><p>{c.body}</p>{!w.q() || c.mine ? <div className="row small">{!c.parent_id && <button className="btn sm plain" onClick={() => setReply(c)}>Reply</button>}{data.owner && !c.parent_id && <button className="btn sm plain" onClick={() => act(async () => { await call(`comments/${c.id}`, 'PATCH', { resolved: !c.resolved_at }); await refresh(); })}>{c.resolved_at ? 'Reopen' : 'Resolve'}</button>}{(data.owner || c.mine) && <button className="btn sm plain" onClick={() => act(async () => { await call(`comments/${c.id}`, 'DELETE'); await refresh(); })}>Delete</button>}</div> : !c.parent_id && <button className="btn sm plain" onClick={() => setReply(c)}>Reply</button>}</div>;
  return <div><form className="stack tight" onSubmit={send}>{reply && <div className="row small">Replying to {reply.author} <button type="button" className="btn sm plain" onClick={() => setReply(null)}>Cancel</button></div>}<textarea aria-label="Comment" placeholder="Comment on this moment" value={body} maxLength={2000} onChange={e => setBody(e.target.value)} onFocus={() => w.video.current?.pause()} />{error && <p className="err" role="alert">{error}</p>}<div><button className="btn sm ink" disabled={busy || !body.trim()}>Post comment</button></div></form>
    <div style={{ marginTop: 14 }}>{data.comments.filter(c => !c.parent_id).map(c => <div className="said" key={c.id}>{one(c)}{data.comments.filter(r => r.parent_id === c.id).map(r => <div className="reply" key={r.id}>{one(r)}</div>)}</div>)}</div></div>;
}
export const Outcome = ({ v }: { v: any }) => v.outcome ? <div className="outcome world"><span className="small">Loop closed {ago(v.closed_at)}</span><p className={v.outcome.length < 70 ? 'big' : ''}>{v.outcome}</p></div> : null;
export function Owed({ w }: { w: W }) { const n = w.data.asks.filter(a => !w.data.answers.some(x => x.ask_id === a.id)); if (!w.data.asks.length || w.data.video.closed_at) return null; return <div className="note">{n.length ? <><b>{n.length === 1 ? 'One question is' : `${n.length} questions are`} waiting for you.</b> <span>The video pauses at each one, or jump there: </span>{n.map(a => <button key={a.id} className="at" style={{ background: '#fff', marginRight: 6 }} onClick={() => (w.video.current?.closest('.player')?.querySelector(`[title="${CSS.escape(a.prompt)}"]`) as HTMLElement)?.click()}>{clock(a.at_ms)}</button>)}</> : <b>Your answers are in. You will see the decision here once the loop closes.</b>}</div>; }
