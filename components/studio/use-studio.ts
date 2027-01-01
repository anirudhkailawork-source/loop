'use client';
import { useEffect, useRef, useState } from 'react';
import { backup } from '@/lib/backup';
import { call, finishUpload } from '@/lib/call';
import type { Look } from '@/lib/background';
import type { Box, Listener, Recorder } from '@/lib/recorder';
import type { Question } from '@/lib/types';
import type { Upload } from '@/lib/uploader';
import { USES } from '@/lib/uses';

export type Phase = 'setup' | 'ready' | 'count' | 'live' | 'saving' | 'sent';
export type Request = { token: string; title: string; message: string; from: string };
export type StudioProps = { workspace?: string; use?: string; again?: { id: string; title: string } | null; request?: Request };
export type Choices = {
  screen: boolean;
  /** Only a part of the screen. */
  part: boolean;
  camera: boolean;
  mic: boolean;
  sound: boolean;
  hd: boolean;
  transcript: boolean;
  cameraId: string;
  micId: string;
};

/** Where a recording goes. Only your own new videos come with a link. */
type NewUpload = Upload & { video: string; link?: string };

/** How far back a cover reaches: what was visible just before you noticed is erased too. */
const REACH_BACK = 5000;

const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
const readable = (e: unknown): string => {
  if (!(e instanceof Error)) return 'Something went wrong.';
  if (e.name === 'NotAllowedError') return 'Your browser did not get permission. Start again and allow it when asked.';
  if (e.name === 'NotFoundError') return 'No camera or microphone was found. Turn off the one you do not have.';
  return e.message || 'Something went wrong.';
};
const nameless = () =>
  `Recording, ${new Date().toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`;

