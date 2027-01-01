'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { clock } from '@/lib/call';
import { isReaction } from '@/lib/reactions';
import { PixelRing } from '../ring';
import { Composer } from './composer';
import { Face } from './face';
import { Icon } from './icon';
import { Question } from './question';
import { Timeline } from './timeline';
import type { Ask, Comment } from '@/lib/types';
import type { W } from './use-watch';

const SPEEDS = [1, 1.25, 1.5, 2, 0.75];
const BUBBLE_MS = 4500;
const RETRY_AFTER = [5000, 8000, 12000, 15000];

type Props = { w: W; canAnswer: boolean; registered?: boolean; cover?: boolean; overlay?: React.ReactNode };

/** The video, its timeline and one line to speak. Comments surface over the picture when playback reaches them. */
export function Player({ w, canAnswer, registered = true, cover = true, overlay }: Props) {
  const { data, video, q, id, refresh, gone } = w;
  const v = data.video;
  const length = Math.max(1, v.duration_ms as number);

  const box = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(!cover);
  const [speed, setSpeed] = useState(1);
  const [captions, setCaptions] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [closing, setClosing] = useState(false);
  const [opened, setOpened] = useState<Comment | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);

  const last = useRef(0);
  const postponed = useRef(new Set<string>());
  const resume = useRef(false);
  const answered = useMemo(() => new Set(data.answers.map(a => a.ask_id)), [data.answers]);
  const live = useRef({ data, answered });
  live.current = { data, answered };

  // A retry gets a new address, so the browser cannot keep waiting on a stuck request.
  const src = `/api/watch/${id}/media${q(`v=${encodeURIComponent(v.updated_at)}${tries ? `&r=${tries}` : ''}`)}`;
  const poster = v.has_poster ? `/api/watch/${id}/poster${q(`v=${encodeURIComponent(v.updated_at)}`)}` : undefined;

  const play = () => {
    setStarted(true);
    void video.current?.play().catch(() => {});
  };
  const toggle = () => {
    const x = video.current;
    if (!x || ask || closing) return;
    if (x.paused) play();
    else x.pause();
  };
  const seek = (ms: number) => {
    const x = video.current;
    if (!x) return;
    x.currentTime = Math.max(0, Math.min(ms, length - 50)) / 1000;
    last.current = x.currentTime * 1000;
    setNow(last.current);
    setStarted(true);
  };
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await box.current?.requestFullscreen();
    } catch {
      /* not allowed here */
    }
  };

  useRetry(
    src,
    tries,
    video,
    () => {
      resume.current ||= !!video.current && !video.current.paused;
      setTries(n => n + 1);
    },
    () => setFailed(true),
  );
  useProgress(w, length);

  // On every frame, so a question stops the video at the right moment.
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const x = video.current;
      if (!x) return;
      const t = x.currentTime * 1000;
      const from = last.current;
      if (x.paused && Math.abs(t - from) < 1) return;
      last.current = t;
      setNow(t);
      if (x.paused || x.seeking || !canAnswer || live.current.data.video.closed_at || t < from || t - from > 1500) return;
      const due = live.current.data.asks.find(a => {
        const at = Math.min(a.at_ms, length - 120);
        return !live.current.answered.has(a.id) && !postponed.current.has(a.id) && at >= from && at <= t + 20;
      });
      if (due) {
        x.pause();
        setAsk(due);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [length, canAnswer, video]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const x = video.current;
      if (!x || (e.target as HTMLElement).closest('input,textarea,select,button,a,dialog,[role=slider]')) return;
      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'ArrowRight') seek(x.currentTime * 1000 + 5000);
      else if (e.key === 'ArrowLeft') seek(x.currentTime * 1000 - 5000);
      else if (e.key === 'f') void fullscreen();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const roots = data.comments.filter(c => !c.parent_id);
  const speaking = opened ?? [...roots].reverse().find(c => playing && now >= c.at_ms && now < c.at_ms + BUBBLE_MS) ?? null;
  const line = captions ? v.transcript.find(l => now >= l.at && now <= l.end + 300) : null;
  const waiting = canAnswer && !v.closed_at ? data.asks.filter(a => !answered.has(a.id)).length : 0;
  const showCover = !started && !gone && !failed && !overlay;

  const closeQuestion = (how: 'later' | 'done') => {
    if (ask) postponed.current.add(ask.id); // never ask twice, even before the saved answer comes back
    setAsk(null);
    if (how === 'later') return play();
    setClosing(true);
    void refresh();
  };

  return (
    <div className="player" ref={box} data-playing={playing} style={{ '--ar': (v.width || 16) / (v.height || 9) } as React.CSSProperties}>
      <div className="screen">
        <video
          ref={video}
          src={src}
          poster={poster}
          playsInline
          preload="metadata"
          muted={muted}
          onClick={toggle}
          onPlay={() => {
            setPlaying(true);
            setStarted(true);
            setFailed(false);
            setOpened(null);
          }}
          onPause={() => setPlaying(false)}
          onError={() => {
            setFailed(true);
            void refresh();
          }}
          onLoadedMetadata={e => {
            e.currentTarget.playbackRate = speed;
            setFailed(false);
            if (resume.current) {
              resume.current = false;
              play();
            }
          }}
        />
        {showCover && (
          <button className="cover" onClick={play} data-play>
            <span className="cover-from">
              <Face name={data.sender} size={36} />
              {data.sender}
            </span>
            <span className="cover-title big" data-long={v.title.length > 34}>
              {v.title}
            </span>
            <span className="cover-play">
              <Icon name="play" size={34} />
            </span>
            <span className="cover-meta">
              {clock(length)}
              {waiting > 0 && <em>{waiting === 1 ? '1 question for you' : `${waiting} questions for you`}</em>}
            </span>
          </button>
        )}
        {speaking && !ask && (
          <div className="bubble" key={speaking.id} role="status" data-reaction={isReaction(speaking)}>
            <Face name={speaking.author} size={34} />
            <p>
              <b>{speaking.author}</b>
              {speaking.body}
            </p>
          </div>
        )}
        {line && (
          <p className="caption">
            <span>{line.text}</span>
          </p>
        )}
        {ask && !gone && <Question key={ask.id} ask={ask} w={w} ready={registered} onDone={closeQuestion} />}
        {closing && !gone && (
          <LoopClosed
            onEnd={() => {
              setClosing(false);
              play();
            }}
          />
        )}
        {(gone || failed) && (
          <div className="ask" role="alert">
            <div className="trouble">
              <h2 className="big">{gone ? 'This video has stopped' : 'The video did not load'}</h2>
              <p>{gone || 'Check your connection, then try again.'}</p>
              {!gone && (
                <button
                  className="ask-option"
                  onClick={() => {
                    setTries(n => n - (n % 4) + 4);
                    setFailed(false);
                  }}
                >
                  Try again
                </button>
              )}
            </div>
          </div>
        )}
        {overlay}
      </div>

      <Timeline
        w={w}
        now={now}
        length={length}
        answered={answered}
        onSeek={seek}
        onComment={c => {
          video.current?.pause();
          seek(c.at_ms);
          setOpened(c);
        }}
        onAsk={a => {
          video.current?.pause();
          seek(a.at_ms);
          if (canAnswer && !v.closed_at) setAsk(a);
        }}
      />

      <div className="deck">
        <button className="round solid" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
          <Icon name={playing ? 'pause' : 'play'} size={24} />
        </button>
        <span className="clock">
          {clock(now)} <i>/ {clock(length)}</i>
        </span>
        {data.can_comment ? <Composer w={w} now={now} /> : <span className="grow" />}
        <div className="deck-tools">
          <button
            onClick={() => {
              const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
              setSpeed(next);
              if (video.current) video.current.playbackRate = next;
            }}
            aria-label={`Speed ${speed}`}
          >
            {speed}×
          </button>
          {v.transcript.length > 0 && (
            <button data-on={captions} aria-pressed={captions} aria-label="Captions" onClick={() => setCaptions(!captions)}>
              CC
            </button>
          )}
          <button onClick={() => setMuted(!muted)} aria-pressed={muted} aria-label={muted ? 'Unmute' : 'Mute'}>
            <Icon name={muted ? 'quiet' : 'sound'} />
          </button>
          <button onClick={() => void fullscreen()} aria-label="Full screen">
            <Icon name="full" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** The moment after an answer: the ring closes, then the video carries on. */
function LoopClosed({ onEnd }: { onEnd: () => void }) {
  const [shut, setShut] = useState(false);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    const a = setTimeout(() => setShut(true), 60);
    const b = setTimeout(() => end.current(), 1700);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);
  return (
    <div className="ask world closed" role="status">
      <PixelRing done={shut} />
      <p className="big">Got it</p>
    </div>
  );
}

