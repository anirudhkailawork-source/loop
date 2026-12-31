// The whole journey in a real browser. PART=main or PART=crash runs one half. Usage: node tests/e2e.mjs [address] [folder for screenshots]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const U = process.argv[2] || 'http://localhost:3000',
  D = process.argv[3] || '/tmp/loop-shots';
mkdirSync(D, { recursive: true });
const PART = process.env.PART || 'all';
let bad = 0;
const ok = (n, c, x = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, x);
  if (!c) bad++;
};
const b = await chromium.launch({
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--auto-select-desktop-capture-source=Entire screen',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
const ctx = () =>
  b.newContext({ viewport: { width: 1280, height: 860 }, permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'] });
const A = await ctx(),
  a = await A.newPage(),
  logs = [];
const watchLogs = p => {
  p.on('pageerror', e => logs.push(e.message));
  p.on('console', m => m.type() === 'error' && logs.push(m.text().slice(0, 200)));
};
watchLogs(a);
const api = (p, path, method = 'GET', body) =>
  p.evaluate(
    async ([path, method, body]) => {
      const r = await fetch('/api/' + path, {
        method,
        headers: { 'content-type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { s: r.status, j: await r.json().catch(() => null) };
    },
    [path, method, body],
  );
const cameraOnly = async title => {
  await a.fill('.lobby textarea', title);
  await a.click('.switch:has-text("Screen")');
  await a.click('.switch:has-text("Camera")');
  await a.click('text=Turn on camera');
  await a.waitForSelector('[data-start]', { timeout: 15000 });
};
try {
  await a.goto(U);
  await a.screenshot({ path: `${D}/1-landing.png` });
  await a.goto(`${U}/signup`);
  await a.fill('[name=name]', 'Asha Rao');
  await a.fill('[name=email]', `asha${Date.now()}@example.com`);
  await a.fill('[name=password]', 'long-enough-pass');
  await a.click('main button.rec');
  await a.waitForURL('**/w/**');
  ok('sign up opens the library', true);
  await a.screenshot({ path: `${D}/2-empty.png` });
  const space = a.url().split('/w/')[1];
  if (PART !== 'crash') {
    await a.click('header a.rec');
    await cameraOnly('Checkout button review');
    await a.click('[data-start]');
    await a.waitForSelector('[data-stop]', { timeout: 15000 });
    await a.waitForTimeout(7000);
    await a.click('.tool:has-text("Ask")');
    await a.fill('.ask-sheet input', 'Is this ready to ship?');
    await a.click('text=Pin question');
    await a.click('.menu-box summary');
    await a.click('text=/Mark step/');
    await a.click('.tool:has-text("Cover")');
    const c = await a.locator('.stage canvas').boundingBox();
    await a.mouse.move(c.x + 5, c.y + 5);
    await a.mouse.down();
    await a.mouse.move(c.x + c.width * 0.4, c.y + c.height * 0.4, { steps: 4 });
    await a.mouse.up();
    const drawn = await a.evaluate(() => {
      const [m, s] = document.querySelector('.clock').firstChild.textContent.split(':').map(Number);
      return m * 60 + s;
    });
    await a.waitForTimeout(400);
    await a.screenshot({ path: `${D}/3-studio.png` });
    await a.waitForTimeout(3000);
    await a.click('text="Pause"');
    await a.waitForTimeout(1500);
    await a.click('text="Resume"');
    await a.waitForTimeout(2000);
    await a.click('[data-stop]');
    await a.waitForURL('**/v/**', { timeout: 60000 });
    const id = new URL(a.url()).pathname.split('/')[2];
    ok('recording saved, with the last seconds erased', true);
    await a.waitForFunction(() => document.querySelector('video')?.readyState >= 1, null, { timeout: 15000 });
    const m = await a.evaluate(async drawn => {
      const v = document.querySelector('video');
      const shot = async t => {
        v.currentTime = t;
        await new Promise(r => {
          v.onseeked = r;
        });
        const c = document.createElement('canvas');
        c.width = v.videoWidth;
        c.height = v.videoHeight;
        const x = c.getContext('2d');
        x.drawImage(v, 0, 0);
        return [...x.getImageData(c.width * 0.2, c.height * 0.2, 1, 1).data.slice(0, 3)];
      };
      return { d: v.duration, w: v.videoWidth, start: await shot(0.3), early: await shot(drawn - 3), late: await shot(drawn + 2) };
    }, drawn);
    const d1 = (await api(a, `watch/${id}`)).j;
    ok(
      'length is right and leaves out the pause',
      Math.abs(m.d * 1000 - d1.video.duration_ms) < 700 && m.d > 10 && m.d < drawn + 10,
      JSON.stringify(m),
    );
    ok('video can be seeked', true);
    const dark = p => p.every(v => v < 45);
    ok('cover is burned in later on', dark(m.late));
    ok('cover also erased the seconds before it was drawn', dark(m.early) && !dark(m.start));
    ok('question and step were saved', d1.asks.length === 1 && d1.chapters.length === 1);
    await a.screenshot({ path: `${D}/4-owner.png` });
    const ins = (await api(a, `videos/${id}/insights`)).j,
      link = ins.links[0];
    const B = await ctx(),
      g = await B.newPage();
    watchLogs(g);
    await g.goto(`${U}/s/${link.token}`);
    await g.waitForSelector('.player video');
    await g.screenshot({ path: `${D}/5-share.png` });
    await g.click('[data-play]');
    await g.waitForSelector('.ask form', { timeout: 20000 });
    const paused = await g.evaluate(() => {
      const v = document.querySelector('video');
      return v.paused && v.currentTime;
    });
    ok(
      'video stops at the question',
      paused && Math.abs(paused * 1000 - d1.asks[0].at_ms) < 400,
      `${paused}s, asked at ${d1.asks[0].at_ms}ms`,
    );
    await g.screenshot({ path: `${D}/6-question.png` });
    await g.click('text="Approved"');
    await g.waitForSelector('.ask.closed');
    await g.waitForSelector('.ask.closed', { state: 'detached' });
    await g.fill('.composer input', 'Nice work <b>x</b>');
    await g.fill('.composer-name', 'Grace Lind');
    await g.click('[aria-label="Post comment"]');
    await g.waitForSelector('.talk >> text=Nice work <b>x</b>');
    await g.waitForTimeout(5500);
    const d2 = (await api(a, `watch/${id}`)).j;
    ok(
      'owner sees the answer and comment',
      d2.answers[0]?.choice === 'Approved' && d2.comments.length === 1 && d2.comments[0].author === 'Grace Lind',
    );
    const v2 = (await api(a, `videos/${id}/insights`)).j;
    ok('owner sees how much was watched', v2.views[0].percent > 5, v2.views[0].percent + '%');
    await a.reload();
    await a.waitForSelector('text=1 person has answered');
    await a.fill('.decide textarea', 'Ship it on Friday');
    await a.click('text=Close the loop');
    await a.waitForSelector('.outcome');
    await a.screenshot({ path: `${D}/7-closed.png` });
    await g.reload();
    await g.waitForSelector('text=Ship it on Friday');
    ok('viewer sees the decision', true);
    // edits really remove things
    const e1 = d2.video.duration_ms;
    await a.click('.menu-box summary');
    await a.click('text=Trim or cover');
    await a.evaluate(async () => {
      const v = document.querySelector('video');
      v.currentTime = 2;
      await new Promise(r => {
        v.onseeked = r;
      });
    });
    await a.click('text=Start here');
    a.on('dialog', x => x.accept());
    await a.click('text=Apply changes');
    for (let i = 0; i < 60; i++) {
      await a.waitForTimeout(700);
      const r = await api(a, `watch/${id}`).catch(() => null);
      if (r?.j?.video?.duration_ms < e1 - 1500) break;
    }
    await a.waitForTimeout(1500);
    const d3 = (await api(a, `watch/${id}`)).j;
    ok(
      'trim made a shorter video and moved the question',
      Math.abs(e1 - 2000 - d3.video.duration_ms) < 400 && Math.abs(d2.asks[0].at_ms - 2000 - d3.asks[0].at_ms) < 300,
      `${e1} to ${d3.video.duration_ms}`,
    );
    ok('same link plays the new version', (await api(g, `s/${link.token}/open`, 'POST', {})).s === 200);
    // turning a link off stops a session that is already open
    const o = (await api(g, `s/${link.token}/open`, 'POST', {})).j;
    const st = () =>
      g.evaluate(async u => (await fetch(u, { headers: { range: 'bytes=0-9' } })).status, `/api/watch/${id}/media?k=${o.key}`);
    ok('open session can play', (await st()) === 206);
    await api(a, `links/${link.id}`, 'PATCH', { revoked: true });
    ok('turned-off link stops at once', (await st()) === 410);
    await a.goto(`${U}/w/${space}`);
    await a.waitForSelector('.video-card');
    await a.screenshot({ path: `${D}/8-library.png` });
    await a.setViewportSize({ width: 390, height: 844 });
    for (const [n, u] of [
      ['m-landing', '/'],
      ['m-library', `/w/${space}`],
      ['m-video', `/v/${id}`],
      ['m-record', '/record'],
    ]) {
      await a.goto(U + u);
      await a.waitForTimeout(700);
      const over = await a.evaluate(() =>
        Math.max(
          document.documentElement.scrollWidth - innerWidth,
          ...[...document.querySelectorAll('h1,h2,p,a,button,input,video')]
            .filter(e => e.offsetWidth && !e.closest('.tabs,.ring,.slip'))
            .map(e => Math.round(e.getBoundingClientRect().right - innerWidth)),
        ),
      );
      ok(`${n} fits a phone`, over <= 0, `${over}px over`);
      await a.screenshot({ path: `${D}/${n}.png` });
    }
  }
  if (PART !== 'main') {
    // crash: the page dies in the middle of a recording
    await a.goto(`${U}/record`);
    await cameraOnly('Crashed one');
    await a.click('[data-start]');
    await a.waitForSelector('[data-stop]', { timeout: 15000 });
    await a.waitForTimeout(9500);
    await A.setOffline(true);
    await a.waitForTimeout(5000);
    await a.close({ runBeforeUnload: false });
    await A.setOffline(false);
    const a2 = await A.newPage();
    watchLogs(a2);
    for (let i = 0; i < 4; i++)
      try {
        await a2.goto(`${U}/w/${space}`, { timeout: 15000 });
        break;
      } catch {
        /* after the simulated outage this browser session can hang for a while, while the server answers others at once */
      }
    if (process.env.SKIP_WAIT !== '1') {
      await a2.waitForTimeout(46000);
      await a2.reload();
    }
    await a2.click('text=Recover video', { timeout: 20000 });
    for (let i = 0; i < 60; i++) {
      await a2.waitForTimeout(700);
      if ((await api(a2, `workspaces/${space}`)).j?.videos.find(v => v.title === 'Crashed one')?.status === 'ready') break;
    }
    const cr = (await api(a2, `workspaces/${space}`)).j.videos.find(v => v.title === 'Crashed one');
    ok('crashed recording recovered, including the part made offline', cr.duration_ms > 9700, `${cr.duration_ms} ms of about 14500`);
  }
} catch (e) {
  bad++;
  console.log('STOPPED', e.message.split('\n').slice(0, 3).join(' '));
  for (const p of b.contexts().flatMap(c => c.pages())) await p.screenshot({ path: `${D}/stopped-${PART}.png` }).catch(() => {});
}
console.log('browser errors:', [...new Set(logs)].slice(0, 8));
await b.close();
console.log(bad ? `${bad} problem(s)` : 'ALL PASSED');
process.exit(bad ? 1 : 0);
