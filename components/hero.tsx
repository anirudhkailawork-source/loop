'use client';
import { useEffect, useRef, useState } from 'react';
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** A ring built from pixels. Its open end comes apart; when `done` turns true the loose pixels fly home and the ring closes. */
export function PixelRing({ done }: { done: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), goal = useRef(0.7); goal.current = done ? 1.3 : 0.7;
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let part = 0.7, raf = 0, last = 0, seen = true, N = 0, cells: { x: number; y: number; t: number; h: number; dx: number; dy: number }[] = [], px = 5;
    const build = () => {
      const s = cv.clientWidth, d = Math.min(2, devicePixelRatio || 1); if (!s || s === N) return; N = s; cv.width = cv.height = s * d; g.setTransform(d, 0, 0, d, 0, 0);
      px = Math.max(3, Math.round(s / 118)); cells = []; const c = s / 2, R = s * 0.4, w = s * 0.066;
      for (let y = 0; y < s; y += px) for (let x = 0; x < s; x += px) { const X = x + px / 2 - c, Y = y + px / 2 - c, r = Math.hypot(X, Y); if (Math.abs(r - R) > w) continue; const a = Math.atan2(X, -Y), t = (a < 0 ? a + Math.PI * 2 : a) / (Math.PI * 2), h = hash(x, y), k = hash(y + 3, x + 7); const out = (k - 0.36) * s * 0.17, along = (0.25 + h) * s * 0.13; cells.push({ x, y, t, h, dx: (X / r) * out - (Y / r) * along, dy: (Y / r) * out + (X / r) * along }); }
    };
    const draw = (now: number) => {
      if (!still) raf = requestAnimationFrame(draw); if (!seen || now - last < 24) return; last = now; build();
      part = still ? goal.current : part + (goal.current - part) * 0.055; g.clearRect(0, 0, N, N); g.fillStyle = '#2a0210';
      for (const c of cells) { const sway = still ? 0 : Math.sin(now / 1400 + c.h * 9) * 0.012, d = c.t - (part - 0.24 + c.h * 0.24) + sway; if (d > 0.2) continue; if (d <= 0) { g.globalAlpha = 1; g.fillRect(c.x, c.y, px, px); } else { const e = d / 0.2; g.globalAlpha = (1 - e) * 0.95; g.fillRect(c.x + c.dx * e, c.y + c.dy * e, px, px); } }
    };
    const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; }); io.observe(cv); const ro = new ResizeObserver(() => { if (still) { last = -99; draw(0); } }); ro.observe(cv); raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, [done]);
  return <canvas ref={ref} aria-hidden />;
}
export function HeroRing() {
  const [a, set] = useState('');
  return <div className="demo"><PixelRing done={!!a} /><div className="q" aria-live="polite">{a ? <><p className="big shut">Loop closed</p><p>You chose “{a}”. The sender would know now, without a meeting.</p><button className="btn glass sm" onClick={() => set('')}>Ask again</button></> : <><span className="small num">Paused at 0:42</span><p>Which hook should open the video?</p><div className="row" style={{ justifyContent: 'center' }}>{['The question', 'The result'].map(x => <button key={x} className="btn sm" style={{ color: 'var(--ink)' }} onClick={() => set(x)}>{x}</button>)}</div></>}</div></div>;
}
