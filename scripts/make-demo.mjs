// Draws the example recording on the home page: someone looking over a lamp shop's page. After the question it has two endings, one behind
// the other: the dark button, then the light one. Usage: node scripts/make-demo.mjs [folder]
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { writer } from './film/writer.mjs';
import { play, shop as shopPage } from './film/shop.mjs';
const [out = 'public'] = process.argv.slice(2);
const FRAMES = 140,
  ASK = 82,
  FPS = 10;
const b = await chromium.launch();
const shop = await b.newPage({ viewport: { width: 1280, height: 720 } });
await shop.setContent(shopPage());
await shop.evaluate(() => document.fonts.ready);
const film = await writer(b, { width: 1280, height: 720, fps: FPS, codec: 'vp8', bitrate: 1_100_000 });
const add = async (i, picked) => {
  await play(shop, i, FRAMES, picked, i - ASK);
  const jpg = await shop.screenshot({ type: 'jpeg', quality: 92 });
  if (i === 0) writeFileSync(`${out}/demo.jpg`, jpg);
  await film.add(jpg);
};
for (let i = 0; i <= ASK; i++) await add(i);
for (const picked of ['Dark', 'Light']) for (let i = ASK + 1; i < FRAMES; i++) await add(i, picked);
writeFileSync(`${out}/demo.webm`, await film.end());
await b.close();
