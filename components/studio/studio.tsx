'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { clock } from '@/lib/call';
import { Copy, Logo } from '../bits';
import { Menu } from '../menu';
import { Icon } from '../watch/icon';
import { AskSheet } from './ask-sheet';
import { Looks } from './looks';
import { Setup } from './setup';
import { Stage } from './stage';
import { useStudio, type Studio as S, type StudioProps } from './use-studio';

/** Recording happens on the same screen the video is later watched on. */
export function Studio(props: StudioProps) {
  const s = useStudio(props);
  const { again, request } = props;
  const [drawing, setDrawing] = useState(false);
  const [whole, setWhole] = useState(false);
  const [askAt, setAskAt] = useState<number | null>(null);
  const float = useFloating(s.phase === 'live');
  const live = s.phase === 'live';
  const picking = s.phase === 'ready' && s.choices.screen && s.choices.part && !s.rec?.cropped && !whole;

  return (
    <div className="theatre studio">
      <header className="top between">
        <Logo href={request ? '/' : '/home'} />
        {again && <p>New take. Every link you sent will play this one.</p>}
        {live && s.link && (
          <Copy text={s.link} className="btn quiet">
            Copy link
          </Copy>
        )}
      </header>
      <main>
        {s.phase === 'sent' ? (
          <Sent to={request!.from} />
        ) : s.phase === 'setup' ? (
          <Setup s={s} request={request} />
        ) : (
          <div className="player" style={{ '--ar': s.rec ? s.rec.canvas.width / s.rec.canvas.height : 16 / 9 } as React.CSSProperties}>
            <Stage s={s} drawing={drawing} picking={picking} onDrawn={() => setDrawing(false)} />
            {s.rec && s.rec.asks.length > 0 && (
              <p className="pinned">
                {s.rec.asks.map((a, i) => (
                  <span key={i}>
                    <b>{clock(a.at_ms)}</b> {a.prompt}
                  </span>
                ))}
              </p>
            )}
            <div className="deck">
              {askAt !== null && live && <AskSheet at={askAt} s={s} onClose={() => setAskAt(null)} />}
              {s.phase === 'ready' && (
                <>
                  <button className="round" onClick={s.actions.back} aria-label="Back">
                    <Icon name="back" />
                  </button>
                  {s.choices.screen && s.choices.part && !picking && (
                    <Tool
                      icon="crop"
                      onClick={() => {
                        s.actions.crop(null);
                        setWhole(false);
                      }}
                    >
                      Choose again
                    </Tool>
                  )}
                  {picking && (
                    <Tool icon="screen" onClick={() => setWhole(true)}>
                      Whole screen
                    </Tool>
                  )}
                  {s.rec?.hasCamera && !picking && (
                    <Tool icon="camera" onClick={s.actions.resize}>
                      Size
                    </Tool>
                  )}
                  {s.rec?.hasFace && !picking && <Behind s={s} named />}
                  <span className="grow" />
                  <button className="btn large rec" disabled={picking} onClick={() => void s.actions.record()} data-start>
                    <i className="dot" />
                    Start recording
                  </button>
                </>
              )}
              {live &&
                (float.window ? (
                  <p className="grow">Your controls are in the small window.</p>
                ) : (
                  <>
                    <Transport s={s} />
                    {!request && (
                      <button className="round" aria-label="Start over" title="Start over" onClick={() => void s.actions.startOver()}>
                        <Icon name="again" />
                      </button>
                    )}
                    <span className="grow" />
                    <div className="tools">
                      <Tool icon="cover" on={drawing} onClick={() => setDrawing(!drawing)}>
                        Cover
                      </Tool>
                      {!request && (
                        <Tool icon="ask" on={askAt !== null} onClick={() => setAskAt(askAt === null ? Math.round(s.rec!.elapsed) : null)}>
                          Ask
                        </Tool>
                      )}
                      {s.rec!.hasFace && <Behind s={s} />}
                      <Menu label="More" up>
                        <button onClick={s.actions.hideAll}>{s.rec!.coverAll ? 'Show my screen' : 'Hide everything'}</button>
                        {s.rec!.hasCamera && s.rec!.showCamera && <button onClick={s.actions.resize}>Change my size</button>}
                        {s.rec!.hasCamera && (
                          <button onClick={s.actions.camera}>{s.rec!.showCamera ? 'Hide my camera' : 'Show my camera'}</button>
                        )}
                        {!request && <button onClick={s.actions.chapter}>Mark step {s.rec!.chapters.length + 1}</button>}
                        {float.can && <button onClick={() => void float.open()}>Float the controls</button>}
                      </Menu>
                    </div>
                  </>
                ))}
            </div>
            {s.rec?.missing && s.phase !== 'saving' && (
              <p className="notice" role="status">
                Recording without your {s.rec.missing}. It was not found, or your browser blocked it.
              </p>
            )}
            {(s.error || s.net.error) && (
              <p className="notice" role="alert">
                {s.error || s.net.error}
              </p>
            )}
          </div>
        )}
      </main>
      {live &&
        float.window &&
        createPortal(
          <div className="deck">
            <Transport s={s} />
            <Tool icon={s.rec!.coverAll ? 'eye' : 'cover'} on={s.rec!.coverAll} onClick={s.actions.hideAll}>
              {s.rec!.coverAll ? 'Show' : 'Hide'}
            </Tool>
          </div>,
          float.window.document.body,
        )}
    </div>
  );
}

