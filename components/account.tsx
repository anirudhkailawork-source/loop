'use client';
import { useState } from 'react';
import Link from 'next/link';
import { call } from '@/lib/call';
import { Logo, useAct } from './bits';

/** One card of the page: its own fields, its own button, its own answer. */
function Card(p: {
  title: string;
  note: string;
  button: string;
  done?: string;
  danger?: boolean;
  send: (f: Record<string, FormDataEntryValue>) => Promise<unknown>;
  children: React.ReactNode;
}) {
  const { busy, error, act } = useAct();
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="card"
      onChange={() => setSaved(false)}
      onSubmit={e => {
        e.preventDefault();
        const form = e.currentTarget;
        setSaved(false);
        void act(async () => {
          await p.send(Object.fromEntries(new FormData(form)));
          form.querySelectorAll<HTMLInputElement>('[type=password]').forEach(i => (i.value = ''));
          setSaved(true);
        });
      }}
    >
      <div>
        <h2>{p.title}</h2>
        <p className="dim">{p.note}</p>
      </div>
      <div className="stack">
        {p.children}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <div className="row">
          <button className={p.danger ? 'btn danger' : 'btn ink'} disabled={busy}>
            {busy ? 'One moment…' : p.button}
          </button>
          {saved && p.done && (
            <span className="small dim" role="status">
              {p.done}
            </span>
          )}
        </div>
      </div>
    </form>
  );
}

const Password = ({ name, label, fresh }: { name: string; label: string; fresh?: boolean }) => (
  <label className="f">
    {label}
    <input name={name} type="password" required minLength={fresh ? 10 : 1} autoComplete={fresh ? 'new-password' : 'current-password'} />
    {fresh && <span className="small dim">At least 10 characters</span>}
  </label>
);

export function AccountSettings({ name, email }: { name: string; email: string }) {
  return (
    <div className="theatre settings">
      <header className="top between">
        <Logo />
        <Link className="btn" href="/home">
          Back to your videos
        </Link>
      </header>
      <main>
        <h1>Account settings</h1>
        <Card title="You" note={`Signed in as ${email}.`} button="Save" done="Saved" send={f => call('account', 'PATCH', f)}>
          <label className="f">
            Your name
            <input name="name" required maxLength={60} defaultValue={name} autoComplete="name" />
          </label>
        </Card>
        <Card
          title="Password"
          note="Changing it signs you out everywhere else."
          button="Change password"
          done="Password changed"
          send={f => call('auth/password', 'POST', f)}
        >
          <Password name="current" label="Current password" />
          <Password name="next" label="New password" fresh />
        </Card>
        <Card
          title="Delete account"
          note="Your videos, their links and every answer to them are erased. This cannot be undone."
          button="Delete my account"
          danger
          send={async f => {
            if (!confirm('Delete your account and all your videos for good?')) return;
            await call('account', 'DELETE', f);
            location.href = '/';
          }}
        >
          <Password name="password" label="Your password" />
        </Card>
      </main>
    </div>
  );
}
