'use client';
import { useState } from 'react';
import type { Look } from '@/lib/background';
import { Icon } from '../watch/icon';
import type { Studio } from './use-studio';

const LOOKS: [Look, string][] = [
  ['none', 'My room'],
  ['blur', 'Blur'],
  ['violet', 'Violet'],
  ['paper', 'Paper'],
  ['night', 'Night'],
];

/** What is behind you: your room, your room blurred, a plain wall, or a picture of your own. */
export function Looks({ s }: { s: Studio }) {
  const [busy, setBusy] = useState(false);
  const pick = async (look: Look, own?: Blob) => {
    setBusy(true);
    await s.actions.look(look, own);
    setBusy(false);
  };
  const now = s.rec?.look;
  return (
    <div className="looks" role="group" aria-label="Background" aria-busy={busy}>
      {LOOKS.map(([look, name]) => (
        <button type="button" key={look} data-look={look} aria-pressed={now === look} disabled={busy} onClick={() => void pick(look)}>
          <i />
          {name}
        </button>
      ))}
      <label data-look="own" data-on={now === 'own'}>
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={e => {
            const file = e.target.files?.[0];
            if (file) void pick('own', file);
            e.target.value = '';
          }}
        />
        <i>
          <Icon name="plus" size={18} />
        </i>
        Picture
      </label>
    </div>
  );
}
