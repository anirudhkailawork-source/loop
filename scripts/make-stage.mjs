// Draws public/stage.jpg, the scene behind the home page's example: a ring of light standing on a dark, wet floor. Usage: node scripts/make-stage.mjs
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const b = await chromium.launch();
const p = await b.newPage();
const jpg = await p.evaluate(() => {
  const W = 1920,
    H = 1200,
    FLOOR = 790;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(W, H);
  const CX = W / 2,
    CY = 470,
    R = 455;
  /** Light reaching a point of the wall: a thin white line, a violet halo, and a wide haze inside the ring. */
  const light = (x, y) => {
    const dx = x - CX,
      dy = y - CY,
      far = Math.hypot(dx, dy),
      off = Math.abs(far - R);
    const top = 0.55 + 0.45 * Math.cos(Math.atan2(dx, -dy) - 0.55); // brighter towards the upper right
    const line = Math.exp(-((off / 3.4) ** 2)) * (0.35 + 0.65 * top);
    const halo = (Math.exp(-off / 20) * 0.62 + Math.exp(-off / 95) * 0.5) * top;
    const haze = Math.exp(-((far / (R * 1.05)) ** 4)) * 0.2 + Math.exp(-far / 620) * 0.3;
    return [line, halo, haze];
  };
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 5;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const deep = y > FLOOR;
      const down = (y - FLOOR) / (H - FLOOR);
      let [line, halo, haze] = deep ? [0, 0, 0] : light(x, y);
      if (deep) {
        // a wet floor smears what it mirrors, more so the nearer it comes
        for (let s = -6; s <= 6; s++)
          light(x + s * (1.5 + down * 9), FLOOR - (y - FLOOR) * 1.25).forEach((n, k) =>
            k ? (k > 1 ? (haze += n / 13) : (halo += n / 13)) : (line += n / 13),
          );
        const keep = Math.max(0, 1 - down * 1.15) ** 1.6;
        line *= 0.9 * keep;
        halo *= 0.7 * keep;
        haze *= 0.5 * keep;
      }
      const edge = Math.exp(-(((y - FLOOR) / 2.5) ** 2)) * Math.exp(-(((x - CX) / 620) ** 2)) * 0.16;
      const grain = noise();
      const at = (y * W + x) * 4;
      image.data[at] = 15 + 128 * halo + 92 * haze + 250 * line + 150 * edge + grain;
      image.data[at + 1] = 9 + 84 * halo + 52 * haze + 244 * line + 110 * edge + grain;
      image.data[at + 2] = 30 + 205 * halo + 168 * haze + 250 * line + 230 * edge + grain;
      image.data[at + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.86).split(',')[1];
});
writeFileSync('public/stage.jpg', Buffer.from(jpg, 'base64'));
await b.close();
