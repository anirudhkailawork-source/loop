// Films the product for the home page: one real recording, from the first click to the decision. Everything in it happens in the running app.
// Usage: node scripts/make-film.mjs [address] [folder]
import { chromium } from 'playwright';
import { closeSync, mkdtempSync, openSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { camera, develop } from './film/camera.mjs';
import { play, shop } from './film/shop.mjs';
import { writer } from './film/writer.mjs';
const [U = 'http://localhost:3000', out = 'public'] = process.argv.slice(2);
const size = { width: 1600, height: 900 },
  temp = mkdtempSync(join(tmpdir(), 'film-'));
const NOTE =
  '<span class="note" style="position:absolute;left:214px;bottom:0;padding:17px 26px;border:2px dashed #6b4e9b;border-radius:18px;background:#fff;font-weight:600;white-space:nowrap">Our cost \u20ac52</span>';

// 1. The screen being recorded: the lamp shop, with a private note beside the price. The browser gets it as its camera.
const draw = await chromium.launch();
const page = await draw.newPage({ viewport: { width: 1280, height: 720 } });
await page.setContent(shop(NOTE) + '<style>svg { display: none }</style>');
await page.evaluate(() => document.fonts.ready);
const note = await page.locator('.note').boundingBox();
const raw = openSync(join(temp, 'screen.y4m'), 'w');
writeSync(raw, 'YUV4MPEG2 W1280 H720 F10:1 Ip A1:1 C420\n');
const blank = await draw.newPage();
for (let i = 0; i < 28; i++) {
  await play(page, 84 + i, 140);
  const yuv = await blank.evaluate(
    async jpg => {
      const im = new Image();
      im.src = 'data:image/jpeg;base64,' + jpg;
      await im.decode();
      const g = new OffscreenCanvas(1280, 720).getContext('2d');
      g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, 1280, 720).data,
        o = new Uint8Array(1280 * 720 * 1.5);
      let n = 0;
      for (let j = 0; j < d.length; j += 4) o[n++] = 16 + 0.257 * d[j] + 0.504 * d[j + 1] + 0.098 * d[j + 2];
      for (const [r, v, b] of [
        [-0.148, -0.291, 0.439],
        [0.439, -0.368, -0.071],
      ])
        for (let y = 0; y < 720; y += 2)
          for (let x = 0; x < 1280; x += 2) {
            const j = (y * 1280 + x) * 4;
            o[n++] = 128 + r * d[j] + v * d[j + 1] + b * d[j + 2];
          }
      return o.toBase64();
    },
    (await page.screenshot({ type: 'jpeg', quality: 95 })).toString('base64'),
  );
  writeSync(raw, 'FRAME\n');
  writeSync(raw, Buffer.from(yuv, 'base64'));
}
closeSync(raw);

