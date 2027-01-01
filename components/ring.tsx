'use client';
import { useEffect, useRef } from 'react';
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** A ring built from pixels. Its open end comes apart; when `done` turns true the loose pixels fly home and the ring closes. */
export function PixelRing({ done }: { done: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const goal = useRef(0.7);
  goal.current = done ? 1.3 : 0.7;
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let part = 0.7;
    let raf = 0;
    let last = 0;
    let seen = true;
    let N = 0;
    let cells: { x: number; y: number; t: number; h: number; dx: number; dy: number }[] = [];
    let px = 5;
    const build = () => {
      const s = cv.clientWidth;
      const d = Math.min(2, devicePixelRatio || 1);
      if (!s || s === N) return;
      N = s;
      cv.width = cv.height = s * d;
      g.setTransform(d, 0, 0, d, 0, 0);
      px = Math.max(3, Math.round(s / 118));
      cells = [];
      const c = s / 2;
      const R = s * 0.4;
      const w = s * 0.066;
      for (let y = 0; y < s; y += px)
        for (let x = 0; x < s; x += px) {
          const X = x + px / 2 - c;
          const Y = y + px / 2 - c;
          const r = Math.hypot(X, Y);
          if (Math.abs(r - R) > w) continue;
          const a = Math.atan2(X, -Y);
          const t = (a < 0 ? a + Math.PI * 2 : a) / (Math.PI * 2);
          const h = hash(x, y);
          const k = hash(y + 3, x + 7);
          const out = (k - 0.36) * s * 0.17;
          const along = (0.25 + h) * s * 0.13;
          cells.push({ x, y, t, h, dx: (X / r) * out - (Y / r) * along, dy: (Y / r) * out + (X / r) * along });
        }
    };
    const draw = (now: number) => {
      if (!still) raf = requestAnimationFrame(draw);
      if (!seen || now - last < 24) return;
      last = now;
      build();
      part = still ? goal.current : part + (goal.current - part) * 0.055;
      g.clearRect(0, 0, N, N);
      g.fillStyle = getComputedStyle(cv).color;
      for (const c of cells) {
        const sway = still ? 0 : Math.sin(now / 1400 + c.h * 9) * 0.012;
        const d = c.t - (part - 0.24 + c.h * 0.24) + sway;
        if (d > 0.2) continue;
        if (d <= 0) {
          g.globalAlpha = 1;
          g.fillRect(c.x, c.y, px, px);
        } else {
          const e = d / 0.2;
          g.globalAlpha = (1 - e) * 0.95;
          g.fillRect(c.x + c.dx * e, c.y + c.dy * e, px, px);
        }
      }
    };
    const io = new IntersectionObserver(e => {
      seen = e[0].isIntersecting;
    });
    io.observe(cv);
    const ro = new ResizeObserver(() => {
      if (still) {
        last = -99;
        draw(0);
      }
    });
    ro.observe(cv);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [done]);
  return <canvas ref={ref} aria-hidden />;
}
