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
/** Drops every open connection. Unfinished transactions on them are rolled back by the database. */
function hangUp() {
  const old = g.loopSql;
  g.loopSql = undefined;
  void old?.end({ timeout: 5 }).catch(() => {});
}
/** Connects on first use, so a build without a database still works. */
function live() {
  g.loopUsed = Date.now();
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

const QUIET_MS = 4_000;
const ANSWER_MS = [2_500, 5_000, 10_000];
/**
 * Called before a request does any work. A sleeping server is frozen, timers included, and its connections can die
 * without it noticing. So after a quiet spell a new line is opened and has to answer before anything depends on it.
 */
export async function awake(canSleep = !local) {
  if (!canSleep || Date.now() - (g.loopUsed ?? 0) < QUIET_MS) return;
  for (const limit of ANSWER_MS) {
    hangUp();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tooLate = new Promise<false>(done => {
      timer = setTimeout(() => done(false), limit);
    });
    const answered = await Promise.race([
      sql`select 1`.then(
        () => true,
        () => false,
      ),
      tooLate,
    ]);
    clearTimeout(timer);
    if (answered) return;
    console.error('database line was dead, opening another');
  }
  throw new Error('The database did not answer');
}
