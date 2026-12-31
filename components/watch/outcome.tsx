import { ago } from '@/lib/call';

/** What was decided, once the loop is closed. */
export function Outcome({ v }: { v: { outcome: string | null; closed_at: string | null } }) {
  if (!v.outcome || !v.closed_at) return null;
  return (
    <div className="outcome world">
      <span>Decided {ago(v.closed_at)}</span>
      <p className={v.outcome.length < 70 ? 'big' : ''}>{v.outcome}</p>
    </div>
  );
}
