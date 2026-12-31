'use client';
import { useState } from 'react';
import Link from 'next/link';
import { call } from '@/lib/call';
import { Logo, useAct } from './bits';
export function Gate({ line, children }: { line: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="gate world">
      <div className="side">
        <Logo href="/" />
        <p className="big">{line}</p>
      </div>
      <main>
        <div className="sheet">{children}</div>
      </main>
    </div>
  );
}
export function Account({ mode, next }: { mode: 'login' | 'signup'; next: string }) {
  const { busy, error, act } = useAct(),
    up = mode === 'signup',
    q = next === '/home' ? '' : `?next=${encodeURIComponent(next)}`;
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        void act(async () => {
          await call(`auth/${mode}`, 'POST', f);
          location.href = next;
        });
      }}
    >
      <h1>{up ? 'Create your account' : 'Welcome back'}</h1>
      {up && (
        <label className="f">
          Your name
          <input name="name" required maxLength={60} autoComplete="name" autoFocus />
        </label>
      )}
      <label className="f">
        Email
        <input name="email" type="email" required autoComplete="email" autoFocus={!up} />
      </label>
      <label className="f">
        Password
        <input name="password" type="password" required minLength={up ? 10 : 1} autoComplete={up ? 'new-password' : 'current-password'} />
        {up && <span className="small dim">At least 10 characters</span>}
      </label>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <button className="btn rec" disabled={busy}>
        {busy ? 'One moment…' : up ? 'Sign up' : 'Sign in'}
      </button>
      <p className="small dim">
        {up ? 'Already have an account?' : 'New to Loop?'}{' '}
        <Link href={`${up ? '/login' : '/signup'}${q}`}>{up ? 'Sign in' : 'Sign up'}</Link>
      </p>
      {up && (
        <p className="small dim">
          By signing up you agree to the <Link href="/terms">terms</Link>. Here is <Link href="/privacy">how we treat your data</Link>.
        </p>
      )}
    </form>
  );
}
export function Join({ token, name }: { token: string; name: string }) {
  const { busy, error, act } = useAct();
  return (
    <div className="box">
      <h1>Join {name}</h1>
      <p>You will see videos shared with this workspace. Your private videos stay private.</p>
      {error && <p className="err">{error}</p>}
      <button
        className="btn rec"
        disabled={busy}
        onClick={() =>
          act(async () => {
            const r = await call(`join/${token}`, 'POST', {});
            location.href = `/w/${r.id}`;
          })
        }
      >
        Join workspace
      </button>
    </div>
  );
}
