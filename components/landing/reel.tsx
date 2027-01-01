'use client';
import { useEffect, useRef, useState } from 'react';
import { clock } from '@/lib/call';

export type Chapter = { title: string; text: string; from: number; to: number };
type ReelProps = { name: string; label: string; chapters?: Chapter[] };

/** A silent film from `public/`. It plays while it is on screen, and its chapters can be picked. */
export function Reel({ name, label, chapters = [] }: ReelProps) {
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
          src={`/${name}.webm`}
          poster={`/${name}.jpg`}
          width={1600}
          height={900}
          muted
          loop
          playsInline
          preload="none"
          aria-label={label}
          onTimeUpdate={e => setNow(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        <button onClick={toggle}>
          {playing ? 'Pause' : 'Play'} <span className="num">{clock(now * 1000)}</span>
        </button>
      </div>
      {chapters.length > 0 && (
        <ol>
          {chapters.map(c => (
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
      )}
    </div>
  );
}