/** Everything a recording goes through: choosing, counting down, recording, saving. The screens only draw it. */
export function useStudio({ workspace, again, request, use }: StudioProps) {
  const start = USES.find(x => x.id === use);
  const [phase, setPhase] = useState<Phase>('setup');
  const [choices, setChoices] = useState<Choices>({
    screen: true,
    part: false,
    camera: false,
    mic: true,
    sound: false,
    hd: false,
    transcript: false,
    cameraId: '',
    micId: '',
  });
  const [can, setCan] = useState({ screen: true, transcript: false });
  const [title, setTitle] = useState(again?.title ?? start?.title ?? '');
  const [guest, setGuest] = useState('');
  const [error, setError] = useState('');
  const [count, setCount] = useState(3);
  const [opening, setOpening] = useState(false);
  const [saving, setSaving] = useState('');
  const [link, setLink] = useState('');
  const [net, setNet] = useState({ pendingBytes: 0, offline: false, error: undefined as string | undefined });
  const [, redraw] = useState(0);

  const rec = useRef<Recorder | null>(null);
  const listener = useRef<Listener | null>(null);
  const upload = useRef<(Upload & { video: string; title: string }) | null>(null);
  const now = useRef<Phase>(phase);
  const go = (p: Phase) => {
    now.current = p;
    setPhase(p);
  };
  const changed = () => redraw(n => n + 1);

  useEffect(() => {
    const screen = 'getDisplayMedia' in (navigator.mediaDevices ?? {});
    if (!screen) setChoices(c => ({ ...c, screen: false, camera: true }));
    setCan({ screen, transcript: false });
    void import('@/lib/recorder').then(m => setCan({ screen, transcript: m.Listener.available && !request }));
    return () => {
      rec.current?.dispose();
      listener.current?.stop();
    };
  }, [request]);

  // The clock and the microphone level.
  useEffect(() => {
    const timer = setInterval(() => {
      if (rec.current) changed();
    }, 200);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (now.current === 'live' || now.current === 'saving') e.preventDefault();
    };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, []);

  const notes = () => ({ chapters: rec.current!.chapters, asks: rec.current!.asks, transcript: listener.current?.lines ?? [] });

  /** Keeps what is needed to recover this recording if the page closes. */
  const remember = () => {
    const u = upload.current;
    if (!u || !rec.current || again || request) return;
    void backup.meta({ asset: u.asset, key: u.key, video: u.video, title: u.title, at: Date.now(), extra: notes() });
  };

  const newUpload = async (name: string): Promise<NewUpload> => {
    if (again) return { ...(await call<Upload>(`videos/${again.id}/edit`, 'POST', {})), video: again.id };
    if (request) return call<NewUpload>(`r/${request.token}/videos`, 'POST', { name: guest.trim() });
    return call<NewUpload>('videos', 'POST', { workspace, title: name });
  };

  const record = async () => {
    const r = rec.current;
    if (!r) return;
    setError('');
    go('count');
    for (let n = 3; n > 0; n--) {
      setCount(n);
      await wait(800);
    }
    if (rec.current !== r || now.current !== 'count') return; // sharing was stopped during the countdown
    try {
      const name = title.trim() || nameless();
      const u = await newUpload(name);
      upload.current = { ...u, title: name };
      if (u.link) setLink(`${location.origin}/s/${u.link}`);
      await r.start(u);
      go('live');
      if (choices.transcript && choices.mic) {
        const { Listener } = await import('@/lib/recorder');
        listener.current = new Listener(
          () => r.elapsed,
          () => r.state === 'live' && r.micOn,
          remember,
        );
        listener.current.start();
      }
      remember();
    } catch (e) {
      setError(readable(e));
      go('ready');
    }
  };

  /** Asks the browser for the picture and sound. A whole screen starts counting down by itself. A part, or you in the picture, is arranged first. */
  const open = async () => {
    if (opening) return;
    setError('');
    setOpening(true);
    try {
      const { Recorder } = await import('@/lib/recorder');
      rec.current?.dispose();
      const r = await Recorder.open({
        screen: choices.screen,
        camera: choices.camera ? choices.cameraId : null,
        mic: choices.mic ? choices.micId : null,
        sound: choices.sound && choices.screen,
        height: choices.hd ? 1080 : 720,
        part: choices.part,
      });
      r.onChange = changed;
      r.onUpload = s => setNet({ ...s, error: s.error });
      r.onEnded = () => {
        if (now.current === 'live') void stop();
        else back();
      };
      rec.current = r;
      if (choices.screen && !choices.part && !r.hasCamera) await record();
      else go('ready');
    } catch (e) {
      setError(readable(e));
    } finally {
      setOpening(false);
    }
  };

  const back = () => {
    rec.current?.dispose();
    rec.current = null;
    go('setup');
  };

  /** Throws this take away and counts down again, with the same screen, camera and microphone. */
  const startOver = async () => {
    const r = rec.current;
    const u = upload.current;
    if (!r || !u || now.current !== 'live') return;
    r.pause();
    if (!confirm('Throw this take away and start again?')) return r.resume();
    listener.current?.stop();
    listener.current = null;
    upload.current = null;
    setLink('');
    setNet({ pendingBytes: 0, offline: false, error: undefined });
    go('count');
    await r.reset();
    void backup.clear(u.asset);
    if (!again) void call(`videos/${u.video}`, 'DELETE').catch(() => {}); // if this fails, it waits in the library as an unfinished recording
    await record();
  };

  const stop = async () => {
    const r = rec.current;
    const u = upload.current;
    if (!r || !u || now.current !== 'live') return;
    go('saving');
    setSaving('Sending the last pieces');
    listener.current?.stop();
    try {
      if (listener.current) await wait(700); // the last words are still being written down
      const info = await r.stop();
      const extra = notes();
      const covers = r.rewind;
      const erasing = (p: number) => setSaving(`Erasing what you covered, ${Math.round(p * 100)}%`);
      const rebuild = covers.length ? (await import('@/lib/edit')).rebuild : null;
      if (rebuild && !again && !request) await rebuild(u.video, { covers }, erasing, { ...extra, quiet: info.quiet });
      else await finishUpload(u, { ...info, ...extra, fresh: !!again });
      if (rebuild && again) await rebuild(u.video, { covers }, erasing);
      await backup.clear(u.asset);
      if (request) go('sent');
      else location.href = `/v/${u.video}?new=1`;
    } catch (e) {
      setError(`${readable(e)} What you recorded is safe: open your library and choose “Recover video”.`);
      go('setup');
    }
  };

  const reach = request ? 0 : REACH_BACK;
  const actions = {
    open,
    record,
    back,
    stop,
    startOver,
    pause: () => {
      const r = rec.current;
      if (r) {
        if (r.state === 'paused') r.resume();
        else r.pause();
      }
    },
    mute: () => rec.current?.setMic(!rec.current.micOn),
    hideAll: () => rec.current?.setCoverAll(!rec.current.coverAll, reach),
    cover: (b: Omit<Box, 'id'>) => rec.current?.addCover(b, reach),
    uncover: (id: number) => rec.current?.removeCover(id),
    crop: (part: Omit<Box, 'id'> | null) => rec.current?.crop(part),
    look: async (look: Look, own?: Blob) => {
      setError('');
      try {
        await rec.current?.setLook(look, own);
      } catch (e) {
        setError(e instanceof Error && e.message.endsWith('.') ? e.message : 'The background could not be changed. Try again.');
      }
    },
    /** Small, medium, large, and small again. */
    resize: () => {
      const r = rec.current;
      if (r) {
        const sizes = [0.13, 0.2, 0.28];
        r.bubble.r = sizes[(sizes.indexOf(r.bubble.r) + 1) % sizes.length];
        changed();
      }
    },
    camera: () => {
      if (rec.current) {
        rec.current.showCamera = !rec.current.showCamera;
        changed();
      }
    },
    chapter: () => {
      const r = rec.current;
      if (r) {
        r.chapters.push({ at_ms: Math.round(r.elapsed), title: `Step ${r.chapters.length + 1}` });
        remember();
        changed();
      }
    },
    ask: (a: Question) => {
      rec.current?.asks.push(a);
      remember();
      changed();
    },
  };

  return {
    phase,
    choices,
    setChoices,
    can,
    title,
    setTitle,
    guest,
    setGuest,
    error,
    count,
    opening,
    saving,
    link,
    net,
    rec: rec.current,
    ready: start?.asks ?? [],
    actions,
  };
}
export type Studio = ReturnType<typeof useStudio>;
