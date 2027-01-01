import type { VideoRequest } from '@/lib/types';
import { Copy } from '../bits';

/** Videos you asked other people to record. */
export function Requests({ list, onAsk, onClose }: { list: VideoRequest[]; onAsk: () => void; onClose: (id: string) => void }) {
  if (!list.length)
    return (
      <section className="first-time world">
        <h1 className="big">
          Let them
          <br />
          show <em>you.</em>
        </h1>
        <p>Send a link and anyone can record for you, without an account. Their video lands in your library.</p>
        <div className="row">
          <button className="btn large" onClick={onAsk}>
            Ask for a video
          </button>
        </div>
      </section>
    );
  return (
    <section className="panel">
      <div className="row between">
        <h1>Videos you asked for</h1>
        <button className="btn ink" onClick={onAsk}>
          Ask for a video
        </button>
      </div>
      <div className="asked">
        {list.map(r => (
          <article key={r.id}>
            <p>
              <b>{r.title}</b>
              <span className="dim">{r.replies === 0 ? 'No replies yet' : r.replies === 1 ? '1 reply' : `${r.replies} replies`}</span>
            </p>
            <button className="btn sm plain" onClick={() => onClose(r.id)}>
              Stop asking
            </button>
            <Copy text={() => `${location.origin}/r/${r.token}`}>Copy link</Copy>
          </article>
        ))}
      </div>
    </section>
  );
}
