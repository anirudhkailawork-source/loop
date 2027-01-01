'use client';
import { useState } from 'react';
import { ago, call, clock } from '@/lib/call';
import { isReaction, REACTIONS } from '@/lib/reactions';
import { useAct } from '../bits';
import { Face } from './face';
import type { Comment } from '@/lib/types';
import type { W } from './use-watch';

const jump = (w: W, ms: number) => {
  const video = w.video.current;
  if (!video) return;
  video.currentTime = ms / 1000;
  video.scrollIntoView({ block: 'center', behavior: 'smooth' });
};

/** The whole conversation under the video. */
export function Talk({ w }: { w: W }) {
  const { comments } = w.data;
  const roots = comments.filter(c => !c.parent_id && !isReaction(c));
  if (!comments.length) return <p className="talk-empty">Nobody has said anything yet. Pause where it matters and be the first.</p>;
  return (
    <>
      <Reacted w={w} />
      {roots.length > 0 && (
        <ul className="talk">
          {roots.map(c => (
            <Thread key={c.id} w={w} comment={c} replies={comments.filter(r => r.parent_id === c.id)} />
          ))}
        </ul>
      )}
    </>
  );
}

/** How often each reaction was given. A tap goes to the first one. */
function Reacted({ w }: { w: W }) {
  const given = REACTIONS.map(r => ({ ...r, by: w.data.comments.filter(c => isReaction(c) && c.body === r.face) })).filter(
    r => r.by.length,
  );
  if (!given.length) return null;
  return (
    <p className="reacted">
      {given.map(r => (
        <button key={r.face} title={r.by.map(c => `${c.author} at ${clock(c.at_ms)}`).join(', ')} onClick={() => jump(w, r.by[0].at_ms)}>
          {r.face} <b>{r.by.length}</b>
        </button>
      ))}
    </p>
  );
}

function Thread({ w, comment, replies }: { w: W; comment: Comment; replies: Comment[] }) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const { busy, error, act } = useAct();
  const change = (path: string, method: string, payload?: object) =>
    act(async () => {
      await call(path, method, payload);
      await w.refresh();
    });

  const reply = (e: React.FormEvent) => {
    e.preventDefault();
    void change(`watch/${w.id}/comments${w.q()}`, 'POST', { body, at_ms: comment.at_ms, parent: comment.id }).then(ok => {
      if (ok) {
        setBody('');
        setOpen(false);
      }
    });
  };

  return (
    <li data-resolved={!!comment.resolved_at}>
      <Face name={comment.author} size={40} />
      <div>
        <p className="talk-head">
          <b>{comment.author}</b>
          <button className="time" onClick={() => jump(w, comment.at_ms)}>
            {clock(comment.at_ms)}
          </button>
          <span>{ago(comment.created_at)}</span>
        </p>
        <p className="talk-body">{comment.body}</p>
        {replies.map(r => (
          <div className="talk-reply" key={r.id}>
            <Face name={r.author} size={26} />
            <p>
              <b>{r.author}</b> {r.body}
            </p>
          </div>
        ))}
        <p className="talk-actions">
          {w.data.named && <button onClick={() => setOpen(!open)}>Reply</button>}
          {w.data.owner && (
            <button onClick={() => void change(`comments/${comment.id}`, 'PATCH', { resolved: !comment.resolved_at })}>
              {comment.resolved_at ? 'Reopen' : 'Mark done'}
            </button>
          )}
          {(w.data.owner || comment.mine) && <button onClick={() => void change(`comments/${comment.id}`, 'DELETE')}>Delete</button>}
        </p>
        {open && (
          <form className="talk-form" onSubmit={reply}>
            <input
              aria-label="Reply"
              placeholder={`Reply to ${comment.author}`}
              value={body}
              maxLength={2000}
              autoFocus
              onChange={e => setBody(e.target.value)}
            />
            <button disabled={busy || !body.trim()}>Send</button>
          </form>
        )}
        {error && (
          <p role="alert" className="composer-error">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}
