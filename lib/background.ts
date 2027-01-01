import type { ImageSegmenter } from '@mediapipe/tasks-vision';

export type Look = 'none' | 'blur' | 'violet' | 'paper' | 'night' | 'own';
type Picture = { src: CanvasImageSource; w: number; h: number };
const MASK = 256; // the size the model works in

const surface = (w: number, h: number, read = false) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: read })!;
};
const size = (g: CanvasRenderingContext2D, w: number, h: number) => {
  if (g.canvas.width !== w) g.canvas.width = w;
  if (g.canvas.height !== h) g.canvas.height = h;
};

/** Finds the person in each camera picture, here in the browser, and puts something else behind them. */
export class Background {
  look: Look = 'none';
  private finder: ImageSegmenter | null = null;
  private loading: Promise<ImageSegmenter> | null = null;
  private still: ImageBitmap | null = null;
  private wanted = 0;
  private last: CanvasImageSource | null = null;
  private time = 0;
  private cost = 0;
  private skipped = false;
  private small = surface(MASK, MASK, true);
  private mask = surface(MASK, MASK);
  private tiny = surface(64, 36);
  private person = surface(2, 2);
  private out = surface(2, 2);

  private load() {
    this.loading ??= (async () => {
      const { ImageSegmenter } = await import('@mediapipe/tasks-vision');
      return ImageSegmenter.createFromOptions(
        { wasmLoaderPath: '/vision/vision_wasm_internal.js', wasmBinaryPath: '/vision/vision_wasm_internal.wasm' },
        {
          baseOptions: { modelAssetPath: '/selfie.tflite', delegate: 'CPU' },
          runningMode: 'VIDEO',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        },
      );
    })();
    this.loading.catch(() => {
      this.loading = null; // so the next click tries again
    });
    return this.loading;
  }
  /** Changes what is behind you once everything for it is ready, so your room never shows in between. */
  async use(look: Look, own?: Blob) {
    const turn = ++this.wanted;
    let still: ImageBitmap | null = null;
    let finder = this.finder;
    if (look !== 'none') {
      finder = await this.load();
      if (look === 'own') {
        if (!own) throw new Error('Choose a picture first.');
        still = await createImageBitmap(own).catch(() => {
          throw new Error('That picture could not be opened. Try a JPG or PNG.');
        });
      } else if (look !== 'blur') still = await createImageBitmap(await drawn(look));
    }
    if (turn !== this.wanted) return still?.close(); // something else was chosen meanwhile
    this.finder = finder;
    this.still?.close();
    this.still = still;
    this.look = look;
    this.last = null;
  }
  /** `most` is the widest the picture needs to be: small in a corner, large when you fill the video. */
  apply(cam: Picture, most: number): Picture {
    if (this.look === 'none' || !this.finder) return cam;
    const { person, out, tiny, mask } = this;
    const k = Math.min(1, most / cam.w);
    const w = Math.round(cam.w * k);
    const h = Math.round(cam.h * k);
    const done = { src: out.canvas, w, h };
    if (cam.src === this.last && !(cam.src instanceof HTMLVideoElement)) return done;
    this.last = cam.src;
    for (const g of [person, out]) size(g, w, h);

    this.skipped = this.cost > 18 && !this.skipped; // a slow computer looks for you in every second picture
    if (!this.skipped) this.find(cam);

    person.globalCompositeOperation = 'copy';
    person.drawImage(cam.src, 0, 0, w, h);
    person.globalCompositeOperation = 'destination-in';
    person.drawImage(mask.canvas, 0, 0, w, h);

    if (this.still) {
      const s = this.still;
      const fill = Math.max(w / s.width, h / s.height);
      // Your own camera is shown mirrored, so the picture is turned here to come out the right way round.
      out.save();
      out.translate(w, 0);
      out.scale(-1, 1);
      out.drawImage(s, (w - s.width * fill) / 2, (h - s.height * fill) / 2, s.width * fill, s.height * fill);
      out.restore();
    } else {
      tiny.filter = 'blur(1px)';
      tiny.drawImage(cam.src, 0, 0, 64, 36); // so few dots that nothing in the room can be read
      out.imageSmoothingQuality = 'high';
      out.drawImage(tiny.canvas, 0, 0, w, h);
    }
    out.drawImage(person.canvas, 0, 0);
    return done;
  }
  /** Marks where the person is. */
  private find(cam: Picture) {
    const { small, mask } = this;
    const begun = performance.now();
    small.drawImage(cam.src, 0, 0, MASK, MASK);
    this.time = Math.max(this.time + 1, Math.round(performance.now()));
    this.finder!.segmentForVideo(small.canvas, this.time, found => {
      const sure = found.confidenceMasks?.[0]?.getAsFloat32Array();
      if (!sure) return;
      const px = mask.createImageData(MASK, MASK);
      for (let i = 0; i < sure.length; i++) px.data[i * 4 + 3] = Math.max(0, Math.min(1, (sure[i] - 0.35) / 0.4)) * 255; // a soft edge, without a halo of the room
      mask.putImageData(px, 0, 0);
    });
    this.cost = performance.now() - begun;
  }
  close() {
    this.wanted++;
    this.still?.close();
    this.still = null;
    this.look = 'none';
    void this.loading?.then(f => f.close()).catch(() => {});
    this.finder = this.loading = null;
  }
}

const COLOURS = {
  violet: ['#9a78ff', '#4b2aa8', '#150d2b'],
  paper: ['#fffaf0', '#eee4d2', '#cdbfa9'],
  night: ['#39415e', '#1b2036', '#0b0d18'],
};

/** A plain wall with light falling on it from one side. */
function drawn(look: keyof typeof COLOURS) {
  const g = surface(1280, 720);
  const light = g.createRadialGradient(880, 120, 0, 880, 120, 1150);
  COLOURS[look].forEach((c, i) => light.addColorStop(i / 2, c));
  g.fillStyle = light;
  g.fillRect(0, 0, 1280, 720);
  return new Promise<Blob>((done, no) => g.canvas.toBlob(b => (b ? done(b) : no(new Error('The background could not be drawn.')))));
}
