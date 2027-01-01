'use client';
import { useEffect, useState } from 'react';
import { ago, call, clock } from '@/lib/call';
import type { Insights } from '@/lib/types';

/** Who watched, and where they stopped. */
export function Views({ id, length }: { id: string; length: number }) {
  const [d, setData] = useState<Insights | null>(null);
  useEffect(() => {
    const load = () =>
      call<Insights>(`videos/${id}/insights`)
        .then(setData)
        .catch(() => {});
    void load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [id]);
  if (!d) return <p className="dim">Loading…</p>;
  const peak = Math.max(1, ...d.curve);
  return (
    <div className="stack">
      <div className="card stack tight">
        <h3>Where people keep watching</h3>
        {d.views.length ? (
          <>
            <div className="curve" role="img" aria-label="Viewers at each moment of the video">
              {d.curve.map((n, i) => (
                <i key={i} style={{ height: `${(n / peak) * 100}%` }} title={`${clock((i / 100) * length)}: ${n}`} />
              ))}
            </div>
            <div className="row between small dim num">
              <span>0:00</span>
              <span>{clock(length)}</span>
            </div>
          </>
        ) : (
          <p className="dim">No views yet.</p>
        )}
      </div>
      {d.views.map(x => (
        <div className="row between small" key={x.id}>
          <div>
            <b>{x.viewer || 'Someone'}</b>
            <p className="dim">
              {x.label || 'Workspace'}, {ago(x.created_at)}
            </p>
          </div>
          <span className="num">{x.percent}% watched</span>
        </div>
      ))}
    </div>
  );
}
