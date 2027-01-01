'use client';
import { useState } from 'react';
import type { Cover } from '@/lib/edit';
import type { W } from '../watch/use-watch';

/** The box being drawn, and the corner it started from. */
type Drag = { ox: number; oy: number; x: number; y: number; w: number; h: number };

/** Drag a box over the picture: it is painted solid when the edit is applied. */
export function CoverDrawing({
  w,
  covers,
  drawing,
  now,
  onDraw,
}: {
  w: W;
  covers: Cover[];
  drawing: boolean;
  now: () => number;
  onDraw: (c: Cover) => void;
}) {
  const [box, setBox] = useState<Drag | null>(null);
  const at = (e: React.PointerEvent) => {
    const r = w.video.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) };
  };
  const start = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    w.video.current?.pause();
    const p = at(e);
    setBox({ ox: p.x, oy: p.y, x: p.x, y: p.y, w: 0, h: 0 });
  };
  const move = (e: React.PointerEvent) => {
    if (!box) return;
    const p = at(e);
    setBox({ ...box, x: Math.min(p.x, box.ox), y: Math.min(p.y, box.oy), w: Math.abs(p.x - box.ox), h: Math.abs(p.y - box.oy) });
  };
  const end = () => {
    if (box && box.w > 0.01 && box.h > 0.01)
      onDraw({
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        start: Math.max(0, now() - 2000),
        end: Math.min(w.data.video.duration_ms, now() + 2000),
      });
    setBox(null);
  };
  return (
    <div className="draw" style={{ pointerEvents: drawing ? 'auto' : 'none' }} onPointerDown={start} onPointerMove={move} onPointerUp={end}>
      {[...covers, ...(box ? [box] : [])].map((c, i) => (
        <b key={i} style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%` }} />
      ))}
    </div>
  );
}
