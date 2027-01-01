import {
  CanvasSource,
  canEncodeAudio,
  getFirstEncodableVideoCodec,
  MediaStreamAudioTrackSource,
  Output,
  StreamTarget,
  WebMOutputFormat,
} from 'mediabunny';
import { Background, type Look } from './background';
import { sendPoster, Uploader, type Upload } from './uploader';
import type { Cover } from './edit';
import type { Line, Question } from './types';

export type Box = { id: number; x: number; y: number; w: number; h: number }; // 0..1 of the picture
export type Setup = { screen: boolean; camera: string | null; mic: string | null; sound: boolean; height: 720 | 1080; part?: boolean };
const INK = '#14161B';
const WHOLE = { x: 0, y: 0, w: 1, h: 1 };

/** Always holds the newest picture of a track. Reads frames directly where possible, because hidden tabs slow down video elements. */
class Frames {
  frame: VideoFrame | null = null;
  private video: HTMLVideoElement | null = null;
  private stopped = false;
  constructor(readonly track: MediaStreamTrack) {
    const P = window.MediaStreamTrackProcessor;
    if (P) {
      const rd = new P({ track, maxBufferSize: 2 }).readable.getReader();
      void (async () => {
        for (;;) {
          const { value, done } = await rd.read();
          if (done) return;
          if (this.stopped) {
            value.close();
            void rd.cancel();
            return;
          }
          this.frame?.close();
          this.frame = value;
        }
      })().catch(() => {});
    } else {
      this.video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: new MediaStream([track]) });
      void this.video.play().catch(() => {});
    }
  }
  get image(): { src: CanvasImageSource; w: number; h: number } | null {
    if (this.frame) return { src: this.frame, w: this.frame.displayWidth, h: this.frame.displayHeight };
    return this.video && this.video.videoWidth ? { src: this.video, w: this.video.videoWidth, h: this.video.videoHeight } : null;
  }
  stop() {
    this.stopped = true;
    this.frame?.close();
    this.frame = null;
    if (this.video) this.video.srcObject = null;
    this.track.stop();
  }
}
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

export class Recorder {
  readonly canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d', { alpha: false })!;
  private screen: Frames | null = null;
  private cam: Frames | null = null;
  private behind = new Background();
  private streams: MediaStream[] = [];
  private audio: AudioContext | null = null;
  private mic: GainNode | null = null;
  private meter: AnalyserNode | null = null;
  private mixed: MediaStreamTrack | null = null;
  private ticker: Worker | null = null;
  private out: Output | null = null;
  private pic: CanvasSource | null = null;
  private snd: MediaStreamAudioTrackSource | null = null;
  private uploader: Uploader | null = null;
  private up: Upload | null = null;
  private t0 = 0;
  private pausedAt = 0;
  private lost = 0;
  private lastT = -1;
  private busy = 0;
  private poster: Blob | null = null;
  private posterAsked = false;
  private failed: Error | null = null;
  state: 'setup' | 'live' | 'paused' | 'done' = 'setup';
  covers: Box[] = [];
  coverAll = false;
  bubble = { x: 0.88, y: 0.82, r: 0.13 };
  showCamera = true;
  /** The part of the screen that is recorded. */
  private area = WHOLE;
  micOn = true;
  readonly rewind: Cover[] = [];
  readonly asks: Question[] = [];
  readonly chapters: { at_ms: number; title: string }[] = [];
  /** Stretches with nobody speaking, so viewers can skip them. */
  readonly quiet: { at: number; end: number }[] = [];
  /** What you asked for but this computer did not give. The recording goes on without it. */
  missing: 'microphone' | 'camera' | 'camera and microphone' | '' = '';
  private hush = -1;
  private beat = 0;
  onChange: () => void = () => {};
  onEnded: () => void = () => {};
  onUpload: (s: { pendingBytes: number; offline: boolean; error?: string }) => void = () => {};
  private constructor(readonly setup: Setup) {}

