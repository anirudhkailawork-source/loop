// The rest of the features, in a real browser. PART=starts|nomic|basics|screen|frame|edit|team. Usage: node tests/features.mjs [address] [screenshot folder]
import { chromium } from 'playwright';
import { mkdirSync, statSync } from 'node:fs';
const U = process.argv[2] || 'http://localhost:3000',
  D = process.argv[3] || '/tmp/loop-shots',
  P = process.env.PART || 'all';
mkdirSync(D, { recursive: true });
let bad = 0;
const ok = (n, c, x = '') => {
    console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x);
    if (!c) bad++;
  },
  logs = [];
const b = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
});
const page = async () => {
  const c = await b.newContext({
      viewport: { width: 1280, height: 860 },
      permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'],
      acceptDownloads: true,
    }),
    p = await c.newPage();
  p.on('pageerror', e => logs.push(e.message));
  p.on('dialog', d => d.accept());
  return p;
};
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
const signup = async (p, name, next = '/home') => {
  await p.goto(`${U}/signup?next=${encodeURIComponent(next)}`);
  await p.fill('[name=name]', name);
  await p.fill('[name=email]', `${name.split(' ')[0]}${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`);
  await p.fill('[name=password]', 'long-enough-pass');
  await p.click('main button.rec');
};
const record = async (p, kind, ms, title) => {
  const box = p.locator('.lobby textarea');
  if (title) await box.fill(title);
  if (kind === 'Camera') await p.click('.switch:has-text("Screen")');
  await p.click('.switch:has-text("Camera")');
  await p.click('.lobby-go button');
  await p.click('[data-start]', { timeout: 12000 }); // with a camera in it, the picture is arranged first
  await p.waitForSelector('[data-stop]', { timeout: 30000 });
  await p.waitForTimeout(ms);
};
const more = async (p, choice) => {
  await p.click('.menu-box summary');
  await p.click(`.menu-box >> text=${choice}`);
  await p.waitForSelector('.menu-box:not([open])', { state: 'attached', timeout: 3000 }).catch(() => {}); // it closes a moment later
};
const answer = async (p, act) => {
  await p.click('.pin-ask');
  await act();
  await p.waitForSelector('.ask.closed');
};
const color = (p, t, x, y) =>
  p.evaluate(
    async ([t, x, y]) => {
      const v = document.querySelector('video');
      v.pause();
      v.currentTime = t;
      await new Promise(r => {
        v.onseeked = r;
      });
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      const g = c.getContext('2d');
      g.drawImage(v, 0, 0);
      return [...g.getImageData(c.width * x, c.height * y, 1, 1).data.slice(0, 3)];
    },
    [t, x, y],
  );
