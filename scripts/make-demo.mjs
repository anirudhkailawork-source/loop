// Draws the example recording on the home page in the colours of the set. Usage: node scripts/make-demo.mjs [folder] [main second card ink]
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const [out = 'public', main = '#6b4e9b', second = '#c4b1e6', card = '#ffffff', ink = '#1e2414'] = process.argv.slice(2);
const FRAMES = 140,
  FPS = 10;
const b = await chromium.launch();
const shop = await b.newPage({ viewport: { width: 1280, height: 720 } });
await shop.setContent(`<style>
  * { box-sizing: border-box } body { margin: 0; height: 720px; overflow: hidden; font: 500 20px Georgia, serif; color: ${ink}; background: color-mix(in srgb, ${second} 14%, ${card}) }
  nav { display: flex; justify-content: space-between; padding: 26px 48px; font-size: 22px }
  main { display: grid; grid-template-columns: 1.1fr .9fr; gap: 60px; padding: 20px 48px }
  .pic { height: 560px; border-radius: 14px; background: radial-gradient(circle at 50% 62%, ${ink} 0 17%, ${card} 17.5% 25%, color-mix(in srgb, ${second} 55%, ${card}) 26% 40%, ${second} 41%) }
  h1 { margin: 50px 0 20px; font-size: 68px; font-weight: 500; line-height: 1 }
  .buy { display: inline-block; margin-top: 30px; padding: 20px 46px; border-radius: 12px; font-size: 22px }
  svg { position: absolute; width: 26px }
</style><nav><b>Morrow Coffee</b><span>Shop &nbsp; Story &nbsp; Basket (1)</span></nav>
<main><div class="pic"></div><div><h1>Slow mornings, one bag.</h1><p>Washed Ethiopian, roasted on Monday. 250 g.</p><p style="font-size:34px">€14</p><span class="buy">Buy now</span></div></main>
<svg viewBox="0 0 24 24"><path d="M4 2l15 11-7 1-4 7z" fill="${ink}" stroke="${card}" stroke-width="1.5"/></svg>`);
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
  const track = new m.CanvasSource(canvas, { codec: 'vp8', bitrate: 900_000, keyFrameInterval: 2 });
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
    ([i, n, ink, second, card]) => {
      const t = i / n,
        e = 1 - (1 - Math.min(1, t * 1.8)) ** 2,
        light = t > 0.42 && i % 28 < 14,
        buy = document.querySelector('.buy'),
        hand = document.querySelector('svg');
      hand.style.left = `${300 + e * 560 + Math.sin(i / 8) * 12}px`;
      hand.style.top = `${560 - e * 70 + Math.cos(i / 10) * 10}px`;
      buy.style.background = light ? second : ink;
      buy.style.color = light ? ink : card;
    },
    [i, FRAMES, ink, second, card],
  );
  const jpg = await shop.screenshot({ type: 'jpeg', quality: 92 });
  if (i === 0) writeFileSync(`${out}/demo.jpg`, jpg);
  await film.evaluate(([j, i]) => window.add(j, i), [jpg.toString('base64'), i]);
}
writeFileSync(`${out}/demo.webm`, Buffer.from(await film.evaluate(() => window.end()), 'base64'));
await b.close();
