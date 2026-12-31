'use client';
import { clock } from '@/lib/call';
import { AskForm } from '../askform';
import type { Studio } from './use-studio';

/** Pin a question to the moment the button was pressed, not to when you finish typing. */
export function AskSheet({ at, s, onClose }: { at: number; s: Studio; onClose: () => void }) {
  const pin = (a: Parameters<React.ComponentProps<typeof AskForm>['onSave']>[0]) => {
    s.actions.ask({ ...a, at_ms: at });
    onClose();
  };
  const left = s.ready.filter(a => !s.rec!.asks.some(b => b.prompt === a.prompt));
  return (
    <div className="ask-sheet" role="dialog" aria-label={`Question at ${clock(at)}`}>
      <p>
        The video will stop at <b>{clock(at)}</b> and wait for an answer.
      </p>
      {left.length > 0 && (
        <div className="row">
          {left.map(a => (
            <button key={a.prompt} className="btn sm pin" onClick={() => pin(a)}>
              {a.prompt}
            </button>
          ))}
        </div>
      )}
      <AskForm onCancel={onClose} onSave={async a => pin(a)} />
    </div>
  );
}
