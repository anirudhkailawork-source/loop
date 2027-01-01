// Draws the animated tour on the home page. Everything in it is made up for the film. Usage: node scripts/make-tour.mjs [folder]
// With seconds after the folder, it only takes stills at those moments: node scripts/make-tour.mjs /tmp 4 12.5
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { END, LENGTH, LINES, prepare, tour } from './film/tour.mjs';
import { writer } from './film/writer.mjs';
const [out = 'public', ...stills] = process.argv.slice(2);
const size = { width: 1600, height: 900 },
  FPS = 30;
const b = await chromium.launch();
const page = await b.newPage({ viewport: size });
await page.setContent(tour);
await prepare(page, LINES, END);
const take = async t => {
  await page.evaluate(s => window.show(s), t);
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
