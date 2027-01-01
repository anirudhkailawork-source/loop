// Turns pictures into a WebM file, inside the test browser, which brings the video encoder.
import { readFileSync } from 'node:fs';

/** `add(jpg, view)` adds one frame. `view` is the part of the picture to show, {x, y, s}, and the pointer on top, {px, py, press}. */
export async function writer(browser, { width, height, fps, codec, bitrate }) {
  const page = await browser.newPage();
  await page.route('http://localhost:9/**', r =>
    r.request().url().endsWith('.mjs')
      ? r.fulfill({ contentType: 'text/javascript', body: readFileSync('node_modules/mediabunny/dist/bundles/mediabunny.min.mjs') })
      : r.fulfill({ contentType: 'text/html', body: `<canvas width=${width} height=${height}></canvas>` }),
  );
  await page.goto('http://localhost:9/');
  await page.evaluate(
    async ({ fps, codec, bitrate }) => {
      const m = await import('http://localhost:9/m.mjs');
      const canvas = document.querySelector('canvas'),
        g = canvas.getContext('2d'),
        { width: W, height: H } = canvas;
      g.imageSmoothingQuality = 'high';
      const file = new m.Output({ format: new m.WebMOutputFormat(), target: new m.BufferTarget() });
      const track = new m.CanvasSource(canvas, { codec, bitrate, keyFrameInterval: 2 });
      file.addVideoTrack(track, { frameRate: fps });
      await file.start();
      let n = 0,
        im;
      const pointer = ({ px, py, press = 0 }) => {
        if (press) {
          g.beginPath();
          g.arc(px, py, 14 + 34 * press, 0, 7);
          g.fillStyle = `rgba(154, 107, 255, ${0.45 * (1 - press)})`;
          g.fill();
        }
        g.save();
        g.translate(px, py);
        g.scale(1.9, 1.9);
        g.shadowColor = '#0008';
        g.shadowBlur = 10;
        g.shadowOffsetY = 4;
        const arrow = new Path2D('M0 0 L0 17 L4.6 13 L7.7 20 L10.8 18.6 L7.8 11.9 L13.6 11.6 Z');
        g.fillStyle = '#17102b';
        g.fill(arrow);
        g.shadowColor = 'transparent';
        g.lineWidth = 1.3;
        g.strokeStyle = '#fff';
        g.stroke(arrow);
        g.restore();
      };
      window.add = async (jpg, view) => {
        if (jpg) {
          im = new Image();
          im.src = 'data:image/jpeg;base64,' + jpg;
          await im.decode();
        }
        const { x = 0, y = 0, s = 1, dark = 0 } = view ?? {};
        g.drawImage(im, x * im.width, y * im.height, im.width / s, im.height / s, 0, 0, W, H);
        if (view?.px !== undefined) pointer(view);
        if (dark) {
          g.fillStyle = `rgba(14, 9, 30, ${dark})`;
          g.fillRect(0, 0, W, H);
        }
        await track.add(n++ / fps, 1 / fps);
      };
      window.end = async () => {
        await file.finalize();
        return new Uint8Array(file.target.buffer).toBase64();
      };
    },
    { fps, codec, bitrate },
  );
  return {
    page,
    add: (jpg, view) => page.evaluate(([j, v]) => window.add(j, v), [jpg?.toString('base64'), view]),
    end: async () => Buffer.from(await page.evaluate(() => window.end()), 'base64'),
  };
}
