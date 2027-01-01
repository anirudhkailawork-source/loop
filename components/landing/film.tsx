'use client';
import { useEffect, useRef, useState } from 'react';
import { clock } from '@/lib/call';
import film from './film.json';

const CHAPTERS = [
  { title: 'Hide what is private', text: 'Drag over it. The last five seconds are erased there too.' },
  { title: 'Get an answer', text: 'The video stops at your question. Viewers need no account.' },
  { title: 'Close the loop', text: 'Write what you decided. Everyone with the link sees it.' },
].map((c, i) => ({ ...c, from: film.starts[i], to: film.starts[i + 1] ?? film.length }));

/** The app itself, filmed in use by scripts/make-film.mjs. It plays while it is on screen, and each chapter can be picked. */
export function Film() {
  const video = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = video.current!;
    stopped.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) v.pause();
        else if (!stopped.current) void v.play().catch(() => {});
      },
      { threshold: 0.35 },
    );
    seen.observe(v);
    return () => seen.disconnect();
  }, []);

  const play = () => {
    stopped.current = false;
    void video.current!.play().catch(() => {});
  };
  const toggle = () => {
    if (!playing) return play();
    stopped.current = true;
    video.current!.pause();
  };

  return (
    <div className="film">
      <div className="film-screen">
        <video
          ref={video}
          src="/film.webm"
          poster="/film.jpg"
          width={1600}
          height={900}
          muted
          loop
          playsInline
          preload="none"
          aria-label="Loop in use: a private price is covered, a teammate answers a question inside the video, and the decision is written down"
          onTimeUpdate={e => setNow(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        <button onClick={toggle}>
          {playing ? 'Pause' : 'Play'} <span className="num">{clock(now * 1000)}</span>
        </button>
      </div>
      <ol>
        {CHAPTERS.map(c => (
          <li key={c.title}>
            <button
              aria-current={now >= c.from && now < c.to}
              onClick={() => {
                video.current!.currentTime = c.from + 0.05;
                play();
              }}
            >
              <i style={{ transform: `scaleX(${Math.min(1, Math.max(0, (now - c.from) / (c.to - c.from)))})` }} />
              <b>{c.title}</b>
              {c.text}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
