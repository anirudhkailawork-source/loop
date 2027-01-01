// Draws the example recording on the home page: someone looking over a lamp shop's page. Usage: node scripts/make-demo.mjs [folder]
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { writer } from './film/writer.mjs';
import { play, shop as shopPage } from './film/shop.mjs';
const [out = 'public'] = process.argv.slice(2);
const FRAMES = 140,
  FPS = 10;
const b = await chromium.launch();
const shop = await b.newPage({ viewport: { width: 1280, height: 720 } });
await shop.setContent(shopPage());
await shop.evaluate(() => document.fonts.ready);
const film = await writer(b, { width: 1280, height: 720, fps: FPS, codec: 'vp8', bitrate: 1_100_000 });
for (let i = 0; i < FRAMES; i++) {
  await play(shop, i, FRAMES);
  const jpg = await shop.screenshot({ type: 'jpeg', quality: 92 });
  if (i === 0) writeFileSync(`${out}/demo.jpg`, jpg);
  await film.add(jpg);
}
writeFileSync(`${out}/demo.webm`, await film.end());
await b.close();
