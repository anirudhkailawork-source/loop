// Puts a real person in the tour instead of the drawing. Their background is changed by the app's own code, lib/background.ts.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { BEHIND, YOU } from './tour.mjs';

/** Serves the page from an address of its own, because the person finder has files to load. */
export async function serve(page, html, clip) {
  const { outputFiles } = await build({ entryPoints: ['lib/background.ts'], bundle: true, format: 'esm', write: false });
  const files = {
    '/': ['text/html', html],
    '/background.js': ['text/javascript', outputFiles[0].text],
    '/clip.webm': ['video/webm', readFileSync(clip)],
    '/selfie.tflite': ['application/octet-stream', readFileSync('public/selfie.tflite')],
  };
  for (const [end, type] of [
    ['js', 'text/javascript'],
    ['wasm', 'application/wasm'],
  ])
    files[`/vision/vision_wasm_internal.${end}`] = [
      type,
      readFileSync(`node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.${end}`),
    ];
  await page.route('http://localhost:9/**', r => {
    const [contentType, body] = files[new URL(r.request().url()).pathname] ?? [];
    return body ? r.fulfill({ contentType, body }) : r.abort();
  });
  await page.goto('http://localhost:9/');
}

/** Adds `window.you(t)`, which draws the person as they are at second `t`. */
export const invite = page =>
  page.evaluate(
    async ([[from, to], behind]) => {
      const { Background } = await import('http://localhost:9/background.js');
      const clip = Object.assign(document.createElement('video'), { muted: true });
      clip.src = URL.createObjectURL(await (await fetch('/clip.webm')).blob()); // as a blob it can be searched
      await new Promise(done => (clip.onloadeddata = done));
      const canvas = Object.assign(document.createElement('canvas'), { width: clip.videoWidth, height: clip.videoHeight });
      document.getElementById('face').replaceChildren(canvas);
      const g = canvas.getContext('2d'),
        room = new Background();
      let shown = -1;
      window.you = async t => {
        if (t < from || t > to) return;
        const at = Math.floor((t - from) * 15) / 15 + 0.01;
        const look = behind.findLast(b => t >= b[0])[1];
        if (at === shown && look === room.look) return;
        shown = at;
        if (look !== room.look) await room.use(look);
        clip.currentTime = at;
        await new Promise(done => (clip.onseeked = done));
        for (let i = 0; i < 2; i++) {
          // Twice, because on a slow computer the app looks for the person in every second picture only.
          const src = await createImageBitmap(clip);
          const { src: done } = room.apply({ src, w: canvas.width, h: canvas.height }, canvas.width);
          g.drawImage(done, 0, 0, canvas.width, canvas.height);
        }
      };
    },
    [YOU, BEHIND],
  );