const parts = {
  async starts() {
    const a = await page();
    await signup(a, 'Uma Day', '/record?for=draft');
    await a.waitForURL('**/record?for=draft');
    await record(a, 'Camera', 1500);
    await a.click('.tool:has-text("Ask")');
    await a.click('text="Which hook should open the video?"');
    await a.waitForTimeout(1500);
    await a.click('.tool:has-text("Ask")');
    await a.click('text="Can you change this part before we post?"');
    await a.waitForTimeout(800);
    await a.click('[data-stop]');
    await a.waitForURL('**/v/**', { timeout: 40000 });
    const d = (await api(a, `watch/${new URL(a.url()).pathname.split('/')[2]}`)).j;
    ok(
      'a ready-made start pins its questions where you clicked',
      d.asks.length === 2 &&
        d.asks[0].options.length === 2 &&
        d.asks[1].at_ms - d.asks[0].at_ms > 1200 &&
        d.video.title === 'Notes on your draft',
      JSON.stringify(d.asks),
    );
  },
  async nomic() {
    const a = await page();
    await a.addInitScript(() => {
      window.asked = 0;
      const show = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getDisplayMedia = o => (window.asked++, show(o));
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('none', 'NotFoundError');
      };
    });
    await signup(a, 'Nils Quiet', '/record');
    await a.waitForURL('**/record');
    await a.fill('.lobby textarea', 'No microphone');
    await a.dblclick('.lobby-go button');
    await a.waitForSelector('[data-stop]', { timeout: 30000 });
    ok('a double click asks for the screen once', (await a.evaluate(() => window.asked)) === 1);
    ok('a missing microphone is said, not fatal', await a.locator('text=Recording without your microphone').isVisible());
    await a.waitForTimeout(1500);
    await a.screenshot({ path: `${D}/f-nomic.png` });
    await a.click('[data-stop]');
    await a.waitForURL('**/v/**', { timeout: 40000 });
    await a.waitForFunction(() => document.querySelector('video')?.readyState >= 1);
    ok('a silent recording plays', (await a.evaluate(() => document.querySelector('video').duration)) > 1);
  },
  async basics() {
    const a = await page();
    await signup(a, 'Ravi Again', '/record');
    await a.waitForURL('**/record');
    await a.fill('.lobby textarea', 'Second take');
    await a.click('.lobby-go button');
    await a.waitForSelector('[data-stop]', { timeout: 30000 });
    await a.waitForTimeout(6000);
    await a.click('[aria-label="Start over"]');
    await a.waitForSelector('.countdown');
    await a.waitForSelector('[data-stop]', { timeout: 30000 });
    await a.waitForTimeout(3000);
    await a.click('[data-stop]');
    await a.waitForURL('**/v/**', { timeout: 40000 });
    const key = (await a.locator('.link-ready-do a').getAttribute('href')).split('/s/')[1];
    const stranger = await page();
    const opens = async () => {
      await stranger.goto(`${U}/s/${key}`);
      await stranger.waitForTimeout(1200);
      return stranger.locator('[data-play]').isVisible();
    };
    ok('a new video opens for anyone with the link', await opens());
    await a.click('text=Private');
    await a.waitForSelector('text=The link is off');
    ok('a private one does not', !(await opens()));
    await a.click('text=Public');
    await a.waitForSelector('text=Anyone with the link');
    ok('a public one opens again', await opens());
    for (const [choice, seen] of [
      ['Private', false],
      ['Public', true],
    ]) {
      await a.goto(a.url().split('?')[0]);
      await a.click(`.top .slide >> text=${choice}`);
      await a.waitForSelector(`.top .slide [aria-pressed=true]:has-text("${choice}"):not(:disabled)`);
      await a.reload();
      await a.waitForSelector(`.top .slide [aria-pressed=true]:has-text("${choice}")`);
      ok(`later it can be made ${choice.toLowerCase()}, and stays so`, (await opens()) === seen);
    }
    const id = a.url().match(/v\/([0-9a-f-]+)/)[1];
    const { video } = (await api(a, `watch/${id}`)).j;
    ok('starting over keeps only the second take', video.duration_ms > 2000 && video.duration_ms < 5500, video.duration_ms);
    await a.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
    const sound = await a.evaluate(async () => {
      const file = await (await fetch(document.querySelector('video').src)).arrayBuffer();
      const heard = (await new AudioContext().decodeAudioData(file)).getChannelData(0);
      return Math.max(...heard.slice(0, 96000).map(Math.abs));
    });
    ok('the second take has sound', sound > 0.01, sound);
    const { token } = (await api(a, `videos/${id}/insights`)).j.links[0];
    await a.goto(`${U}/home`);
    await a.waitForSelector('.video-card');
    ok('the first take is gone from the library', (await a.locator('.video-card').count()) === 1);

    await a.goto(`${U}/record`);
    const mics = a.locator('.device select option');
    await mics.nth(1).waitFor({ state: 'attached', timeout: 8000 });
    ok('the microphone can be chosen', (await mics.count()) > 2);

    const g = await page();
    await g.goto(`${U}/s/${token}`);
    await g.click('[data-play]');
    await g.click('[aria-label="Heart"]');
    await g.waitForSelector('.timeline .reaction');
    ok('a viewer reacts with one tap, without a name', await g.locator('.reacted').isVisible());
    const got = (await api(a, `watch/${id}`)).j.comments;
    ok('the reaction reaches the owner', got.length === 1 && got[0].body === '💜', JSON.stringify(got));
  },
  async screen() {
    const a = await page();
    await signup(a, 'Sam Lee', '/record');
    await a.waitForURL('**/record');
    const w = await a.context().newPage();
    await w.setContent('<title>Other tab</title>');
    await a.bringToFront();
    await record(a, 'Screen and camera', 5000, 'Screen test');
    await a.screenshot({ path: `${D}/f-screen.png` });
    await w.bringToFront();
    await a.waitForTimeout(3000); // the recording tab is hidden now, as in real use
    await a.bringToFront();
    await a.click('[data-stop]');
    await a.waitForURL('**/v/**', { timeout: 40000 });
    await a.waitForFunction(() => document.querySelector('video')?.readyState >= 1);
    const len = await a.evaluate(() => document.querySelector('video').duration),
      c = await color(a, 1, 0.3, 0.9);
    await a.evaluate(() => {
      const v = document.querySelector('video'),
        k = document.createElement('canvas');
      k.width = 320;
      k.height = 180;
      const g = k.getContext('2d');
      window.pic = async t => {
        v.currentTime = t;
        await new Promise(r => {
          v.onseeked = r;
        });
        g.drawImage(v, 0, 0, 320, 180);
        return [...g.getImageData(0, 0, 320, 180).data];
      };
    }); // the test browser supplies a moving test picture instead of a real screen
    const moved = await a.evaluate(async d => {
      const x = await window.pic(d - 2.2),
        y = await window.pic(d - 1.2);
      let n = 0;
      for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i + 1] - y[i + 1]) > 40) n++;
      return n;
    }, len);
    const ring = await a.evaluate(async () => {
      const p = await window.pic(3);
      let n = 0;
      for (let i = 0; i < p.length; i += 4) if (p[i] > 190 && p[i + 1] > 190 && p[i + 2] > 190) n++;
      return n;
    });
    ok('screen is recorded', c[1] > 90, c);
    ok('it keeps recording while its tab is hidden', len > 7 && moved > 200, `${len}s, ${moved} pixels changed`);
    ok('camera bubble is in the picture', ring > 60, ring);
  },
  async frame() {
    const a = await page();
    await signup(a, 'Fay Crop', '/record');
    await a.waitForURL('**/record');
    await a.click('.switch:has-text("Camera")');
    await a.click('.switch:has-text("Part of it")');
    await a.click('.lobby-go button');
    const box = async () => a.locator('.stage').boundingBox();
    const drag = async (x1, y1, x2, y2) => {
      const b = await box();
      await a.mouse.move(b.x + b.width * x1, b.y + b.height * y1);
      await a.mouse.down();
      await a.mouse.move(b.x + b.width * x2, b.y + b.height * y2, { steps: 5 });
      await a.screenshot({ path: `${D}/f-frame-${x1}.png` });
      await a.mouse.up();
    };
    await a.waitForSelector('text=Drag over the part');
    ok('recording waits until a part is chosen', await a.locator('[data-start]').isDisabled());
    const before = await box();
    await drag(0.1, 0.1, 0.5, 0.9);
    await a.waitForSelector('text=Drag yourself');
    const after = await box();
    const wanted = (before.width / before.height) * 0.5;
    ok(
      'the picture takes the shape of the part',
      Math.abs(after.width / after.height / wanted - 1) < 0.06,
      `${after.width / after.height} ${wanted}`,
    );
    await drag(0.8, 0.8, 0.25, 0.3);
    await a.click('.tool:has-text("Size")');
    await a.click('summary[aria-label=Background]');
    await a.click('.looks [data-look=paper]');
    await a.waitForSelector('.looks [data-look=paper][aria-pressed=true]:not(:disabled)', { timeout: 30000 });
    await a.keyboard.press('Escape');
    await a.click('[data-start]');
    await a.waitForSelector('[data-stop]', { timeout: 30000 });
    await a.waitForTimeout(2500);
    await a.click('[data-stop]');
    await a.waitForURL('**/v/**', { timeout: 40000 });
    await a.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
    const seen = await a.evaluate(async () => {
      const v = document.querySelector('video');
      v.currentTime = 1;
      await new Promise(r => (v.onseeked = r));
      const g = Object.assign(document.createElement('canvas'), { width: v.videoWidth, height: v.videoHeight }).getContext('2d');
      g.drawImage(v, 0, 0);
      const white = (x, y, w, h) => {
        const d = g.getImageData(x * v.videoWidth, y * v.videoHeight, w * v.videoWidth, h * v.videoHeight).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 190 && d[i + 1] > 190 && d[i + 2] > 190) n++;
        return n;
      };
      const spot = g.getImageData(0.25 * v.videoWidth, 0.3 * v.videoHeight - 0.16 * v.videoHeight, 1, 1).data; // inside the camera circle, above its middle
      return {
        wall: spot[0] > 180 && spot[2] > 150,
        shape: v.videoWidth / v.videoHeight,
        here: white(0, 0, 1, 0.6),
        there: white(0, 0.6, 1, 0.4),
      };
    });
    ok('the video shows only that part', Math.abs(seen.shape / wanted - 1) < 0.06, JSON.stringify(seen));
    ok('the room is replaced in the video', seen.wall, JSON.stringify(seen));
    ok('the camera is where it was dragged', seen.here > 200 && seen.there < 20, JSON.stringify(seen));
  },
  async edit() {
    const a = await page();
    await signup(a, 'Eve Ray', '/record');
    await a.waitForURL('**/record');
    await record(a, 'Camera', 6500, 'Edit me');
    await a.click('[data-stop]');
    await a.waitForURL('**/v/**', { timeout: 40000 });
    const id = new URL(a.url()).pathname.split('/')[2],
      v = () => api(a, `watch/${id}`).then(r => r.j);
    await a.waitForFunction(() => document.querySelector('video')?.readyState >= 1);
    await a.click('text=Pin a question to this moment');
    await a.fill('.answer-card form input', 'Which colour?');
    await a.click('text="Pick one"');
    await a.fill('[aria-label="Option 1"]', 'Red');
    await a.fill('[aria-label="Option 2"]', 'Blue');
    await a.click('.answer-card >> text="Pin question"');
    await a.waitForSelector('text=Which colour?');
    ok('question added after recording', (await v()).asks[0]?.options.length === 2);
    const before = await color(a, 3, 0.2, 0.2);
    await more(a, 'Trim or cover');
    await a.click('text="Draw a cover"');
    await a.waitForFunction(() => scrollY === 0);
    const x = await a.locator('.player video').boundingBox();
    await a.mouse.move(x.x + 5, x.y + 5);
    await a.mouse.down();
    await a.mouse.move(x.x + x.width * 0.4, x.y + x.height * 0.4, { steps: 4 });
    await a.mouse.up();
    await a.click('text=Silence around here');
    await a.screenshot({ path: `${D}/f-edit.png` });
    const u0 = (await v()).video.updated_at;
    await a.click('text=Apply changes');
    for (let i = 0; i < 60 && (await v().catch(() => null))?.video.updated_at === u0; i++) await a.waitForTimeout(700);
    await a.waitForTimeout(1500);
    await a.waitForFunction(() => document.querySelector('video')?.readyState >= 1);
    const during = await color(a, 3, 0.2, 0.2),
      after = await color(a, 6, 0.2, 0.2);
    ok(
      'cover added afterwards is burned in, only where asked',
      before[1] > 90 && during.every(n => n < 50) && after[1] > 90,
      JSON.stringify([before, during, after]),
    );
    const vol = await a.evaluate(async id => {
      const buf = await (await fetch(`/api/watch/${id}/download`)).arrayBuffer(),
        d = (await new OfflineAudioContext(1, 48000, 48000).decodeAudioData(buf)).getChannelData(0),
        peak = (s, e) => {
          let m = 0;
          for (let i = s * 48000; i < e * 48000; i++) m = Math.max(m, Math.abs(d[i | 0] || 0));
          return m;
        };
      return [peak(2.3, 3.7), peak(4.3, 6.3)];
    }, id);
    ok('silenced part has no sound left', vol[0] < 0.002 && vol[1] > 0.01, vol);
    await more(a, 'Links and rules');
    await a.click('text=New link for someone');
    await a.fill('dialog [name=label]', 'Acme');
    await a.fill('dialog [name=password]', 'open-sesame');
    await a.check('dialog [name=ask_name]');
    await a.click('dialog >> text="Save"');
    await a.waitForSelector('text="Acme"');
    await a.screenshot({ path: `${D}/f-share.png` });
    const l = (await api(a, `videos/${id}/insights`)).j.links.find(l => l.label === 'Acme');
    const g = await page();
    await g.goto(`${U}/s/${l.token}`);
    await g.fill('[name=password]', 'open-sesame');
    await g.fill('[name=name]', 'Zed');
    await g.click('text="Watch"');
    await g.waitForSelector('.player video');
    await answer(g, () => g.click('.ask >> text="Blue"'));
    const d = await v();
    ok('named viewer answered through the page', d.answers[0]?.author === 'Zed' && d.answers[0]?.choice === 'Blue');
    await a.reload();
    await more(a, 'Copy as text');
    const t = await a.evaluate(() => navigator.clipboard.readText());
    ok('copy as text has the answer', t.includes('Which colour?') && t.includes('Zed: Blue'), t);
    const [dl] = await Promise.all([a.waitForEvent('download'), more(a, 'Download')]);
    ok('download gives a real file', statSync(await dl.path()).size > 20000);
    const f = await page();
    const main = (await api(a, `videos/${id}/insights`)).j.links[0];
    await f.goto(`${U}/login`);
    await f.setContent(`<iframe src="${U}/embed/${main.token}" width=720 height=480></iframe>`);
    const fr = f.frameLocator('iframe');
    await fr.locator('video').waitFor({ timeout: 10000 });
    ok(
      'embed plays inside another page',
      await fr.locator('video').evaluate(
        v =>
          new Promise(r => {
            if (v.readyState >= 1) r(true);
            v.onloadedmetadata = () => r(true);
            setTimeout(() => r(false), 6000);
          }),
      ),
    );
    await more(a, 'Record a new take');
    await a.waitForURL('**/record?again=**');
    await record(a, 'Camera', 3000);
    await a.click('[data-stop]');
    await a.waitForURL('**/v/**', { timeout: 40000 });
    const n = await v();
    ok(
      'new take plays on the same link',
      n.video.version === 2 && n.video.duration_ms < 5000 && (await api(g, `s/${main.token}/open`, 'POST', {})).s === 200,
      n.video,
    );
  },
  async team() {
    const a = await page();
    await signup(a, 'Tia Oak');
    await a.waitForURL('**/w/**');
    const space = a.url().split('/w/')[1];
    await a.click('text=Ask someone for one');
    await a.fill('dialog [name=title]', 'Show me the bug');
    await a.fill('dialog [name=message]', 'On your phone if you can');
    await a.click('text=Create link');
    const link = await a.locator('dialog input[readonly]').inputValue();
    await a.click('[aria-label=Close]');
    const g = await page();
    await g.goto(link);
    await g.screenshot({ path: `${D}/f-request.png` });
    await g.fill('[aria-label="Your name"]', 'Gus');
    await record(g, 'Camera', 3000);
    await g.click('[data-stop]');
    await g.waitForSelector('text="Sent"', { timeout: 40000 });
    ok('guest recorded without an account', true);
    await a.reload();
    await a.waitForSelector('text=From Gus');
    ok('it arrived in the library', true);
    await a.click('.pills >> text=People');
    await a.click('text=Create invite link');
    await a.waitForSelector('text=Copy invite link');
    const inv = (await api(a, `workspaces/${space}`)).j.space.invite;
    const m = await page();
    await signup(m, 'Mel Kay', `/join/${inv}`);
    await m.click('text="Join workspace"');
    await m.waitForURL(`**/w/${space}`);
    ok('teammate joined with the invite', true);
    const vid = (await api(a, `workspaces/${space}`)).j.videos[0].id;
    await api(a, `videos/${vid}`, 'PATCH', { visibility: 'workspace' });
    await api(a, `videos/${vid}/asks`, 'POST', { at_ms: 500, kind: 'text', prompt: 'What next?' });
    await m.reload();
    await m.click('text=/Waiting on you/');
    await m.waitForSelector('text=Needs your answer');
    ok('teammate sees what is waiting on them', true);
    await m.click('a.video-card');
    await m.waitForTimeout(500);
    await answer(m, async () => {
      await m.fill('.ask textarea', 'Fix the header');
      await m.click('.ask >> text="Send"');
    });
    ok('teammate answered', (await api(a, `watch/${vid}`)).j.answers[0]?.body === 'Fix the header');
    await more(a, 'New folder');
    await a.fill('dialog [name=name]', 'Bugs');
    await a.click('dialog >> text="Save"');
    await a.click('.pills >> text=Videos');
    await a.waitForSelector('.tabs >> text="Bugs"');
    const fo = (await api(a, `workspaces/${space}`)).j.folders[0];
    await api(a, `videos/${vid}`, 'PATCH', { folder_id: fo.id });
    await a.reload();
    await a.click('.tabs >> text="Bugs"');
    ok('folder shows its video', (await a.locator('.video-card').count()) === 1);
    await a.fill('[type=search]', 'zzz');
    ok('search filters', (await a.locator('.video-card').count()) === 0);
    await a.fill('[type=search]', '');
    await a.screenshot({ path: `${D}/f-library.png` });
  },
};
for (const [n, f] of Object.entries(parts))
  if (P === 'all' || P === n)
    try {
      await f();
    } catch (e) {
      bad++;
      console.log('STOPPED', n, e.message.split('\n').slice(0, 4).join(' '));
      let i = 0;
      for (const p of b.contexts().flatMap(c => c.pages())) await p.screenshot({ path: `${D}/stopped-${n}-${i++}.png` }).catch(() => {});
    }
if (logs.length) console.log('browser errors:', [...new Set(logs)].slice(0, 5));
await b.close();
console.log(bad ? `${bad} problem(s)` : 'ALL PASSED');
process.exit(bad ? 1 : 0);
