'use client';
import { useEffect, useRef } from 'react';
import { Icon } from './watch/icon';

/** Everything that is not the main thing on a page. Closes after a choice (unless it should `stay`), a click outside or Escape. */
export function Menu({
  label,
  face,
  up,
  stay,
  children,
}: {
  label: string;
  face?: React.ReactNode;
  up?: boolean;
  stay?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      const menu = ref.current;
      if (!menu?.open) return;
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menu.contains(e.target as Node)) menu.open = false;
    };
    addEventListener('pointerdown', close);
    addEventListener('keydown', close);
    return () => {
      removeEventListener('pointerdown', close);
      removeEventListener('keydown', close);
    };
  }, []);
  return (
    <details className="menu-box" data-up={up} ref={ref}>
      <summary className={face ? 'who' : 'round'} aria-label={label}>
        {face ?? <Icon name="more" size={22} />}
      </summary>
      <div
        onClick={
          stay
            ? undefined
            : () =>
                setTimeout(() => {
                  if (ref.current) ref.current.open = false;
                }, 500)
        }
      >
        {children}
      </div>
    </details>
  );
}