// 2. The app, used for real.
const b = await chromium.launch({
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-video-capture=${join(temp, 'screen.y4m')}`,
    '--autoplay-policy=no-user-gesture-required',
  ],
});
const visitor = async () => {
  const p = await (await b.newContext({ viewport: size, permissions: ['camera', 'microphone'] })).newPage();
  p.setDefaultTimeout(30000);
  return p;
};
const mira = await visitor();
await mira.goto(`${U}/signup`);
await mira.fill('[name=name]', 'Mira Sen');
await mira.fill('[name=email]', `film${Date.now()}@example.com`);
await mira.fill('[name=password]', 'long-enough-pass');
await mira.click('main button.rec');
await mira.waitForURL('**/w/**');
await mira.goto(`${U}/record`);
await mira.click('.switch:has-text("Screen")');
await mira.click('.switch:has-text("Camera")');
await mira.fill('.lobby textarea', 'New product page');
await mira.click('.lobby-go .btn');
await mira.click('[data-start]');
await mira.waitForSelector('[data-stop]');

const one = await camera(mira, size);
const stage = await mira.locator('.stage').boundingBox();
const on = (x, y) => [stage.x + (stage.width * x) / 1280, stage.y + (stage.height * y) / 720];
await one.roll(true);
await one.wait(350);
await one.click('.tool:has-text("Cover")', 600); // a cover reaches five seconds back, so it has to come early to erase everything
await one.look(on(note.x, note.y), 1.55);
await one.go(on(note.x - 12, note.y - 14), 650);
await mira.mouse.down();
await one.go(on(note.x + note.width + 14, note.y + note.height + 14), 700);
await mira.mouse.up();
await one.wait(900);
await one.look('.tool:has-text("Ask")', 1.5);
await one.click('.tool:has-text("Ask")', 900);
await one.wait(250);
await one.type('Which button do we ship?');
await one.click('.ask-sheet >> text="Pick one"', 500);
await one.click('[aria-label="Option 1"]', 450);
await one.type('Dark');
await one.click('[aria-label="Option 2"]', 350);
await one.type('Light');
await one.click('text="Pin question"', 500);
await one.look(null);
await one.wait(700);
await one.click('[data-stop]', 800);
await one.wait(500);
await one.cut();
await mira.waitForURL('**/v/**', { timeout: 60000 });
await mira.waitForSelector('.player video');
const id = new URL(mira.url()).pathname.split('/')[2];
const get = path => mira.evaluate(async p => (await fetch('/api/' + p)).json(), path);
const link = (await get(`videos/${id}/insights`)).links[0].token;
const askAt = (await get(`watch/${id}`)).asks[0].at_ms / 1000;

const shows = await mira.evaluate(
  async ([x, y]) => {
    const v = document.querySelector('.player video'),
      g = new OffscreenCanvas(1280, 720).getContext('2d'),
      seen = [];
    for (let t = 0; t < v.duration - 0.2; t += 0.5) {
      v.currentTime = t;
      await new Promise(r => (v.onseeked = r));
      g.drawImage(v, 0, 0, 1280, 720);
      if (g.getImageData(x, y, 1, 1).data[0] > 60) seen.push(t);
    }
    return seen;
  },
  [Math.round(note.x + 12), Math.round(note.y + note.height / 2)],
);
if (shows.length) throw new Error(`The private note can be seen at ${shows.join(', ')} s`);

const priya = await visitor();
await priya.goto(`${U}/s/${link}`);
await priya.waitForSelector('.cover');
await priya.waitForTimeout(900);
const two = await camera(priya, size);
await two.roll(true);
await two.wait(700);
await two.click('.cover-play', 800);
await two.wait(1300);
await two.cut();
await priya.evaluate(t => (document.querySelector('video').currentTime = t), askAt - 1.3);
await priya.waitForTimeout(250);
await two.roll();
await priya.waitForSelector('.ask form');
await two.look('.ask-options', 1.35);
await two.wait(1000);
await two.click('.ask-option:has-text("Dark")', 800);
await priya.waitForSelector('.ask.closed');
await two.wait(900);
await two.look('.composer', 1.5);
await priya.waitForSelector('.ask.closed', { state: 'detached' });
await two.click('.composer input', 700);
await two.type('Dark, it stands out');
await two.click('.composer-name', 450);
await two.type('Priya Nair');
await two.click('[aria-label="Post comment"]', 450);
await priya.waitForSelector('.talk >> text=Dark, it stands out');
await two.look(null);
await two.wait(1500);
await two.cut();

await mira.goto(`${U}/v/${id}`);
await mira.waitForSelector('text=1 person has answered');
await mira.evaluate(() => scrollTo(0, document.querySelector('.answers').getBoundingClientRect().top + scrollY - 200));
await mira.waitForTimeout(900);
const three = await camera(mira, size);
await three.look('.answers', 1.25);
await three.roll(true);
await three.look('.answers', 1.5);
await three.wait(1300);
await three.click('.decide textarea', 800);
await three.type('Dark it is. Live on Friday.');
await three.click('text="Close the loop"', 600);
await mira.waitForSelector('.outcome');
await mira.waitForTimeout(150);
await three.look('.outcome', 1.4);
await three.wait(2600);
await three.cut();

// 3. The cut.
const film = await writer(draw, { ...size, fps: 30, codec: 'vp9', bitrate: 1_800_000 });
const { starts, length } = await develop([...one.shots, ...two.shots, ...three.shots], film, { ...size, fps: 30 });
writeFileSync(join(out, 'film.webm'), await film.end());
writeFileSync(join(out, 'film.jpg'), Buffer.from(one.shots[0].frames[0].jpg, 'base64'));
writeFileSync('components/landing/film.json', `{ "length": ${length}, "starts": [${starts.join(', ')}] }\n`);
console.log({ length, starts });
await b.close();
await draw.close();
rmSync(temp, { recursive: true });
