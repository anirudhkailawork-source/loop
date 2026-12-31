import { ALL_FORMATS, AudioSample, Conversion, Input, Output, StreamTarget, UrlSource, WebMOutputFormat } from 'mediabunny';
import { sendPoster, Uploader, type Upload } from './uploader';
import { call, finishUpload } from './call';
export type Cover = { x: number; y: number; w: number; h: number; start: number; end: number };
export type Edits = { trim?: { start: number; end: number }; covers?: Cover[]; mutes?: { start: number; end: number }[] };
/**
 * Makes a new video with the changes really applied, uploads it, and only then replaces the old one.
 * The server deletes the old pieces, so nobody can get back what was cut, covered or silenced.
 */
export async function rebuild(video: string, e: Edits, progress: (p: number) => void, extra: object = {}) {
  const up = await call<Upload>(`videos/${video}/edit`, 'POST', {});
  const input = new Input({ source: new UrlSource(new URL(`/api/watch/${video}/media`, location.href)), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error('This recording has no picture to work with.');
    const full = await input.computeDuration(),
      start = (e.trim?.start ?? 0) / 1000,
      end = Math.min(full, (e.trim?.end ?? full * 1000) / 1000);
    if (end - start < 0.3) throw new Error('Keep at least a moment of the video.');
    const uploader = new Uploader(up, undefined, 1e9),
      out = new Output({ format: new WebMOutputFormat(), target: new StreamTarget(uploader.writable) });
    const c = document.createElement('canvas'),
      ctx = c.getContext('2d', { alpha: false })!;
    let poster: Blob | null = null,
      grab: Promise<void> | null = null;
    const covers = (e.covers || []).map(k => ({ ...k, start: k.start / 1000 - start, end: k.end / 1000 - start })),
      mutes = (e.mutes || []).map(m => ({ start: m.start / 1000 - start, end: m.end / 1000 - start }));
    const work = await Conversion.init({
      input,
      output: out,
      trim: { start, end },
      showWarnings: false,
      video: {
        codec: 'vp8',
        bitrate: (await track.getDisplayHeight()) > 800 ? 2_800_000 : 1_900_000,
        keyFrameInterval: 2,
        forceTranscode: true,
        process: s => {
          c.width = s.displayWidth;
          c.height = s.displayHeight;
          s.draw(ctx, 0, 0);
          ctx.fillStyle = '#14161B';
          const a = s.timestamp,
            b = a + (s.duration || 0.05);
          for (const k of covers)
            if (a < k.end && b > k.start)
              ctx.fillRect(Math.floor(k.x * c.width), Math.floor(k.y * c.height), Math.ceil(k.w * c.width), Math.ceil(k.h * c.height));
          if (!grab && a >= Math.min(1, (end - start) / 2))
            grab = new Promise(r =>
              c.toBlob(
                x => {
                  poster = x;
                  r();
                },
                'image/jpeg',
                0.8,
              ),
            );
          return c;
        },
      },
      audio: {
        codec: 'opus',
        bitrate: 96_000,
        forceTranscode: true,
        process: s => {
          const a = s.timestamp,
            b = a + s.duration;
          if (!mutes.some(m => a < m.end && b > m.start)) return s;
          return new AudioSample({
            data: new Float32Array(s.numberOfFrames * s.numberOfChannels),
            format: 'f32',
            numberOfChannels: s.numberOfChannels,
            sampleRate: s.sampleRate,
            timestamp: a,
          });
        },
      },
    });
    if (!work.isValid) throw new Error('This browser cannot edit the video. Please use a current Chrome or Edge.');
    work.onProgress = p => progress(p * 0.95);
    await work.execute();
    await grab;
    const size = await uploader.finish(),
      has = await sendPoster(up, poster);
    await finishUpload(up, {
      size,
      duration_ms: Math.round((end - start) * 1000),
      width: c.width,
      height: c.height,
      poster: has,
      ...(e.trim ? { trim: { start: Math.round(e.trim.start), end: Math.round(e.trim.end) } } : {}),
      ...(e.mutes?.length ? { mutes: e.mutes.map(m => ({ start: Math.round(m.start), end: Math.round(m.end) })) } : {}),
      ...extra,
    });
    progress(1);
  } finally {
    input.dispose();
  }
}