/** Now and then a request hangs without an error: ask again a few times, then say so. */
function useRetry(src: string, tries: number, video: W['video'], again: () => void, giveUp: () => void) {
  useEffect(() => {
    const round = tries % 4;
    const timer = setTimeout(() => {
      const x = video.current;
      if (!x || x.readyState > 0 || x.networkState !== HTMLMediaElement.NETWORK_LOADING) return;
      if (round < 3) again();
      else giveUp();
    }, RETRY_AFTER[round]);
    return () => clearTimeout(timer);
    // Only a new address starts a new wait. The callbacks change on every frame and must not reset the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);
}

/** Tells the sender which parts were really watched. */
function useProgress(w: W, length: number) {
  const {
    id,
    q,
    video,
    data: { owner },
  } = w;
  useEffect(() => {
    if (owner) return;
    const seen = Array(100).fill('0') as string[];
    let sent = '';
    const look = setInterval(() => {
      const x = video.current;
      if (x && !x.paused) seen[Math.min(99, Math.floor((x.currentTime * 100_000) / length))] = '1';
    }, 100);
    const send = () => {
      const watched = seen.join('');
      if (watched === sent || !watched.includes('1')) return;
      sent = watched;
      void fetch(`/api/watch/${id}/progress${q()}`, {
        method: 'POST',
        keepalive: true,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ watched }),
      }).catch(() => {
        sent = '';
      });
    };
    const timer = setInterval(send, 5000);
    addEventListener('pagehide', send);
    return () => {
      clearInterval(look);
      clearInterval(timer);
      removeEventListener('pagehide', send);
      send();
    };
  }, [id, q, owner, video, length]);
}
