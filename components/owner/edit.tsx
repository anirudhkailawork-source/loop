'use client';
import { useEffect, useState } from 'react';
import { call, clock } from '@/lib/call';
import type { Cover } from '@/lib/edit';
import type { Named, Span, Workspace } from '@/lib/types';
import { useAct } from '../bits';
import type { W } from '../watch/use-watch';

/** Trim, cover or silence. Applying makes a new file and deletes the old one. */
export function Edit({
  w,
  now,
  space,
  covers,
  setCovers,
  drawing,
  setDrawing,
}: {
  w: W;
  now: () => number;
  space: string;
  covers: Cover[];
  setCovers: (c: Cover[]) => void;
  drawing: boolean;
  setDrawing: (b: boolean) => void;
}) {
  const v = w.data.video;
  const length = v.duration_ms;
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(length);
  const [mutes, setMutes] = useState<Span[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [folders, setFolders] = useState<Named[]>([]);
  const { busy, error, act } = useAct();
  useEffect(() => {
    void call<Workspace>(`workspaces/${space}`)
      .then(d => setFolders(d.folders))
      .catch(() => {});
  }, [space]);
  const trimmed = from > 0 || to < length;
  const dirty = trimmed || covers.length > 0 || mutes.length > 0;
  const range = <T extends Span>(x: T, set: (y: T) => void, del: () => void, name: string) => (
    <div className="stack tight" key={name}>
      <div className="row between small">
        <b>{name}</b>
        <span className="num">
          {clock(x.start)} to {clock(x.end)}
        </span>
      </div>
      <div className="row">
        <button className="btn sm" onClick={() => set({ ...x, start: Math.min(now(), x.end - 100) })}>
          Starts here
        </button>
        <button className="btn sm" onClick={() => set({ ...x, end: Math.max(now(), x.start + 100) })}>
          Ends here
        </button>
        <button className="btn sm plain" onClick={() => set({ ...x, start: 0, end: length })}>
          Whole video
        </button>
        <button className="btn sm plain" onClick={del}>
          Remove
        </button>
      </div>
    </div>
  );
  return (
    <div className="stack">
      <p className="small dim">
        Move the video to the right moment, then use these buttons. When you apply, the old version is deleted and links play the new one.
      </p>
      <div className="card stack tight">
        <h3>Trim</h3>
        <p className="small num">
          Keep {clock(from)} to {clock(to)}
        </p>
        <div className="row">
          <button className="btn sm" onClick={() => setFrom(Math.min(now(), to - 500))}>
            Start here
          </button>
          <button className="btn sm" onClick={() => setTo(Math.max(now(), from + 500))}>
            End here
          </button>
          {trimmed && (
            <button
              className="btn sm plain"
              onClick={() => {
                setFrom(0);
                setTo(length);
              }}
            >
              Undo
            </button>
          )}
        </div>
      </div>
      <div className="card stack">
        <h3>Cover something</h3>
        {covers.map((c, i) =>
          range(
            c,
            y => setCovers(covers.map((z, j) => (j === i ? y : z))),
            () => setCovers(covers.filter((_, j) => j !== i)),
            `Cover ${i + 1}`,
          ),
        )}
        <button className={`btn sm ${drawing ? 'on' : ''}`} onClick={() => setDrawing(!drawing)}>
          {drawing ? 'Now drag on the video' : 'Draw a cover'}
        </button>
      </div>
      <div className="card stack">
        <h3>Silence a part</h3>
        {mutes.map((m, i) =>
          range(
            m,
            y => setMutes(mutes.map((z, j) => (j === i ? y : z))),
            () => setMutes(mutes.filter((_, j) => j !== i)),
            `Silence ${i + 1}`,
          ),
        )}
        <button
          className="btn sm"
          onClick={() => setMutes([...mutes, { start: Math.max(0, now() - 1000), end: Math.min(length, now() + 1000) }])}
        >
          Silence around here
        </button>
      </div>
      {progress !== null && (
        <div className="bar" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
          <i style={{ width: `${progress * 100}%` }} />
        </div>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <button
        className="btn rec"
        disabled={!dirty || busy}
        onClick={() => {
          if (!confirm('Apply these changes? The old version is deleted for good.')) return;
          w.video.current?.pause();
          setProgress(0);
          void act(async () => {
            const { rebuild } = await import('@/lib/edit');
            await rebuild(v.id, { ...(trimmed ? { trim: { start: from, end: to } } : {}), covers, mutes }, setProgress);
            location.reload();
          }).then(ok => {
            if (!ok) setProgress(null);
          });
        }}
      >
        {progress !== null ? `Making the new version, ${Math.round(progress * 100)}%` : 'Apply changes'}
      </button>
      <label className="f">
        Folder
        <select
          value={v.folder_id || ''}
          onChange={e =>
            act(async () => {
              await call(`videos/${v.id}`, 'PATCH', { folder_id: e.target.value || null });
              await w.refresh();
            })
          }
        >
          <option value="">No folder</option>
          {folders.map(f => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <button
        className="btn plain"
        style={{ color: 'var(--deep)' }}
        disabled={busy}
        onClick={() => {
          if (confirm('Delete this video for good? Its links, answers and comments go too.'))
            void act(async () => {
              await call(`videos/${v.id}`, 'DELETE');
              location.href = `/w/${space}`;
            });
        }}
      >
        Delete video
      </button>
    </div>
  );
}
