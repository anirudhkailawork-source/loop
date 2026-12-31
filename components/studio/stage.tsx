'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../watch/icon';
import type { Studio } from './use-studio';

type Drag = { ox: number; oy: number; x: number; y: number; w: number; h: number };
const inside = (n: number) => Math.max(0, Math.min(1, n));
const place = (b: { x: number; y: number; w: number; h: number }) => ({
  left: `${b.x * 100}%`,
  top: `${b.y * 100}%`,
  width: `${b.w * 100}%`,
  height: `${b.h * 100}%`,
});

/** The live picture. Drag on it to cover something, or drag the camera bubble somewhere else. */
export function Stage({ s, drawing, onDrawn }: { s: Studio; drawing: boolean; onDrawn: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const r = s.rec;

  useEffect(() => {
    if (r && box.current && !box.current.contains(r.canvas)) box.current.prepend(r.canvas);
  }, [r]);

  const at = (e: React.PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return { x: inside((e.clientX - b.left) / b.width), y: inside((e.clientY - b.top) / b.height) };
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e);
    setDrag({ ox: p.x, oy: p.y, ...p, w: 0, h: 0 });
  };
  const move = (e: React.PointerEvent) => {
    const p = at(e);
    if (drag)
      setDrag({ ...drag, x: Math.min(p.x, drag.ox), y: Math.min(p.y, drag.oy), w: Math.abs(p.x - drag.ox), h: Math.abs(p.y - drag.oy) });
    else if (r?.hasCamera && !drawing && e.buttons) r.bubble = { ...r.bubble, ...p };
  };
  const up = () => {
    if (!drag) return;
    if (drag.w > 0.01 && drag.h > 0.01) {
      s.actions.cover({ x: drag.x, y: drag.y, w: drag.w, h: drag.h });
      onDrawn();
    }
    setDrag(null);
  };

  return (
    <div className="screen stage" ref={box} data-drawing={drawing} onPointerDown={down} onPointerMove={move} onPointerUp={up}>
      {!r?.coverAll &&
        r?.covers.map(c => (
          <span key={c.id} className="covered" style={place(c)}>
            <button
              className="round"
              aria-label="Remove this cover"
              onPointerDown={e => e.stopPropagation()}
              onClick={() => s.actions.uncover(c.id)}
            >
              <Icon name="close" size={16} />
            </button>
          </span>
        ))}
      {drag && <b className="covering" style={place(drag)} />}
      {drawing && !drag && (
        <p className="stage-hint">Drag over what nobody should see. {s.phase === 'live' && 'The last 5 seconds are erased there too.'}</p>
      )}
      {s.phase === 'count' && (
        <p className="big countdown" role="status" key={s.count}>
          {s.count}
        </p>
      )}
      {s.phase === 'saving' && (
        <div className="screen-saving world" role="status">
          <h1 className="big">One moment</h1>
          <p>{s.saving}</p>
        </div>
      )}
    </div>
  );
}
