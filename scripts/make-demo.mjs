// Draws the example recording on the home page: someone looking over a lamp shop's page. Usage: node scripts/make-demo.mjs [folder]
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const [out = 'public'] = process.argv.slice(2);
const ink = '#17102b',
  paper = '#f6f2fc';
const FRAMES = 140,
  FPS = 10;
const b = await chromium.launch();
const shop = await b.newPage({ viewport: { width: 1280, height: 720 } });
await shop.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600&display=block"><style>
  * { box-sizing: border-box } body { margin: 0; height: 720px; overflow: hidden; font: 400 21px/1.45 'Hanken Grotesk', sans-serif; color: ${ink};
    background: radial-gradient(circle at 30% 42%, #fff6e6 0, #e9dcf8 24%, #c9b5ec 52%, #9d83d2 100%) }
  nav { position: absolute; inset: 30px 48px auto; display: flex; justify-content: space-between; font-size: 20px; font-weight: 500 }
  nav b { font-size: 24px; font-weight: 600; letter-spacing: -.04em }
  nav span span { margin-left: 34px }
  .shelf { position: absolute; inset: 590px 0 0; background: linear-gradient(180deg, #b9a2e2, #8f74c8) }
  .shelf::before { content: ''; position: absolute; left: 120px; top: 14px; width: 530px; height: 60px; border-radius: 50%; background: radial-gradient(closest-side, #fff3dccc, #fff3dc00) }
  .stem { position: absolute; left: 352px; top: 440px; width: 64px; height: 158px; background: linear-gradient(90deg, #3b2a63, #8a70c0 30%, #4a3478 62%, #2a1c4b) }
  .foot { position: absolute; left: 294px; top: 582px; width: 180px; height: 34px; border-radius: 50%/60%; background: linear-gradient(90deg, #3b2a63, #8a70c0 30%, #4a3478 62%, #2a1c4b); box-shadow: 0 16px 30px -6px #2a1c4b99 }
  .globe { position: absolute; left: 204px; top: 118px; width: 360px; height: 360px; border-radius: 50%; background: radial-gradient(circle at 46% 46%, #fff 0, #fffaf0 34%, #ffeccb 62%, #f6cfa6 84%, #dca6a8 100%); box-shadow: 0 0 60px 16px #fff2d8cc, 0 0 190px 70px #ffeccb88 }
  section { position: absolute; left: 740px; top: 158px; width: 470px }
  h1 { margin: 0 0 20px; font-size: 76px; font-weight: 500; line-height: .98; letter-spacing: -.055em }
  p { margin: 0; max-width: 20em }
  .price { margin-top: 22px; font-size: 32px; font-weight: 500; letter-spacing: -.03em }
  .buy { display: inline-block; margin-top: 28px; padding: 19px 44px; border-radius: 99px; font-size: 22px; font-weight: 600 }
  svg { position: absolute; width: 28px; filter: drop-shadow(0 3px 5px #17102b66) }
</style><div class="shelf"></div><div class="stem"></div><div class="foot"></div><div class="globe"></div>
<nav><b>Morrow</b><span><span>Lamps</span><span>Story</span><span>Basket (1)</span></span></nav>
<section><h1>Light for slow mornings</h1><p>A hand-blown glass globe that wakes up before you do.</p><p class="price">\u20ac140</p><span class="buy">Buy now</span></section>
<svg viewBox="0 0 24 24"><path d="M4 2l15 11-7 1-4 7z" fill="${ink}" stroke="#fff" stroke-width="1.5"/></svg>`);
await shop.evaluate(() => document.fonts.ready);
const film = await b.newPage();
await film.route('http://localhost:9/**', r =>
  r.request().url().endsWith('.mjs')
    ? r.fulfill({ contentType: 'text/javascript', body: readFileSync('node_modules/mediabunny/dist/bundles/mediabunny.min.mjs') })
    : r.fulfill({ contentType: 'text/html', body: '<canvas width=1280 height=720></canvas>' }),
);
await film.goto('http://localhost:9/');
await film.evaluate(async fps => {
  const m = await import('http://localhost:9/m.mjs');
  const canvas = document.querySelector('canvas');
  const file = new m.Output({ format: new m.WebMOutputFormat(), target: new m.BufferTarget() });
  const track = new m.CanvasSource(canvas, { codec: 'vp8', bitrate: 1_100_000, keyFrameInterval: 2 });
  file.addVideoTrack(track, { frameRate: fps });
  await file.start();
  window.add = async (jpg, i) => {
    const im = new Image();
    im.src = 'data:image/jpeg;base64,' + jpg;
    await im.decode();
    canvas.getContext('2d').drawImage(im, 0, 0);
    await track.add(i / fps, 1 / fps);
  };
  window.end = async () => {
    await file.finalize();
    return new Uint8Array(file.target.buffer).toBase64();
  };
}, FPS);
for (let i = 0; i < FRAMES; i++) {
  await shop.evaluate(
    ([i, n, ink, paper]) => {
      const t = i / n,
        e = 1 - (1 - Math.min(1, t * 1.8)) ** 2,
        light = t > 0.42 && i % 28 < 14,
        buy = document.querySelector('.buy'),
        hand = document.querySelector('svg');
      hand.style.left = `${300 + e * 560 + Math.sin(i / 8) * 12}px`;
      hand.style.top = `${560 - e * 70 + Math.cos(i / 10) * 10}px`;
      buy.style.background = light ? paper : ink;
      buy.style.color = light ? ink : paper;
    },
    [i, FRAMES, ink, paper],
  );
  const jpg = await shop.screenshot({ type: 'jpeg', quality: 92 });
  if (i === 0) writeFileSync(`${out}/demo.jpg`, jpg);
  await film.evaluate(([j, i]) => window.add(j, i), [jpg.toString('base64'), i]);
}
writeFileSync(`${out}/demo.webm`, Buffer.from(await film.evaluate(() => window.end()), 'base64'));
await b.close();
