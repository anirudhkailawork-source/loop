import 'server-only';
import postgres from 'postgres';
const g = globalThis as unknown as { loopSql?: postgres.Sql; loopUsed?: number };
export const local = !process.env.SUPABASE_URL;
// One query at a time per connection: Supabase's transaction pooler can stall when several are sent down the same one together.
function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return postgres(url, {
    prepare: false,
    max: local ? 1 : 6,
    max_pipeline: 1,
    idle_timeout: 20,
    max_lifetime: 600,
    query_timeout: 15,
    connect_timeout: 10,
    ssl: local ? false : 'require',
    onnotice() {},
  });
}
/**
 * Connects on first use, so a build without a database still works.
 * A sleeping server is frozen, timers included, and its connections can die without it noticing. After a quiet spell the
 * old ones are dropped, so the first visitor never waits on a dead line.
 */
function live() {
  const now = Date.now();
  if (!local && g.loopSql && now - (g.loopUsed ?? now) > 15_000) {
    const old = g.loopSql;
    g.loopSql = undefined;
    void old.end({ timeout: 5 }).catch(() => {});
  }
  g.loopUsed = now;
  return (g.loopSql ??= connect());
}
export const sql = new Proxy(function () {} as unknown as postgres.Sql, {
  apply: (_t, _s, args: Parameters<postgres.Sql>) => live()(...args),
  get: (_t, k) => {
    const c = live();
    const v: unknown = Reflect.get(c, k);
    return typeof v === 'function' ? v.bind(c) : v;
  },
});