  static async open(s: Setup) {
    const r = new Recorder(s);
    try {
      await r.connect();
      return r;
    } catch (e) {
      r.dispose();
      throw e;
    }
  }
  private async connect() {
    const s = this.setup;
    let shown: MediaStream | null = null;
    let own: MediaStream | null = null;
    if (s.screen) {
      shown = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 24, height: { max: s.part ? 1080 : s.height } }, // no larger than it is saved: shrinking every frame here would cost a slow laptop its speed. A part needs more, or it would be blurry
        audio: s.sound,
        systemAudio: 'include',
        surfaceSwitching: 'include',
        selfBrowserSurface: 'exclude',
      } as DisplayMediaStreamOptions);
      this.streams.push(shown);
      this.screen = new Frames(shown.getVideoTracks()[0]);
      shown.getVideoTracks()[0].addEventListener('ended', () => this.onEnded());
    }
    if (s.camera !== null || s.mic !== null) {
      own = await this.cameraAndMic();
      if (own) this.streams.push(own);
      if (own?.getVideoTracks()[0]) this.cam = new Frames(own.getVideoTracks()[0]);
    }
    if (!this.screen && !this.cam) throw new Error('Choose your screen, your camera, or both.');
    const voices = [shown?.getAudioTracks()[0], own?.getAudioTracks()[0]];
    if (voices.some(Boolean)) {
      this.audio = new AudioContext({ sampleRate: 48000 });
      await this.audio.resume();
      const dest = this.audio.createMediaStreamDestination();
      this.mixed = dest.stream.getAudioTracks()[0];
      voices.forEach((t, i) => {
        if (!t) return;
        const g = this.audio!.createGain();
        this.audio!.createMediaStreamSource(new MediaStream([t]))
          .connect(g)
          .connect(dest);
        if (i === 1) {
          this.mic = g;
          this.meter = this.audio!.createAnalyser();
          this.meter.fftSize = 512;
          g.connect(this.meter);
        }
      });
    }
    const main = (this.screen ?? this.cam)!;
    for (let i = 0; i < 100 && !main.image; i++) await new Promise(r => setTimeout(r, 50));
    if (!main.image) throw new Error('No picture arrived from your screen or camera.');
    this.fit();
    const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000/24)'], { type: 'text/javascript' })));
    w.onmessage = () => this.tick();
    this.ticker = w;
    this.draw();
  }
  /** Makes the picture as large as what is recorded, up to the chosen quality. */
  private fit() {
    const im = (this.screen ?? this.cam)!.image!;
    const w = im.w * this.area.w;
    const h = im.h * this.area.h;
    const k = Math.min(1, this.setup.height / h, 1920 / w);
    this.canvas.width = Math.max(2, even(w * k));
    this.canvas.height = Math.max(2, even(h * k));
  }
  get hasFace() {
    return !!this.cam;
  }
  get look() {
    return this.behind.look;
  }
  async setLook(look: Look, own?: Blob) {
    await this.behind.use(look, own);
    this.onChange();
  }
  /** The camera picture, with the chosen background. */
  private get face() {
    const im = this.cam?.image;
    return im ? this.behind.apply(im, this.screen ? 720 : 1280) : null;
  }
  get cropped() {
    return this.area !== WHOLE;
  }
  /** Records only this part of the screen, or all of it again. Only before the recording starts: a video cannot change its size. */
  crop(part: Omit<Box, 'id'> | null) {
    if (this.state !== 'setup' || !this.screen) return;
    this.area = part ?? WHOLE;
    this.fit();
    this.draw();
    this.onChange();
  }
  /** With a screen already chosen, a missing camera or microphone is no reason to start over. */
  private async cameraAndMic(): Promise<MediaStream | null> {
    const { camera, mic } = this.setup;
    const video = camera !== null && { deviceId: camera || undefined, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: 24 };
    const audio = mic !== null && { deviceId: mic || undefined, echoCancellation: true, noiseSuppression: true };
    const get = (c: MediaStreamConstraints) => navigator.mediaDevices.getUserMedia(c);
    try {
      return await get({ video, audio });
    } catch (e) {
      if (!this.screen) throw e;
      if (video && audio && (e as Error).name === 'NotFoundError') {
        const sound = await get({ audio }).catch(() => null);
        const picture = sound ? null : await get({ video }).catch(() => null);
        this.missing = sound ? 'camera' : picture ? 'microphone' : 'camera and microphone';
        return sound ?? picture;
      }
      this.missing = video && audio ? 'camera and microphone' : video ? 'camera' : 'microphone';
      return null;
    }
  }
  get level() {
    if (!this.meter || !this.micOn) return 0;
    const b = new Uint8Array(this.meter.fftSize);
    this.meter.getByteTimeDomainData(b);
    return Math.min(1, Math.sqrt(b.reduce((n, v) => n + ((v - 128) / 128) ** 2, 0) / b.length) * 4);
  }
  get hasMic() {
    return !!this.mic;
  }
  get hasCamera() {
    return !!this.cam && !!this.screen;
  }
  get elapsed() {
    return this.state === 'setup' ? 0 : (this.state === 'paused' ? this.pausedAt : performance.now()) - this.t0 - this.lost;
  }

  private draw() {
    const { ctx, canvas: c } = this;
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, c.width, c.height);
    if (this.coverAll) return;
    const main = this.screen ? this.screen.image : this.face;
    if (main) {
      const { area } = this;
      const from = { w: main.w * area.w, h: main.h * area.h };
      const k = Math.min(c.width / from.w, c.height / from.h);
      const w = from.w * k;
      const h = from.h * k;
      ctx.drawImage(main.src, main.w * area.x, main.h * area.y, from.w, from.h, (c.width - w) / 2, (c.height - h) / 2, w, h);
    }
    // Solid, never blurred: blurred text can sometimes be worked out again, a solid box cannot.
    for (const b of this.covers) {
      ctx.fillStyle = INK;
      ctx.fillRect(Math.floor(b.x * c.width), Math.floor(b.y * c.height), Math.ceil(b.w * c.width), Math.ceil(b.h * c.height));
    }
    const cam = this.screen && this.showCamera ? this.face : null;
    if (cam) {
      const r = this.bubble.r * c.height;
      const x = Math.min(c.width - r, Math.max(r, this.bubble.x * c.width));
      const y = Math.min(c.height - r, Math.max(r, this.bubble.y * c.height));
      const side = Math.min(cam.w, cam.h);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.clip();
      ctx.translate(x, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(cam.src, (cam.w - side) / 2, (cam.h - side) / 2, side, side, -r, y - r, r * 2, r * 2);
      ctx.restore();
      ctx.lineWidth = Math.max(2, r * 0.05);
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.stroke();
    }
  }
  private tick() {
    if (this.state === 'done') return;
    this.draw();
    if (this.state !== 'live' || !this.pic || this.failed || this.busy > 3) return;
    const t = this.elapsed / 1000;
    if (t <= this.lastT + 0.005) return;
    this.lastT = t;
    this.busy++;
    const pic = this.pic;
    pic
      .add(t, 1 / 24)
      .catch(e => pic === this.pic && this.fail(e))
      .finally(() => {
        this.busy--;
      });
    if (this.meter && ++this.beat % 6 === 0) {
      const now = Math.round(t * 1000);
      if (this.level < 0.02) {
        if (this.hush < 0) this.hush = now;
      } else this.endQuiet(now);
    }
    if (!this.posterAsked && t > 1) {
      this.posterAsked = true;
      this.canvas.toBlob(
        b => {
          this.poster = b;
        },
        'image/jpeg',
        0.8,
      );
    }
  }
  private endQuiet(now: number) {
    if (this.hush >= 0 && now - this.hush > 2000) this.quiet.push({ at: this.hush + 400, end: now - 400 });
    this.hush = -1;
  }
  private fail(e: unknown) {
    if (this.failed) return;
    this.failed = e instanceof Error ? e : new Error(String(e));
    this.onUpload({ pendingBytes: 0, offline: false, error: this.failed.message });
  }

  async start(up: Upload) {
    const { width, height } = this.canvas;
    const bitrate = height > 800 ? 2_600_000 : 1_700_000;
    const codec = await getFirstEncodableVideoCodec(['vp9', 'vp8'], { width, height, bitrate });
    if (!codec) throw new Error('This browser cannot record video. Please use a current Chrome, Edge or Firefox.');
    this.up = up;
    this.uploader = new Uploader(up, s => this.onUpload(s), 4000, true);
    this.out = new Output({
      format: new WebMOutputFormat({ minimumClusterDuration: 1 }),
      target: new StreamTarget(this.uploader.writable),
    });
    this.pic = new CanvasSource(this.canvas, {
      codec,
      bitrate,
      keyFrameInterval: 2,
      latencyMode: 'realtime',
      contentHint: this.screen ? 'text' : 'motion',
    });
    this.out.addVideoTrack(this.pic, { frameRate: 24 });
    if (this.mixed && (await canEncodeAudio('opus'))) {
      this.snd = new MediaStreamAudioTrackSource(this.mixed.clone() as MediaStreamAudioTrack, { codec: 'opus', bitrate: 96_000 }); // a copy, so a second take still has sound
      const snd = this.snd;
      snd.errorPromise.catch(e => snd === this.snd && this.fail(e));
      this.out.addAudioTrack(snd);
    }
    await this.out.start();
    this.t0 = performance.now();
    this.lost = 0;
    this.state = 'live';
    this.onChange();
  }
  /** Throws this take away. The screen, camera, microphone and covers stay ready for the next one. */
  async reset() {
    const { out } = this;
    this.state = 'setup';
    this.out = this.pic = this.snd = null;
    this.uploader?.drop();
    this.uploader = this.up = this.poster = this.failed = null;
    this.posterAsked = false;
    this.lastT = this.hush = -1;
    for (const notes of [this.rewind, this.asks, this.chapters, this.quiet]) notes.length = 0;
    this.onChange();
    await out?.cancel().catch(() => {});
  }
  pause() {
    if (this.state !== 'live') return;
    this.pausedAt = performance.now();
    this.state = 'paused';
    this.snd?.pause();
    this.onChange();
  }
  resume() {
    if (this.state !== 'paused') return;
    this.lost += performance.now() - this.pausedAt;
    this.state = 'live';
    this.snd?.resume();
    this.onChange();
  }
  setMic(on: boolean) {
    this.micOn = on;
    if (this.mic) this.mic.gain.value = on ? 1 : 0;
    this.onChange();
  }
  /** Covers an area from now on. With `back`, the last few seconds are erased too, before anyone can open the video. */
  addCover(b: Omit<Box, 'id'>, back = 0) {
    this.covers = [...this.covers, { ...b, id: Date.now() + Math.random() }];
    if (back && this.state !== 'setup') {
      const now = this.elapsed;
      this.rewind.push({ ...b, start: Math.max(0, now - back), end: now + 250 });
    }
    this.onChange();
  }
  setCoverAll(on: boolean, back = 0) {
    if (on && !this.coverAll && back && this.state !== 'setup') {
      const now = this.elapsed;
      this.rewind.push({ x: 0, y: 0, w: 1, h: 1, start: Math.max(0, now - back), end: now + 250 });
    }
    this.coverAll = on;
    this.onChange();
  }
  removeCover(id: number) {
    this.covers = this.covers.filter(c => c.id !== id);
    this.onChange();
  }

  /** Stops, and returns only when every byte is stored on the server. */
  async stop() {
    if (!this.out || !this.uploader || !this.up) throw new Error('Nothing was recorded');
    const duration = Math.max(1, Math.round(this.elapsed));
    this.endQuiet(duration);
    this.state = 'done';
    this.onChange();
    if (this.failed) {
      const e = this.failed;
      this.dispose();
      throw e;
    }
    const { width, height } = this.canvas;
    await this.out.finalize();
    this.release();
    const size = await this.uploader.finish();
    const poster = await sendPoster(this.up, this.poster);
    return { size, duration_ms: duration, width, height, poster, quiet: this.quiet.slice(0, 1000) };
  }
  private release() {
    this.ticker?.terminate();
    this.ticker = null;
    this.screen?.stop();
    this.cam?.stop();
    this.behind.close();
    this.streams.forEach(s => s.getTracks().forEach(t => t.stop()));
    void this.audio?.close().catch(() => {});
    this.audio = null;
    this.meter = null;
  }
  dispose() {
    this.state = 'done';
    if (this.out && (this.out.state === 'started' || this.out.state === 'pending')) void this.out.cancel().catch(() => {});
    this.release();
  }
}

