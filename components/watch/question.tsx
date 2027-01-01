'use client';
import { useState } from 'react';
import { call, clock } from '@/lib/call';
import { useAct } from '../bits';
import type { Ask } from '@/lib/types';
import type { W } from './use-watch';

/** The video has stopped: one question, large, over the paused picture. A choice sends itself. Answers open once this visit is registered (`ready`), a moment after the page. */
export function Question({ ask, w, ready, onDone }: { ask: Ask; w: W; ready: boolean; onDone: (how: 'later' | 'done') => void }) {
  const [body, setBody] = useState('');
  const [picked, setPicked] = useState('');
  const { busy, error, act } = useAct();
  const options = ask.kind === 'approve' ? ['Approved', 'Changes needed'] : ask.kind === 'choice' ? ask.options : [];

  const send = (choice: string | null) =>
    act(async () => {
      if (choice) setPicked(choice);
      await call(`watch/${w.id}/answers${w.q()}`, 'POST', { ask: ask.id, choice, body }, true);
      onDone('done');
    });

  return (
    <div className="ask" role="dialog" aria-label={`Question at ${clock(ask.at_ms)}`}>
      <form
        onSubmit={e => {
          e.preventDefault();
          if (!options.length) void send(null);
        }}
      >
        <p className="ask-from">{w.data.sender} asks</p>
        <h2 className="big">{ask.prompt}</h2>
        {options.length > 0 ? (
          <div className="ask-options">
            {options.map(o => (
              <button
                type="button"
                key={o}
                className="ask-option"
                disabled={busy || !ready}
                data-picked={picked === o}
                onClick={() => void send(o)}
              >
                {o}
              </button>
            ))}
          </div>
        ) : (
          <div className="ask-write">
            <textarea
              aria-label="Your answer"
              placeholder="Write your answer"
              value={body}
              maxLength={2000}
              rows={2}
              autoFocus
              onChange={e => setBody(e.target.value)}
            />
            <button className="ask-option" disabled={busy || !ready || !body.trim()}>
              Send
            </button>
          </div>
        )}
        {error && (
          <p className="ask-error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="ask-later" onClick={() => onDone('later')}>
          Keep watching, answer later
        </button>
      </form>
    </div>
  );
}
