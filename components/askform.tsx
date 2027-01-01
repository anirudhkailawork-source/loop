'use client';
import { useState } from 'react';
import { useAct } from './bits';
export function AskForm({
  onSave,
  onCancel,
}: {
  onSave: (a: { kind: 'approve' | 'choice' | 'text'; prompt: string; options: string[] }) => Promise<unknown>;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<'approve' | 'choice' | 'text'>('approve');
  const [prompt, setPrompt] = useState('');
  const [o, setO] = useState(['', '']);
  const { busy, error, act } = useAct();
  const opts = o.map(x => x.trim()).filter(Boolean);
  return (
    <form
      className="stack"
      onSubmit={e => {
        e.preventDefault();
        void act(() => onSave({ kind, prompt: prompt.trim(), options: kind === 'choice' ? opts : [] }));
      }}
    >
      <label className="f">
        Question
        <input
          value={prompt}
          maxLength={300}
          onChange={e => setPrompt(e.target.value)}
          placeholder="Is this ready to ship?"
          autoFocus
          required
        />
      </label>
      <div className="row">
        {(
          [
            ['approve', 'Approve or not'],
            ['choice', 'Pick one'],
            ['text', 'Write back'],
          ] as const
        ).map(([k, l]) => (
          <button type="button" key={k} className={`btn sm ${kind === k ? 'on' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {l}
          </button>
        ))}
      </div>
      {kind === 'choice' && (
        <div className="stack tight">
          {o.map((x, i) => (
            <input
              key={i}
              aria-label={`Option ${i + 1}`}
              placeholder={`Option ${i + 1}`}
              maxLength={80}
              value={x}
              onChange={e => setO(o.map((y, j) => (j === i ? e.target.value : y)))}
            />
          ))}
          {o.length < 6 && (
            <button type="button" className="btn sm plain" onClick={() => setO([...o, ''])}>
              Add option
            </button>
          )}
        </div>
      )}
      {error && <p className="err">{error}</p>}
      <div className="row">
        <button className="btn sm rec" disabled={busy || !prompt.trim() || (kind === 'choice' && new Set(opts).size < 2)}>
          Pin question
        </button>
        <button type="button" className="btn sm plain" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
