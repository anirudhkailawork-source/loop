'use client';
import { useState } from 'react';
import { call, clock } from '@/lib/call';
import { AskForm } from '../askform';
import { Ring, useAct } from '../bits';
import { Face } from '../watch/face';
import type { Answer, Ask } from '@/lib/types';
import type { W } from '../watch/use-watch';

/** What came back: each question with its votes, and the decision that closes the loop. */
export function Answers({ w, now }: { w: W; now: () => number }) {
  const { asks, answers, video: v } = w.data;
  const [askAt, setAskAt] = useState<number | null>(null);
  const [decision, setDecision] = useState('');
  const { busy, error, act } = useAct();
  const people = new Set(answers.map(a => a.person)).size;

  const change = (path: string, method: string, body?: object) =>
    act(async () => {
      await call(`videos/${v.id}${path}`, method, body);
      await w.refresh();
    });
  const startAsking = () => {
    w.video.current?.pause();
    setAskAt(Math.round(now()));
  };
  const remove = (ask: Ask, count: number) => {
    if (!count || confirm('Delete this question and its answers?')) void change(`/asks/${ask.id}`, 'DELETE');
  };

  const status = v.closed_at
    ? 'Decided'
    : !asks.length
      ? 'Need an answer?'
      : people
        ? `${people} ${people === 1 ? 'person has' : 'people have'} answered`
        : 'Waiting for the first answer';

  return (
    <div className="answers">
      <div className="answers-head">
        <Ring size={52} part={people / v.wanted} closed={!!v.closed_at} />
        <p>{status}</p>
      </div>

      {asks.map(ask => (
        <Result key={ask.id} ask={ask} answers={answers.filter(x => x.ask_id === ask.id)} w={w} onDelete={remove} />
      ))}

      {!v.closed_at &&
        (askAt === null ? (
          <button className="btn ghost" onClick={startAsking}>
            {asks.length ? 'Ask something else' : 'Pin a question to this moment'}
          </button>
        ) : (
          <div className="answer-card">
            <span className="time">{clock(askAt)}</span>
            <AskForm
              onCancel={() => setAskAt(null)}
              onSave={async a => {
                await call(`videos/${v.id}/asks`, 'POST', { ...a, at_ms: askAt });
                setAskAt(null);
                await w.refresh();
              }}
            />
          </div>
        ))}

      {people > 0 && !v.closed_at && (
        <form
          className="decide"
          onSubmit={e => {
            e.preventDefault();
            void change('/close', 'POST', { outcome: decision });
          }}
        >
          <textarea
            aria-label="What was decided?"
            placeholder="So, what did you decide?"
            value={decision}
            maxLength={1000}
            rows={1}
            onChange={e => setDecision(e.target.value)}
          />
          {decision.trim() && (
            <button className="btn rec" disabled={busy}>
              Close the loop
            </button>
          )}
        </form>
      )}
      {v.closed_at && (
        <button className="plain-link" disabled={busy} onClick={() => void change('/close', 'POST', { outcome: null })}>
          Reopen this loop
        </button>
      )}
      {error && (
        <p className="composer-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Result({ ask, answers, w, onDelete }: { ask: Ask; answers: Answer[]; w: W; onDelete: (ask: Ask, count: number) => void }) {
  const options = ask.kind === 'approve' ? ['Approved', 'Changes needed'] : ask.options;
  const written = answers.filter(a => a.body);
  return (
    <div className="answer-card">
      <div className="answer-top">
        <button
          className="time"
          onClick={() => {
            if (w.video.current) w.video.current.currentTime = ask.at_ms / 1000;
          }}
        >
          {clock(ask.at_ms)}
        </button>
        <button className="plain-link" onClick={() => onDelete(ask, answers.length)}>
          Delete
        </button>
      </div>
      <h3>{ask.prompt}</h3>
      {options.map(o => {
        const voters = answers.filter(a => a.choice === o);
        const count = voters.length;
        return (
          <div className="vote" key={o}>
            <i style={{ width: `${answers.length ? (count / answers.length) * 100 : 0}%` }} />
            <span>{o}</span>
            {count > 0 && (
              <span className="voters" title={voters.map(a => a.author).join(', ')}>
                {voters.slice(0, 4).map(a => (
                  <Face key={a.person} name={a.author} size={26} />
                ))}
                {count > 4 && <small>+{count - 4}</small>}
              </span>
            )}
            <b className="num">{count}</b>
          </div>
        );
      })}
      {written.map((a, i) => (
        <div className="said-by" key={i}>
          <Face name={a.author} size={28} />
          <p>{a.body}</p>
        </div>
      ))}
    </div>
  );
}
