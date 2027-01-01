import type { StreamTargetChunk } from 'mediabunny';
import { backup } from './backup';
export type Upload = { asset: string; key: string };
/** Long enough for a slow line, short enough that a stuck request is noticed. Every new try gets more time. */
const patience = (bytes: number, attempt: number) => AbortSignal.timeout((8000 + bytes / 100) * (attempt + 1));
const sleep = (n: number) => new Promise(r => setTimeout(r, n));
/**
 * Sends a video in small pieces while it is still being made.
 * The WebM writer only goes back to change the first bytes of the file (length, index position), so piece 0 is kept in
 * memory and sent again at the end. Every other piece is final once sent: that is what makes a crash survivable.
 */
export class Uploader {
  private waiting: Uint8Array[] = [];
  private waitingBytes = 0;
  private first: Uint8Array | null = null;
  private firstDirty = false;
  private sent = 0;
  private index = 0;
  private lastCut = performance.now();
  private queue: Promise<void> = Promise.resolve();
  private error: Error | null = null;
  private ending = false;
  pending = 0;
  constructor(
    private up: Upload,
    private onState?: (s: { pendingBytes: number; offline: boolean; error?: string }) => void,
    private every = 4000,
    private keep = false,
  ) {}
  get size() {
    return this.sent + this.waitingBytes;
  }
  readonly writable = new WritableStream<StreamTargetChunk>({ write: c => this.write(c) });

  private write({ data, position }: StreamTargetChunk) {
    if (this.error) throw this.error;
    let d = data.slice();
    let at = position;
    if (at < this.sent) {
      // a change to bytes already sent
      const n = Math.min(d.length, this.sent - at);
      if (!this.first || at + n > this.first.length) throw new Error('The recorder changed a finished piece');
      this.first.set(d.subarray(0, n), at);
      this.firstDirty = true;
      d = d.subarray(n);
      at += n;
      if (!d.length) return;
    }
    if (at < this.size) {
      // a change to bytes still waiting here
      const all = this.join();
      const o = at - this.sent;
      const n = Math.min(d.length, all.length - o);
      all.set(d.subarray(0, n), o);
      this.waiting = [all];
      d = d.subarray(n);
      if (!d.length) return;
    } else if (at > this.size) throw new Error('Gap in the recording');
    this.waiting.push(d);
    this.waitingBytes += d.length;
    if (this.waitingBytes >= 1_500_000 || (this.waitingBytes > 4096 && performance.now() - this.lastCut > this.every)) this.cut();
  }
  private join() {
    const a = new Uint8Array(this.waitingBytes);
    let o = 0;
    for (const w of this.waiting) {
      a.set(w, o);
      o += w.length;
    }
    return a;
  }
  private cut() {
    const all = this.join();
    this.waiting = [];
    this.waitingBytes = 0;
    this.lastCut = performance.now();
    for (let o = 0; o < all.length; o += 3_500_000) {
      const p = all.slice(o, o + 3_500_000);
      if (this.index === 0) this.first = p;
      this.sent += p.length;
      this.send(this.index++, p);
    }
  }
  private send(i: number, p: Uint8Array) {
    this.pending += p.length;
    this.report(false);
    const saved = this.keep ? backup.put(this.up.asset, i, p) : null;
    this.queue = this.queue.then(async () => {
      await saved;
      for (let n = 0; !this.error; n++) {
        let status = 0;
        let msg = '';
        try {
          const r = await fetch(`/api/assets/${this.up.asset}/parts/${i}?k=${this.up.key}`, {
            method: 'PUT',
            body: p.slice() as BodyInit,
            signal: patience(p.length, n),
          });
          status = r.status;
          const reply = await r.json().catch(() => ({})); // read it, or the browser keeps the connection busy
          if (r.ok) {
            if (this.keep) void backup.drop(this.up.asset, i);
            this.pending -= p.length;
            this.report(false);
            return;
          }
          msg = reply.error || '';
        } catch {
          /* offline: keep it and try again */
        }
        if ((status >= 400 && status < 500 && status !== 429 && status !== 408) || status === 507)
          this.error = new Error(msg || 'The upload was refused');
        else if (this.ending && n > 20) this.error = new Error('The upload could not finish. Check your connection.');
        else {
          this.report(true);
          await sleep(Math.min(8000, 400 * 2 ** n));
        }
      }
      this.report(false);
    });
  }
  private report(offline: boolean) {
    this.onState?.({ pendingBytes: this.pending, offline, error: this.error?.message });
  }
  /** Gives up on purpose: nothing more is sent and nobody is told. */
  drop() {
    this.onState = undefined;
    this.error = new Error('Thrown away');
  }
  /** Waits until every byte is safely stored. */
  async finish() {
    this.ending = true;
    if (this.waitingBytes) this.cut();
    if (this.firstDirty && this.first) this.send(0, this.first);
    await this.queue;
    if (this.error) throw this.error;
    return this.sent;
  }
}
/** The still picture in the library is nice to have: it may never hold up a recording. */
export async function sendPoster(up: Upload, poster: Blob | null) {
  if (!poster) return false;
  try {
    const r = await fetch(`/api/assets/${up.asset}/poster?k=${up.key}`, { method: 'PUT', body: poster, signal: patience(poster.size, 0) });
    await r.arrayBuffer();
    return r.ok;
  } catch {
    return false;
  }
}