/** Optional live transcript. The browser's own speech service does the listening, so this is off unless the person turns it on. */
export class Listener {
  lines: Line[] = [];
  private rec: SpeechService | null = null;
  private on = false;
  private begun = 0;
  static get available() {
    return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }
  constructor(
    private now: () => number,
    private active: () => boolean,
    private changed: () => void,
  ) {}
  start() {
    const S = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!S) return;
    this.on = true;
    const r = new S();
    r.continuous = true;
    r.interimResults = true;
    r.lang = navigator.language || 'en-US';
    let open = false;
    r.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const x = e.results[i];
        if (!open) {
          open = true;
          this.begun = this.now();
        }
        if (x.isFinal) {
          open = false;
          const text = x[0].transcript.trim();
          if (text && this.active())
            this.lines.push({ at: Math.max(0, Math.round(this.begun - 400)), end: Math.round(this.now()), text: text.slice(0, 600) });
          this.changed();
        }
      }
    };
    r.onend = () => {
      if (this.on)
        setTimeout(() => {
          try {
            if (this.on) r.start();
          } catch {
            /* already running */
          }
        }, 250);
    };
    r.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.on = false;
    };
    this.rec = r;
    r.start();
  }
  stop() {
    this.on = false;
    try {
      this.rec?.stop();
    } catch {
      /* not running */
    }
  }
}
