'use client';
import { clock } from '@/lib/call';
import { isReaction } from '@/lib/reactions';
import { Face } from './face';
import type { Ask, Comment } from '@/lib/types';
import type { W } from './use-watch';

type Props = {
  w: W;
  now: number;
  length: number;
  answered: Set<string>;
  onSeek: (ms: number) => void;
  onAsk: (ask: Ask) => void;
  onComment: (comment: Comment) => void;
};

/** The timeline shows who spoke and where: a face for each comment, a ring for each question. */
export function Timeline({ w, now, length, answered, onSeek, onAsk, onComment }: Props) {
  const { asks, comments, chapters } = w.data;
  const at = (ms: number) => `${Math.min(100, (ms / length) * 100)}%`;

  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onSeek(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * length);
  };

  return (
    <div className="timeline">
      <div
        className="rail"
        role="slider"
        tabIndex={0}
        aria-label="Position in the video"
        aria-valuemin={0}
        aria-valuemax={Math.round(length / 1000)}
        aria-valuenow={Math.round(now / 1000)}
        aria-valuetext={clock(now)}
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag(e);
        }}
        onPointerMove={e => {
          if (e.buttons && e.currentTarget.hasPointerCapture(e.pointerId)) drag(e);
        }}
        onKeyDown={e => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
          e.stopPropagation();
          onSeek(now + (e.key === 'ArrowRight' ? 5000 : -5000));
        }}
      >
        <i style={{ width: at(now) }} />
        {chapters.map(c => (
          <u key={c.id} style={{ left: at(c.at_ms) }} />
        ))}
      </div>
      {comments
        .filter(c => !c.parent_id)
        .map(c => (
          <button
            key={c.id}
            className="pin-face"
            style={{ left: at(c.at_ms) }}
            title={c.body}
            aria-label={`${c.author} at ${clock(c.at_ms)}: ${c.body}`}
            onClick={() => onComment(c)}
          >
            {isReaction(c) ? <span className="face reaction">{c.body}</span> : <Face name={c.author} size={28} />}
          </button>
        ))}
      {asks.map(a => (
        <button
          key={a.id}
          className="pin-ask"
          data-done={answered.has(a.id)}
          style={{ left: at(a.at_ms) }}
          title={a.prompt}
          aria-label={`Question at ${clock(a.at_ms)}: ${a.prompt}`}
          onClick={() => onAsk(a)}
        >
          ?
        </button>
      ))}
    </div>
  );
}
