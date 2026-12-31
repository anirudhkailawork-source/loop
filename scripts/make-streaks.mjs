// Draws public/streaks.jpg, the violet light behind Loop's large moments: a soft glow, cut into bands that slipped sideways.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const b = await chromium.launch();
const p = await b.newPage();
const jpg = await p.evaluate(() => {
  const W = 1800,
    H = 1000;
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const make = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
  const light = make(),
    l = light.getContext('2d');
  l.fillStyle = '#2b1f45';
  l.fillRect(0, 0, W, H);
  for (const [x, y, r, c] of [
    [1240, 420, 640, '#8d74c0'],
    [1330, 380, 300, '#b9a5e0'],
    [420, 260, 520, '#4a3470'],
    [560, 900, 480, '#5b4387'],
    [1700, 900, 420, '#6b4e9b'],
  ]) {
    const g = l.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, c + '00');
    l.fillStyle = g;
    l.fillRect(0, 0, W, H);
  }
  const out = make(),
    o = out.getContext('2d');
  o.drawImage(light, 0, 0);
  for (let i = 0; i < 420; i++) {
    const h = 5 + random() ** 2 * 26,
      w = 90 + random() ** 2 * 620,
      x = random() * (W + 200) - 200,
      y = random() * H,
      slip = (random() - 0.5) * 620;
    o.globalAlpha = 0.25 + random() * 0.55;
    o.drawImage(light, Math.max(0, Math.min(W - w, x + slip)), Math.min(H - h, y), w, h, x, y, w, h);
  }
  return out.toDataURL('image/jpeg', 0.72).split(',')[1];
});
writeFileSync('public/streaks.jpg', Buffer.from(jpg, 'base64'));
await b.close();
