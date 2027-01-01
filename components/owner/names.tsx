'use client';
import { call } from '@/lib/call';
import { useAct } from '../bits';
import type { W } from '../watch/use-watch';

/** Title and description, saved when you leave the field. */
export function Names({ w }: { w: W }) {
  const v = w.data.video;
  const { error, act } = useAct();
  const save = (k: 'title' | 'description', x: string) => {
    if (x.trim() !== v[k] && (x.trim() || k === 'description'))
      void act(async () => {
        await call(`videos/${v.id}`, 'PATCH', { [k]: x });
        await w.refresh();
      });
  };
  return (
    <div className="stack tight">
      <input className="title" aria-label="Title" defaultValue={v.title} maxLength={160} onBlur={e => save('title', e.target.value)} />
      <textarea
        aria-label="Description"
        placeholder="Add a description"
        defaultValue={v.description}
        maxLength={4000}
        className="about"
        rows={1}
        onBlur={e => save('description', e.target.value)}
      />
      {error && <p className="err">{error}</p>}
    </div>
  );
}
