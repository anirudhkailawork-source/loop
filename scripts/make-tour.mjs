// Draws the animated tour on the home page. Usage: node scripts/make-tour.mjs [folder] [--camera square-clip.webm] [seconds...]
// Without a clip, the person in it is drawn. With seconds, it only takes stills at those moments.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { END, LENGTH, LINES, prepare, tour } from './film/tour.mjs';
import { writer } from './film/writer.mjs';
import { invite, serve } from './film/you.mjs';
const { values, positionals } = parseArgs({ allowPositionals: true, options: { camera: { type: 'string' } } });
const [out = 'public', ...stills] = positionals;
const size = { width: 1600, height: 900 },
  FPS = 30;
const b = await chromium.launch();
const page = await b.newPage({ viewport: size });
if (values.camera) await serve(page, tour, values.camera);
else await page.setContent(tour);
await prepare(page, LINES, END);
if (values.camera) await invite(page);
const take = async t => {
  await page.evaluate(async s => {
    await window.you?.(s);
    window.show(s);
  }, t);
  return page.screenshot({ type: 'jpeg', quality: 93 });
};
if (stills.length) for (const t of stills) writeFileSync(`${out}/tour-${t}.jpg`, await take(+t));
else {
  const film = await writer(b, { ...size, fps: FPS, codec: 'vp9', bitrate: 1_600_000 });
  for (let i = 0; i < LENGTH * FPS; i++) await film.add(await take(i / FPS));
  writeFileSync(`${out}/tour.webm`, await film.end());
  writeFileSync(`${out}/tour.jpg`, await take(12.4));
}
await b.close();
