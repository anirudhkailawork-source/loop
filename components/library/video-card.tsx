import Link from 'next/link';
import { ago, clock } from '@/lib/call';
import type { VideoSummary } from '@/lib/types';
import { Ring } from '../bits';

type Props = { v: VideoSummary; busy: boolean; progress: number | null; canRescue: boolean; onRescue: () => void; onDelete: () => void };

export function VideoCard({ v, busy, progress, canRescue, onRescue, onDelete }: Props) {
  if (v.status === 'recording')
    return <Unfinished v={v} busy={busy} progress={progress} canRescue={canRescue} onRescue={onRescue} onDelete={onDelete} />;
  const from = v.mine ? (v.guest_name ? `From ${v.guest_name}` : '') : v.owner;
  const talk = v.comments ? `${v.comments} ${v.comments === 1 ? 'comment' : 'comments'}` : '';
  return (
    <Link className="video-card" href={`/v/${v.id}`}>
      <span className="thumb">
        {v.has_poster && <img src={`/api/watch/${v.id}/poster?v=${encodeURIComponent(v.updated_at)}`} alt="" loading="lazy" />}
        <span className="chip num">{clock(v.duration_ms)}</span>
        {v.asks > 0 && <State v={v} />}
      </span>
      <b>{v.title}</b>
      <span className="dim">{[from, ago(v.created_at), talk].filter(Boolean).join(', ')}</span>
    </Link>
  );
}

/** Where this loop stands. */
function State({ v }: { v: VideoSummary }) {
  if (v.closed_at) return <span className="chip state">Decided</span>;
  if (!v.mine)
    return (
      <span className="chip state" data-hot={v.owed > 0}>
        {v.owed ? 'Needs your answer' : 'You answered'}
      </span>
    );
  return (
    <span className="chip state">
      <Ring part={v.answered / v.wanted} size={20} />
      {v.wanted > v.answered ? `${v.answered} of ${v.wanted} answered` : `${v.answered} answered`}
    </span>
  );
}

/** Still being recorded, or cut off by a crash. */
function Unfinished({ v, busy, progress, canRescue, onRescue, onDelete }: Props) {
  return (
    <article className="video-card" data-unfinished>
      <span className="thumb">
        {progress !== null ? (
          <p>
            <Ring part={progress} size={44} />
            Recovering, {Math.round(progress * 100)}%
          </p>
        ) : !v.stalled ? (
          <p>Recording now</p>
        ) : (
          <span className="rescue">
            <span>{canRescue ? 'This recording was cut off' : 'Nothing was recorded'}</span>
            {canRescue && (
              <button className="btn sm rec" disabled={busy} onClick={onRescue}>
                Recover video
              </button>
            )}
            <button className="btn sm plain" disabled={busy} onClick={onDelete}>
              Delete
            </button>
          </span>
        )}
      </span>
      <b>{v.title}</b>
      <span className="dim">{ago(v.created_at)}</span>
    </article>
  );
}
