// Sign up, account settings and deleting an account. Usage: node tests/account.mjs [address] [folder for pictures]
import { chromium } from 'playwright';
const U = process.argv[2] || 'http://localhost:3000',
  D = process.argv[3] || '.data',
  run = Date.now(),
  pass = 'long-enough-pass';
let bad = 0;
const ok = (name, good, more = '') => {
  if (!good) bad++;
  console.log(good ? 'PASS' : 'FAIL', name, good ? '' : more);
};
const b = await chromium.launch();
const api = (p, path, method = 'GET', body) =>
  p.evaluate(
    async ([path, method, body]) => {
      const raw = body && body.bytes;
      const r = await fetch(`/api/${path}`, {
        method,
        headers: raw ? {} : { 'content-type': 'application/json' },
        body: raw ? new Uint8Array(raw) : body && JSON.stringify(body),
      });
      return { s: r.status, j: await r.json().catch(() => null) };
    },
    [path, method, body],
  );
const enter = async (name, first) => {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  p.on('dialog', d => d.accept());
  const email = `${name.toLowerCase()}${run}@example.com`;
  await p.goto(first ? U : `${U}/signup`);
  if (first) await p.click('header >> text=Sign up');
  await p.fill('[name=name]', name);
  await p.fill('[name=email]', email);
  await p.fill('[name=password]', pass);
  await p.click('main button.rec');
  await p.waitForURL('**/w/**');
  return { p, email, space: p.url().split('/w/')[1] };
};
const video = async (who, space) => {
  const v = (await api(who.p, 'videos', 'POST', { workspace: space, title: 'Keep or go' })).j;
  await api(who.p, `assets/${v.asset}/parts/0?k=${v.key}`, 'PUT', { bytes: [0x1a, 0x45, 0xdf, 0xa3, ...Array(996).fill(0)] });
  const f = await api(who.p, `assets/${v.asset}/finish?k=${v.key}`, 'POST', { size: 1000, duration_ms: 5000, width: 640, height: 360 });
  if (f.s !== 200) throw new Error(JSON.stringify(f));
  return v;
};
try {
  const a = await enter('Ada', true);
  ok('the home page leads to sign up, and sign up opens the library', true);
  const m = await enter('Max');
  const invite = (await api(a.p, `workspaces/${a.space}/invite`, 'POST', { on: true })).j.invite;
  await api(m.p, `join/${invite}`, 'POST', {});
  const mine = await video(a, a.space),
    his = await video(m, m.space);

  await a.p.click('summary[aria-label=Account]');
  await a.p.click('text=Account settings');
  await a.p.waitForURL('**/account');
  await a.p.fill('[name=name]', 'Ada Moon');
  await a.p.click('text=Save');
  await a.p.waitForSelector('text=Saved');
  await a.p.reload();
  ok('a new name is kept', (await a.p.inputValue('[name=name]')) === 'Ada Moon');
  await a.p.screenshot({ path: `${D}/account.png`, fullPage: true });

  const last = '.card:last-of-type ';
  const remove = async word => {
    await a.p.fill(last + '[name=password]', word);
    await a.p.click(last + 'button');
  };
  await remove('not-my-password');
  await a.p.waitForSelector('text=Your password is wrong');
  ok('a wrong password deletes nothing', (await api(a.p, `workspaces/${a.space}`)).s === 200);
  await remove(pass);
  await a.p.waitForSelector('text=Other people still use');
  ok('a workspace others use is not pulled away from them', (await api(m.p, `workspaces/${a.space}`)).s === 200);

  const max = (await api(a.p, `workspaces/${a.space}`)).j.members.find(x => x.name === 'Max');
  const out = await api(a.p, `workspaces/${a.space}/members/${max.user_id ?? max.id}`, 'DELETE');
  ok('the owner can remove a member first', out.s === 200, JSON.stringify(out));
  await remove(pass);
  await a.p.waitForURL(u => u.pathname === '/');
  ok('deleting ends on the home page, signed out', await a.p.isVisible('header >> text=Sign up'));
  ok('the old sign-in no longer works', (await api(a.p, 'auth/login', 'POST', { email: a.email, password: pass })).s === 401);
  const gone = await api(m.p, `s/${mine.link}/open`, 'POST', {}),
    kept = await api(m.p, `s/${his.link}/open`, 'POST', {});
  ok('links to the deleted videos are dead', gone.s === 410, JSON.stringify(gone));
  ok('other people keep their videos', kept.s === 200, JSON.stringify(kept));
  ok('nobody signed out can change an account', (await api(a.p, 'account', 'PATCH', { name: 'x' })).s === 401);
  const clean = await api(m.p, 'account', 'DELETE', { password: pass });
  ok('an account without other members is deleted at once', clean.s === 200, JSON.stringify(clean));

  for (const w of ['privacy', 'terms']) {
    const r = await a.p.goto(`${U}/${w}`);
    await a.p.screenshot({ path: `${D}/${w}.png` });
    ok(`${w} opens without signing in`, r.status() === 200);
  }
  await a.p.setViewportSize({ width: 390, height: 800 });
  for (const w of ['', 'signup', 'privacy']) {
    await a.p.goto(`${U}/${w}`);
    ok(`fits a phone: /${w}`, await a.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await a.p.goto(`${U}/signup`);
  await a.p.screenshot({ path: `${D}/signup-phone.png` });
} catch (e) {
  bad++;
  console.log('STOPPED', e.message);
}
await b.close();
console.log(bad ? `${bad} problem(s)` : 'ALL PASSED');
process.exit(bad ? 1 : 0);
