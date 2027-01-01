'use client';
import { useCallback, useEffect, useState } from 'react';
import { ago, call } from '@/lib/call';
import { Logo, useAct } from './bits';
import { Gate } from './forms';
import { Outcome } from './watch/outcome';
import { Player } from './watch/player';
import { Talk } from './watch/talk';
import type { Watched } from '@/lib/types';
import { useWatch } from './watch/use-watch';
/** Either the key to the video, or what the visitor still has to give. */
type Opened = { video: string; key: string } | { need: 'password' | 'name' | 'wait'; ask_name?: boolean };

export function Shared({ token, embed }: { token: string; embed: boolean }) {
  const [s, set] = useState<{ k: string; data: Watched } | null>(null);
  const [need, setNeed] = useState('');
  const [askName, setAskName] = useState(false);
  const [error, setError] = useState('');
  const { busy, act, error: formError } = useAct();
  const open = useCallback(
    async (b: object) => {
      const r = await call<Opened>(`s/${token}/open`, 'POST', b);
      if ('need' in r) {
        setNeed(r.need);
        setAskName(!!r.ask_name);
        return;
      }
      const data = await call<Watched>(`watch/${r.video}?k=${r.key}`);
      set({ k: r.key, data });
      if (!embed) document.title = `${data.video.title} | Loop`;
    },
    [token, embed],
  );
  useEffect(() => {
    let on = true;
    const t = setTimeout(() => {
      if (on) open({}).catch(e => setError(e.message));
    }, 0);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [open]);
  useEffect(() => {
    if (need !== 'wait') return;
    const t = setInterval(() => {
      open({}).catch(e => {
        setError(e.message);
        setNeed('');
      });
    }, 6000);
    return () => clearInterval(t);
  }, [need, open]);
  if (s) return embed ? <Embedded k={s.k} data={s.data} /> : <Watching k={s.k} data={s.data} />;
  if (error)
    return (
      <Gate
        line={
          <>
            The end
            <br />
            of this
            <br />
            link
          </>
        }
      >
        <div className="box">
          <h1>You can’t watch this</h1>
          <p>{error}</p>
          <p className="dim">Ask the person who sent it for a new link.</p>
        </div>
      </Gate>
    );
  if (need === 'wait')
    return (
      <Gate
        line={
          <>
            Almost
            <br />
            there
          </>
        }
      >
        <div className="box">
          <h1>Still being recorded</h1>
          <p>This page opens the video by itself as soon as it is ready.</p>
        </div>
      </Gate>
    );
  if (!need)
    return (
      <div className="theatre" aria-busy="true">
        <p className="sr">Opening the video</p>
      </div>
    );
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const filled = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v));
    void act(() => open(filled));
  };
  return (
    <Gate
      line={
        need === 'password' ? (
          <>
            For your
            <br />
            eyes only
          </>
        ) : (
          <>
            Who’s
            <br />
            there?
          </>
        )
      }
    >
      <form onSubmit={submit}>
        <h1>{need === 'password' ? 'This video is locked' : 'Say who you are'}</h1>
        {need === 'password' && (
          <label className="f">
            Password
            <input name="password" type="password" required autoFocus />
          </label>
        )}
        {askName && (
          <label className="f">
            Your name
            <input name="name" required maxLength={60} autoFocus={need === 'name'} />
          </label>
        )}
        {askName && <p className="small dim">The sender will see your name and how much you watched.</p>}
        {formError && (
          <p className="err" role="alert">
            {formError}
          </p>
        )}
        <button className="btn rec" disabled={busy}>
          Watch
        </button>
      </form>
    </Gate>
  );
}

function Embedded({ k, data }: { k: string; data: Watched }) {
  return (
    <div className="theatre embed">
      <Player w={useWatch(data, k)} canAnswer />
    </div>
  );
}

function Watching({ k, data }: { k: string; data: Watched }) {
  const w = useWatch(data, k);
  const v = w.data.video;
  return (
    <div className="theatre">
      <header className="top between">
        <Logo href="/" />
        <div className="row">
          {w.data.can_download && (
            <a className="btn quiet" href={`/api/watch/${v.id}/download?k=${k}`}>
              Download
            </a>
          )}
          <a className="btn quiet" href="/record">
            Record your own
          </a>
        </div>
      </header>
      <main>
        <Player w={w} canAnswer />
        <div className="below">
          <section>
            <h1>{v.title}</h1>
            <p className="about">{v.description || `${w.data.sender} recorded this ${ago(v.created_at)}.`}</p>
            <Outcome v={v} />
            {w.data.can_comment && <Talk w={w} />}
          </section>
        </div>
      </main>
    </div>
  );
}
