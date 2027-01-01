// Tries to break the rules through the API. Usage: node tests/access.mjs [address]
const U = process.argv[2] || 'http://localhost:3000';
let bad = 0;
const ok = (n, c, x = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(x));
  if (!c) bad++;
};
const person = () => {
  let ck = '';
  return async (path, method = 'GET', body, h = {}) => {
    const raw = body instanceof Uint8Array;
    const r = await fetch(`${U}/api/${path}`, {
      method,
      redirect: 'manual',
      headers: {
        ...(ck ? { cookie: ck } : {}),
        ...(method === 'GET' ? {} : { origin: U }),
        ...(raw ? {} : { 'content-type': 'application/json' }),
        ...h,
      },
      body: raw ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of r.headers.getSetCookie()) ck = c.split(';')[0];
    const t = await r.text();
    let j = null;
    try {
      j = JSON.parse(t);
    } catch {
      j = t;
    }
    return { s: r.status, j, h: r.headers };
  };
};
const run = Date.now(),
  join = async (n, i) => {
    const p = person();
    const r = await p(
      'auth/signup',
      'POST',
      { name: n, email: `${n}${run}@example.com`, password: 'long-enough-pass' },
      { 'x-forwarded-for': `10.0.${run % 250}.${i}` },
    );
    if (r.s !== 200) throw new Error(JSON.stringify(r));
    return p;
  };
const A = await join('ann', 1),
  B = await join('bob', 2),
  C = await join('cat', 3),
  G = person();
const { sql } = await (async () => {
  const pg = (await import('postgres')).default;
  return {
    sql: pg(process.env.DATABASE_URL, {
      prepare: false,
      max: 1,
      ssl: /127\.0|localhost/.test(process.env.DATABASE_URL) ? false : 'require',
    }),
  };
})();
const [wa] = await sql`select w.id from loop.workspaces w join loop.users u on u.id=w.owner_id where u.email=${`ann${run}@example.com`}`,
  [ub] = await sql`select id from loop.users where email=${`bob${run}@example.com`}`;
await sql.end();
const W = wa.id,
  bytes = new Uint8Array(3000);
bytes.set([0x1a, 0x45, 0xdf, 0xa3]);
const make = async (p, title = 'Secret plan') => {
  const v = (await p('videos', 'POST', { workspace: W, title })).j;
  await p(`assets/${v.asset}/parts/0?k=${v.key}`, 'PUT', bytes);
  await p(`assets/${v.asset}/parts/1?k=${v.key}`, 'PUT', bytes.slice(0, 1000));
  const f = await p(`assets/${v.asset}/finish?k=${v.key}`, 'POST', {
    size: 4000,
    duration_ms: 10000,
    width: 640,
    height: 360,
    asks: [
      { at_ms: 5000, kind: 'choice', prompt: 'Which?', options: ['One', 'Two'] },
      { at_ms: 6000, kind: 'text', prompt: 'Why?' },
    ],
    transcript: [
      { at: 1000, end: 2000, text: 'hello world' },
      { at: 8000, end: 9000, text: 'secret ending' },
    ],
  });
  if (f.s !== 200) throw new Error(JSON.stringify(f));
  return v;
};
const v = await make(A),
  id = v.video;
ok('stranger cannot open a private video', (await B(`watch/${id}`)).s === 404);
ok('stranger cannot get the file', (await B(`watch/${id}/media`)).s === 404);
ok('signed-out person cannot get it', (await G(`watch/${id}`)).s === 401);
for (const [n, r] of [
  ['rename', await B(`videos/${id}`, 'PATCH', { title: 'x' })],
  ['delete', await B(`videos/${id}`, 'DELETE')],
  ['add a link', await B(`videos/${id}/links`, 'POST', { label: 'x' })],
  ['see viewers', await B(`videos/${id}/insights`)],
  ['start an edit', await B(`videos/${id}/edit`, 'POST', {})],
  ['close the loop', await B(`videos/${id}/close`, 'POST', { outcome: 'x' })],
  ['open the workspace', await B(`workspaces/${W}`)],
  ['record into it', await B('videos', 'POST', { workspace: W, title: 'x' })],
  ['make an invite', await B(`workspaces/${W}/invite`, 'POST', { on: true })],
])
  ok(`stranger cannot ${n}`, r.s === 404 || r.s === 403, r);
ok('upload needs its own key', (await B(`assets/${v.asset}/parts/0`, 'PUT', bytes)).s === 401);
ok('finished upload cannot be changed', (await A(`assets/${v.asset}/parts/0?k=${v.key}`, 'PUT', bytes)).s === 409);
const v2 = (await A('videos', 'POST', { workspace: W, title: 'two' })).j;
ok('a key only fits its own upload', (await A(`assets/${v2.asset}/parts/0?k=${v.key}`, 'PUT', bytes)).s === 401);
ok(
  'only video files are accepted',
  (await A(`assets/${v2.asset}/parts/0?k=${v2.key}`, 'PUT', new TextEncoder().encode('<html><script>'))).s === 415,
);
ok('missing pieces are refused', (await A(`assets/${v2.asset}/parts/3?k=${v2.key}`, 'PUT', bytes)).s === 409);
ok(
  'unfinished size is refused',
  (await A(`assets/${v2.asset}/finish?k=${v2.key}`, 'POST', { size: 99, duration_ms: 1, width: 10, height: 10 })).s === 409,
);
// links
const L = (await A(`videos/${id}/insights`)).j.links[0],
  open = (p, t, b = {}) => p(`s/${t}/open`, 'POST', b);
const o = (await open(G, L.token)).j;
ok('link opens', !!o.key);
const seen = (await G(`watch/${id}?k=${o.key}`)).j;
ok(
  'link viewer gets no private fields',
  !('visibility' in seen.video) && !('workspace_id' in seen.video) && !JSON.stringify(seen).includes(L.token),
  seen,
);
ok('viewing key is not an upload key', (await G(`assets/${v.asset}/poster?k=${o.key}`, 'PUT', bytes)).s === 401);
const other = await make(A, 'Other');
ok('viewing key only fits its own video', (await G(`watch/${other.video}?k=${o.key}`)).s === 404);
ok('changed key is refused', (await G(`watch/${id}?k=${o.key.slice(0, -3)}abc`)).s === 401);
ok('link viewer cannot download by default', (await G(`watch/${id}/download?k=${o.key}`)).s === 403);
const twice = { id: crypto.randomUUID(), body: 'Sent twice', at_ms: 0 };
await G(`watch/${id}/comments?k=${o.key}`, 'POST', twice);
await G(`watch/${id}/comments?k=${o.key}`, 'POST', { ...twice, body: 'Changed' });
const kept = (await G(`watch/${id}?k=${o.key}`)).j.comments.filter(c => c.id === twice.id);
ok('a comment sent twice is kept once, unchanged', kept.length === 1 && kept[0].body === 'Sent twice', kept);
await A(`links/${L.id}`, 'PATCH', { allow_comments: false });
ok('comments off is enforced', (await G(`watch/${id}/comments?k=${o.key}`, 'POST', { body: 'x', at_ms: 0 })).s === 403);
const ask = seen.asks;
ok('made-up option is refused', (await G(`watch/${id}/answers?k=${o.key}`, 'POST', { ask: ask[0].id, choice: 'Three' })).s === 400);
ok('pick-one answer works', (await G(`watch/${id}/answers?k=${o.key}`, 'POST', { ask: ask[0].id, choice: 'Two' })).s === 200);
ok('written answer works', (await G(`watch/${id}/answers?k=${o.key}`, 'POST', { ask: ask[1].id, body: 'because' })).s === 200);
const o2 = (await open(person(), L.token)).j;
ok('viewers do not see each other’s answers', (await G(`watch/${id}?k=${o2.key}`)).j.answers.length === 0);
await G(`watch/${id}/answers?k=${o2.key}`, 'POST', { ask: ask[0].id, choice: 'Two' });
const priya = (await A(`videos/${id}/links`, 'POST', { label: 'Priya' })).j;
const o3 = (await open(person(), priya.token)).j;
await G(`watch/${id}/answers?k=${o3.key}`, 'POST', { ask: ask[0].id, choice: 'Two' });
const votes = (await A(`watch/${id}`)).j.answers.filter(x => x.ask_id === ask[0].id);
ok('two people without a name count as two', votes.length === 3 && new Set(votes.map(x => x.person)).size === 3, votes);
ok(
  'a personal link names its answer',
  votes.some(x => x.author === 'Priya'),
  votes,
);
ok(
  'viewers are not told who is who',
  (await G(`watch/${id}?k=${o3.key}`)).j.answers.every(x => !('person' in x)),
);
const pw = (await A(`videos/${id}/links`, 'POST', { label: 'Locked', password: 'open-sesame', ask_name: true })).j;
ok('password is asked for', (await open(G, pw.token)).j.need === 'password');
ok('wrong password is refused', (await open(G, pw.token, { password: 'nope' })).s === 401);
ok('name is asked for', (await open(G, pw.token, { password: 'open-sesame' })).j.need === 'name');
const okd = (await open(G, pw.token, { password: 'open-sesame', name: 'Zed' })).j;
ok('right password and name open it', !!okd.key);
await A(`links/${pw.id}`, 'PATCH', { password: 'new-password' });
ok('changing the password ends old sessions', (await G(`watch/${id}?k=${okd.key}`)).s === 404);
ok('link list never shows a password', !JSON.stringify((await A(`videos/${id}/insights`)).j).includes('new-password'));
const mx = (await A(`videos/${id}/links`, 'POST', { label: 'Three only', max_views: 3 })).j,
  many = await Promise.all(Array.from({ length: 12 }, () => open(person(), mx.token)));
ok(
  'view limit is exact when 12 people open at once',
  many.filter(r => r.j.key).length === 3,
  many.map(r => r.s),
);
const ex = (await A(`videos/${id}/links`, 'POST', { label: 'Old', expires_at: new Date(Date.now() + 1500).toISOString() })).j,
  eo = (await open(G, ex.token)).j;
await new Promise(r => setTimeout(r, 1700));
ok('expired link stops, even when open', (await open(G, ex.token)).s === 410 && (await G(`watch/${id}/media?k=${eo.key}`)).s === 410);
// workspace
const inv = (await A(`workspaces/${W}/invite`, 'POST', { on: true })).j.invite;
ok('invite works', (await B(`join/${inv}`, 'POST', {})).s === 200);
ok(
  'member still cannot see a private video',
  (await B(`watch/${id}`)).s === 404 && !(await B(`workspaces/${W}`)).j.videos.some(x => x.id === id),
);
await A(`videos/${id}`, 'PATCH', { visibility: 'workspace' });
ok('member sees a shared video', (await B(`watch/${id}`)).s === 200);
ok('member cannot edit it', (await B(`videos/${id}`, 'PATCH', { title: 'x' })).s === 403);
ok('member cannot read the invite link', (await B(`workspaces/${W}`)).j.space.invite === null);
ok('member cannot make themselves admin', (await B(`workspaces/${W}/members/${ub.id}`, 'PATCH', { role: 'admin' })).s === 403);
const bv = await make(B, 'Bob video'),
  bl = (await B(`videos/${bv.video}/insights`)).j.links[0];
ok('admin cannot open a member’s private video', (await A(`watch/${bv.video}`)).s === 404);
await A(`workspaces/${W}/members/${ub.id}`, 'DELETE');
ok('removed person loses access', (await B(`watch/${id}`)).s === 404);
ok('removed person’s links stop', (await open(G, bl.token)).s === 410);
await A(`workspaces/${W}/invite`, 'POST', { on: false });
ok('turned-off invite stops', (await C(`join/${inv}`, 'POST', {})).s === 404);
const own = await C('workspaces', 'POST', { name: 'Cat team' }),
  fo = (await C(`workspaces/${own.j.id}/folders`, 'POST', { name: 'F' })).j;
ok('cannot use another workspace’s folder', (await A(`videos/${id}`, 'PATCH', { folder_id: fo.id })).s === 404);
// asking for a video
const rq = (await A(`workspaces/${W}/requests`, 'POST', { title: 'Show me' })).j,
  gv = (await G(`r/${rq.token}/videos`, 'POST', { name: 'Guest' })).j;
ok(
  'guest can upload to a request',
  (await G(`assets/${gv.asset}/parts/0?k=${gv.key}`, 'PUT', bytes)).s === 200 &&
    (await G(`assets/${gv.asset}/finish?k=${gv.key}`, 'POST', { size: 3000, duration_ms: 1000, width: 10, height: 10 })).s === 200,
);
ok('guest is not given a share link', !gv.link);
ok('guest cannot watch the library', (await G(`watch/${gv.video}`)).s === 401);
await A(`requests/${rq.id}/close`, 'POST', {});
ok('closed request stops', (await G(`r/${rq.token}/videos`, 'POST', { name: 'x' })).s === 410);
// new take, trimming, deleting
const e = (await A(`videos/${id}/edit`, 'POST', {})).j;
await A(`assets/${e.asset}/parts/0?k=${e.key}`, 'PUT', bytes);
await A(`assets/${e.asset}/finish?k=${e.key}`, 'POST', {
  size: 3000,
  duration_ms: 5000,
  width: 640,
  height: 360,
  trim: { start: 0, end: 5000 },
});
const t = (await A(`watch/${id}`)).j;
ok('trimming removes the words that were cut', !JSON.stringify(t).includes('secret ending') && t.video.transcript.length === 1);
const e2 = (await A(`videos/${id}/edit`, 'POST', {})).j;
await A(`assets/${e2.asset}/parts/0?k=${e2.key}`, 'PUT', bytes);
await A(`assets/${e2.asset}/finish?k=${e2.key}`, 'POST', { size: 3000, duration_ms: 4000, width: 640, height: 360, fresh: true });
ok('new take keeps the same link', (await open(G, L.token)).s === 200 && (await A(`watch/${id}`)).j.video.version === 2);
ok('other websites cannot send requests', (await A(`videos/${id}`, 'PATCH', { title: 'x' }, { origin: 'https://evil.example' })).s === 403);
ok('a hidden origin is refused too', (await A(`videos/${id}`, 'PATCH', { title: 'x' }, { origin: 'null' })).s === 403);
ok('odd ids are handled', (await A("watch/1' or 1=1--")).s === 404);
const r = await A(`watch/${id}/media`, 'GET', undefined, { range: 'bytes=10-19' });
ok('ranges are exact', r.s === 206 && r.h.get('content-range') === 'bytes 10-19/3000');
ok('deleting works and kills links', (await A(`videos/${id}`, 'DELETE')).s === 200 && (await open(G, L.token)).s === 410);
const tries = [];
for (let i = 0; i < 12; i++)
  tries.push(
    (await person()('auth/login', 'POST', { email: `ann${run}@example.com`, password: 'wrong' }, { 'x-forwarded-for': `10.9.9.${i}` })).s,
  );
ok('password guessing is stopped, even from many addresses', tries.at(-1) === 429, tries);
console.log(bad ? `${bad} problem(s)` : 'ALL PASSED');
process.exit(bad ? 1 : 0);
