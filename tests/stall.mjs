// The video request hangs, as it sometimes does on a bad connection. Usage: node tests/stall.mjs [address]
import { chromium } from 'playwright';
const U = process.argv[2] || 'http://localhost:3000';
let bad = 0;
const ok = (n, c, x = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, x);
  if (!c) bad++;
};
const b = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
});
const c = await b.newContext({ viewport: { width: 1280, height: 860 }, permissions: ['camera', 'microphone'] }),
  p = await c.newPage();
await p.goto(`${U}/signup`);
await p.fill('[name=name]', 'Stall Test');
await p.fill('[name=email]', `stall${Date.now()}@example.com`);
await p.fill('[name=password]', 'long-enough-pass');
await p.click('main button.rec');
await p.waitForURL('**/w/**');
await p.click('header a.rec');
await p.click('.switch:has-text("Screen")');
await p.click('.switch:has-text("Camera")');
await p.click('text=Turn on camera');
await p.waitForSelector('[data-start]', { timeout: 20000 });
await p.click('[data-start]');
await p.waitForSelector('[data-stop]', { timeout: 20000 });
await p.waitForTimeout(4000);
await p.click('[data-stop]');
await p.waitForURL('**/v/**', { timeout: 40000 });
const V = p.url().split('?')[0];
const at = async (hang, delay = 0) => {
  const q = await c.newPage(),
    seen = new Set();
  await q.route(/\/media(\?|$)/, async r => {
    seen.add(r.request().url());
    if (seen.size <= hang) return;
    /* never answered */ if (delay) await new Promise(z => setTimeout(z, delay));
    await r.continue().catch(() => {});
  });
  const T = Date.now();
  await q.goto(V, { waitUntil: 'domcontentloaded' });
  return { q, seen, s: () => (Date.now() - T) / 1000 };
};
const ready = (q, ms) =>
  q
    .waitForFunction(() => document.querySelector('video')?.readyState >= 1, null, { timeout: ms })
    .then(
      () => true,
      () => false,
    );
await Promise.all([
  (async () => {
    const { q, seen, s } = await at(0);
    const r = await ready(q, 15000),
      t = s();
    await q.waitForTimeout(7000);
    ok('a healthy video is asked for once', r && seen.size === 1, `${t}s, ${seen.size} address`);
  })(),
  (async () => {
    const { q, seen } = await at(0, 3000);
    const r = await ready(q, 15000);
    ok('a slow answer is not interrupted', r && seen.size === 1, `${seen.size} address`);
  })(),
  (async () => {
    const { q, seen, s } = await at(1);
    const r = await ready(q, 15000);
    ok('one stuck request: it loads by itself', r && seen.size === 2, `${s()}s`);
  })(),
  (async () => {
    const { q } = await at(1);
    await q.waitForSelector('[aria-label=Play]');
    await q.click('[aria-label=Play]').catch(() => {});
    const r = await ready(q, 15000);
    await q.waitForTimeout(1500);
    ok(
      'it plays by itself if play was already pressed',
      r &&
        (await q.evaluate(() => {
          const v = document.querySelector('video');
          return !v.paused || v.currentTime > 0.5;
        })),
    );
  })(),
  (async () => {
    const { q, s } = await at(4);
    const m = await q.waitForSelector('text=The video did not load', { timeout: 60000 }).then(
      () => true,
      () => false,
    );
    ok('when nothing helps it says so', m, `${s()}s`);
    await q.click('text="Try again"');
    ok('"Try again" works after that', await ready(q, 15000));
  })(),
]);
await b.close();
console.log(bad ? `${bad} problem(s)` : 'ALL PASSED');
process.exit(bad ? 1 : 0);
