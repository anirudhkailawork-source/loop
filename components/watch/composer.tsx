'use client';
import { useState } from 'react';
import { call, clock } from '@/lib/call';
import { REACTIONS } from '@/lib/reactions';
import { useAct } from '../bits';
import { Icon } from './icon';
import type { W } from './use-watch';

/** One line to speak at this moment, or one tap to react. A guest is asked for a name once, together with the first comment. */
export function Composer({ w, now }: { w: W; now: number }) {
  const [body, setBody] = useState('');
  const [name, setName] = useState('');
  const [moment, setMoment] = useState<number | null>(null);
  const { busy, error, act } = useAct();
  const askName = !w.data.named && body.trim().length > 0;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    void act(async () => {
      // The comment brings its own id, so sending it twice still leaves one.
      const comment = { id: crypto.randomUUID(), body, at_ms: Math.round(moment ?? now), ...(askName ? { name } : {}) };
      await call(`watch/${w.id}/comments${w.q()}`, 'POST', comment, true);
      setBody('');
      setMoment(null);
      await w.refresh();
    });
  };

  const react = (face: string) =>
    act(async () => {
      const at_ms = Math.round((w.video.current?.currentTime ?? 0) * 1000);
      await call(`watch/${w.id}/comments${w.q()}`, 'POST', { id: crypto.randomUUID(), body: face, at_ms }, true);
      await w.refresh();
    });

  return (
    <form className="composer" onSubmit={send}>
      <input
        aria-label="Comment"
        placeholder={`Say something at ${clock(moment ?? now)}`}
        value={body}
        maxLength={2000}
        onFocus={() => {
          w.video.current?.pause();
          setMoment((w.video.current?.currentTime ?? 0) * 1000);
        }}
        onBlur={() => {
          if (!body) setMoment(null);
        }}
        onChange={e => setBody(e.target.value)}
      />
      {askName && (
        <input
          className="composer-name"
          name="name"
          aria-label="Your name"
          placeholder="Your name"
          value={name}
          maxLength={60}
          required
          onChange={e => setName(e.target.value)}
        />
      )}
      {body ? (
        <button className="round" aria-label="Post comment" disabled={busy || !body.trim() || (askName && !name.trim())}>
          <Icon name="send" />
        </button>
      ) : (
        <span className="reactions">
          {REACTIONS.map(r => (
            <button type="button" key={r.face} aria-label={r.name} title={r.name} disabled={busy} onClick={() => void react(r.face)}>
              {r.face}
            </button>
          ))}
        </span>
      )}
      {error && (
        <p className="composer-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
