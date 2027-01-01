'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
export function Ring({ part, size = 44, closed = false }: { part: number; size?: number; closed?: boolean }) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  return (
    <svg className="ring" width={size} height={size} aria-hidden>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={closed ? 'var(--ink)' : 'color-mix(in srgb, currentColor 26%, transparent)'}
        strokeWidth="7"
      />
      {!closed && part > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--main)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${c * Math.min(1, part)} ${c}`}
        />
      )}
    </svg>
  );
}
export const Logo = ({ href = '/home' }: { href?: string }) => (
  <Link href={href} className="logo big" aria-label="Loop home">
    <svg viewBox="0 0 32 32" aria-hidden>
      <circle
        cx="16"
        cy="16"
        r="11"
        fill="none"
        stroke="currentColor"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeDasharray="55 15"
        transform="rotate(-60 16 16)"
      />
    </svg>
    Loop
  </Link>
);
/** The small round icon that leads the main buttons. */
export const Ic = ({ n }: { n: 'rec' | 'go' }) => (
  <i className="ic" aria-hidden>
    <svg viewBox="0 0 24 24" width="16" height="16">
      {n === 'rec' ? (
        <circle cx="12" cy="12" r="6" fill="currentColor" />
      ) : (
        <path d="M6 12h12m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  </i>
);
export function useAct() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return {
    busy,
    error,
    setError,
    act: async (f: () => Promise<unknown>) => {
      setBusy(true);
      setError('');
      try {
        await f();
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        return false;
      } finally {
        setBusy(false);
      }
    },
  };
}
export function Copy({
  text,
  children,
  className = 'btn sm',
}: {
  text: string | (() => string);
  children: React.ReactNode;
  className?: string;
}) {
  const [s, set] = useState('');
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(typeof text === 'string' ? text : text());
          set('Copied');
        } catch {
          set('Copy failed');
        }
        setTimeout(() => set(''), 1600);
      }}
    >
      {s || children}
    </button>
  );
}
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const x = d.current;
    if (!x) return;
    if (open && !x.open) x.showModal();
    if (!open && x.open) x.close();
  }, [open]);
  return (
    <dialog ref={d} onClose={onClose} aria-label={title}>
      {open && (
        <div className="stack">
          <div className="row between">
            <h2 className="big">{title}</h2>
            <button className="btn sm plain" onClick={onClose} aria-label="Close">
              Close
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