/** Changes what is behind you. */
function Behind({ s, named }: { s: S; named?: boolean }) {
  return (
    <Menu
      label="Background"
      up
      stay
      face={
        <>
          <Icon name="back-drop" />
          {named && <span>Background</span>}
        </>
      }
    >
      <Looks s={s} />
    </Menu>
  );
}

/** Stop, the clock, pause and microphone. */
function Transport({ s }: { s: S }) {
  const r = s.rec!;
  const paused = r.state === 'paused';
  const state = r.coverAll
    ? 'Everything is hidden'
    : s.net.offline
      ? 'Offline, saving here'
      : paused
        ? 'Paused'
        : s.net.pendingBytes > 2e6
          ? 'Uploading'
          : 'Saved so far';
  return (
    <>
      <button className="round solid stop" onClick={() => void s.actions.stop()} aria-label="Stop" data-stop>
        <Icon name="stop" size={24} />
      </button>
      <span className="clock" data-paused={paused}>
        {clock(r.elapsed)}
        <i>{state}</i>
      </span>
      <Tool icon={paused ? 'play' : 'pause'} on={paused} onClick={s.actions.pause}>
        {paused ? 'Resume' : 'Pause'}
      </Tool>
      {r.hasMic && (
        <Tool icon={r.micOn ? 'mic' : 'mute'} on={!r.micOn} level={r.micOn ? r.level : 0} onClick={s.actions.mute}>
          {r.micOn ? 'Mute' : 'Unmute'}
        </Tool>
      )}
    </>
  );
}

function Tool({
  icon,
  on,
  level,
  onClick,
  children,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  on?: boolean;
  level?: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" className="tool" aria-pressed={!!on} onClick={onClick} style={{ '--level': level ?? 0 } as React.CSSProperties}>
      <Icon name={icon} />
      <span>{children}</span>
    </button>
  );
}

function Sent({ to }: { to: string }) {
  return (
    <div className="player" style={{ '--ar': 16 / 9 } as React.CSSProperties}>
      <div className="screen world lobby">
        <h1 className="big">Sent</h1>
        <p>{to} has your video. You can close this page.</p>
      </div>
    </div>
  );
}

/** A small window that stays on top while you show something else. */
function useFloating(live: boolean) {
  const [win, setWin] = useState<Window | null>(null);
  useEffect(() => {
    if (!live) win?.close();
  }, [live, win]);
  const open = async () => {
    try {
      const w = await window.documentPictureInPicture!.requestWindow({ width: 460, height: 110 });
      for (const style of document.querySelectorAll('style,link[rel=stylesheet]')) w.document.head.append(style.cloneNode(true));
      w.document.documentElement.className = document.documentElement.className;
      w.document.body.className = 'floating theatre studio';
      w.addEventListener('pagehide', () => setWin(null));
      setWin(w);
    } catch {
      /* closed or refused: the controls stay on the page */
    }
  };
  return { window: win, open, can: typeof window !== 'undefined' && 'documentPictureInPicture' in window };
}
